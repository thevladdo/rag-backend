// Adapter for the OpenAI Responses API, and for servers that copy it such as Ollama.

import OpenAI from 'openai';
import { reach, UserError } from '../errors.js';

const EMBEDDING_BATCH = 64;

async function call(options, request) {
  try {
    return await reach(options.name, options.hint, request);
  } catch (error) {
    if (error instanceof OpenAI.AuthenticationError) {
      throw new UserError(502, 'OpenAI didn’t accept the key. Write OPENAI_API_KEY in your .env file and restart the server.');
    }
    if (error instanceof OpenAI.NotFoundError) {
      throw new UserError(502, `${options.name} doesn’t have this model: ${error.message}`);
    }
    if (error instanceof OpenAI.RateLimitError) {
      throw new UserError(502, `${options.name} says stop: too many requests, or no credit left. ${error.message}`);
    }
    throw error;
  }
}

function clientFor({ apiKey, baseURL }) {
  return new OpenAI({ apiKey, baseURL });
}

export function openaiChat(model, options) {
  const client = clientFor(options);

  async function respond(request, effort) {
    const response = await call(options, () =>
      client.responses.create({
        model,
        reasoning: { effort: options.effort || effort },
        // Nothing is kept on the provider's side. Reasoning steps come back encrypted
        // so that a multi-step run can send them again.
        store: false,
        include: ['reasoning.encrypted_content'],
        ...request,
      }),
    );
    if (response.status === 'incomplete') {
      throw new UserError(502, `The model stopped halfway: ${response.incomplete_details?.reason}.`);
    }
    return response;
  }

  return {
    id: model,

    async complete({ system, context, prompt, schema, effort = 'low' }) {
      // The long, repeated part goes first. OpenAI caches identical openings of a prompt
      // on its own, so the next call about the same document pays much less for it.
      const input = context ? `${context}\n\n${prompt}` : prompt;
      const response = await respond(
        {
          instructions: system,
          input,
          ...(schema && { text: { format: { type: 'json_schema', name: 'result', strict: true, schema } } }),
        },
        effort,
      );
      return schema ? JSON.parse(response.output_text) : response.output_text.trim();
    },

    async runTool({ system, prompt, tool, maxRounds, effort = 'medium' }) {
      const input = [{ role: 'user', content: prompt }];
      const tools = [
        { type: 'function', name: tool.name, description: tool.description, parameters: tool.schema, strict: true },
      ];

      for (let round = 0; round < maxRounds; round++) {
        const response = await respond({ instructions: system, input, tools }, effort);
        const calls = response.output.filter((item) => item.type === 'function_call');
        if (calls.length === 0) return response.output_text.trim();

        // The API remembers nothing between requests: send back what the model said, then the results.
        input.push(...response.output);
        for (const { call_id, arguments: args } of calls) {
          input.push({ type: 'function_call_output', call_id, output: await tool.run(JSON.parse(args)) });
        }
      }
      throw new UserError(502, 'The model kept searching and never got to an answer. Try a more specific question.');
    },
  };
}

export function openaiEmbedder(model, options) {
  const client = clientFor(options);
  return {
    id: model,
    async embed(texts) {
      const vectors = [];
      for (let i = 0; i < texts.length; i += EMBEDDING_BATCH) {
        const response = await call(options, () =>
          client.embeddings.create({ model, input: texts.slice(i, i + EMBEDDING_BATCH), encoding_format: 'float' }),
        );
        vectors.push(...response.data.map((item) => item.embedding));
      }
      return vectors;
    },
  };
}
