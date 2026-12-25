// Turns "provider:model" into an object the rest of the code can use without knowing
// which company is behind it.
//
// A chat model has two methods:
//   complete({ system, context, prompt, schema, effort }) -> text, or an object if `schema` is given
//   runTool({ system, prompt, tool, maxRounds, effort })  -> text, after calling `tool` as needed
//
// An embedder has one:
//   embed(texts) -> array of vectors
//
// To add a provider, write a file with these methods and list it below.

import { config } from '../config.js';
import { UserError } from '../errors.js';
import { anthropicChat } from './anthropic.js';
import { openaiChat, openaiEmbedder } from './openai.js';

// Ollama speaks the OpenAI protocol, so it reuses that adapter with another address.
const ollama = {
  name: 'Ollama',
  hint: 'Start it with “ollama serve”, or check OLLAMA_BASE_URL in your .env file.',
  baseURL: process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1',
  apiKey: 'ollama', // required by the SDK, ignored by the server
  // Small local models take minutes to "think" on a laptop CPU.
  effort: 'none',
};

const openai = {
  name: 'OpenAI',
  hint: 'Check your connection, or OPENAI_BASE_URL in your .env file.',
  // Without a key the SDK throws at startup. This way the server starts and the
  // first request explains what is missing.
  apiKey: process.env.OPENAI_API_KEY || 'missing',
};

const providers = {
  openai: {
    chat: (model) => openaiChat(model, openai),
    embedder: (model) => openaiEmbedder(model, openai),
  },
  anthropic: {
    chat: (model) => anthropicChat(model),
  },
  ollama: {
    chat: (model) => openaiChat(model, ollama),
    embedder: (model) => openaiEmbedder(model, ollama),
  },
};

export function parseModel(spec) {
  // Split on the first colon only: "ollama:qwen3.5:4b" is provider "ollama", model "qwen3.5:4b".
  const colon = spec.indexOf(':');
  const provider = spec.slice(0, colon);
  const model = spec.slice(colon + 1);
  if (colon < 1 || !model || !Object.hasOwn(providers, provider)) {
    throw new UserError(
      500,
      `“${spec}” isn’t a valid model. Write it as provider:model, with one of these providers: ${Object.keys(providers).join(', ')}.`,
    );
  }
  return { provider, model };
}

export function createChatModel(role) {
  const { provider, model } = parseModel(config.models[role]);
  return providers[provider].chat(model);
}

export function createEmbedder() {
  const { provider, model } = parseModel(config.models.embedding);
  if (!providers[provider].embedder) {
    throw new UserError(500, `${provider} has no embedding models, the ones that turn text into numbers. Put an openai: or ollama: model in EMBEDDING_MODEL.`);
  }
  return providers[provider].embedder(model);
}
