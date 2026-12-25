// Adapter for the Anthropic Messages API. Compare it with openai.js: same two methods,
// different request shape, and caching that has to be asked for.

import Anthropic from '@anthropic-ai/sdk';
import { reach, UserError } from '../errors.js';

const MAX_TOKENS = 16_000; // includes the tokens spent thinking

export function anthropicChat(model) {
  const client = new Anthropic();

  async function send(request, accepted) {
    let message;
    try {
      message = await reach('Anthropic', 'Check your connection.', () =>
        client.messages.create({ model, max_tokens: MAX_TOKENS, ...request }),
      );
    } catch (error) {
      if (error instanceof Anthropic.NotFoundError) {
        throw new UserError(502, `Anthropic doesn’t have this model: ${error.message}`);
      }
      if (error instanceof Anthropic.RateLimitError) {
        throw new UserError(502, `Anthropic says stop: too many requests. ${error.message}`);
      }
      // A missing key fails in the SDK before any request, without a typed class.
      if (error instanceof Anthropic.AuthenticationError || /authentication/i.test(error.message)) {
        throw new UserError(502, 'Anthropic didn’t accept the key. Write ANTHROPIC_API_KEY in your .env file and restart the server.');
      }
      throw error;
    }
    if (!accepted.includes(message.stop_reason)) {
      throw new UserError(502, `The model stopped halfway: ${message.stop_reason}.`);
    }
    return message;
  }

  // A reply can open with "thinking" blocks, so pick the text by type and not by position.
  const textOf = (message) =>
    message.content.filter((block) => block.type === 'text').map((block) => block.text).join('').trim();

  return {
    id: model,

    async complete({ system, context, prompt, schema, effort = 'low' }) {
      const content = [{ type: 'text', text: prompt }];
      if (context) {
        // Everything up to this mark is cached for five minutes and read back at a tenth of the price.
        content.unshift({ type: 'text', text: context, cache_control: { type: 'ephemeral' } });
      }
      const message = await send(
        {
          system,
          messages: [{ role: 'user', content }],
          output_config: { effort, ...(schema && { format: { type: 'json_schema', schema } }) },
        },
        ['end_turn'],
      );
      return schema ? JSON.parse(textOf(message)) : textOf(message);
    },

    async runTool({ system, prompt, tool, maxRounds, effort = 'medium' }) {
      const messages = [{ role: 'user', content: prompt }];
      const tools = [{ name: tool.name, description: tool.description, input_schema: tool.schema, strict: true }];

      for (let round = 0; round < maxRounds; round++) {
        const message = await send({ system, messages, tools, output_config: { effort } }, ['end_turn', 'tool_use']);
        if (message.stop_reason === 'end_turn') return textOf(message);

        messages.push({ role: 'assistant', content: message.content });
        const results = [];
        for (const block of message.content.filter((b) => b.type === 'tool_use')) {
          results.push({ type: 'tool_result', tool_use_id: block.id, content: await tool.run(block.input) });
        }
        // All the results travel in a single message.
        messages.push({ role: 'user', content: results });
      }
      throw new UserError(502, 'The model kept searching and never got to an answer. Try a more specific question.');
    },
  };
}
