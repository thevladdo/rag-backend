// A stand-in for OpenAI and Anthropic, so the tests cost nothing and always get the same replies.
// It keeps every request it receives: most tests are about what the models were sent.

import { createServer } from 'node:http';
import { tokenize } from '../../server/rag/words.js';

export async function startFakeModels() {
  const requests = [];
  const fake = {
    requests,
    route: 'search',
    ranking: [],
    queries: ['library opening hours', 'lab fee'], // what the agent looks for, one search per round
    failEmbeddings: false,
    sent: (path) => requests.filter((r) => r.path === path).map((r) => r.body),
  };

  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const part of req) raw += part;
    const body = JSON.parse(raw);
    requests.push({ path: req.url, body });
    const [status, reply] = replies[req.url](body, fake);
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(reply));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  fake.url = `http://127.0.0.1:${server.address().port}`;
  fake.close = () => server.close();
  return fake;
}

const replies = {
  '/v1/embeddings': ({ input }, fake) =>
    fake.failEmbeddings
      ? [400, { error: { message: 'no embeddings today' } }]
      : [200, { object: 'list', data: input.map((text, index) => ({ object: 'embedding', index, embedding: vector(text) })) }],

  '/v1/responses': ({ instructions, input, text, tools }, fake) => {
    const message = (value) => [
      200,
      {
        id: 'r',
        object: 'response',
        status: 'completed',
        output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: value, annotations: [] }] }],
      },
    ];
    if (tools) {
      const round = input.filter((item) => item.type === 'function_call_output').length;
      if (round === fake.queries.length) return message('Until 22:00 [1].');
      const call = { type: 'function_call', id: `f${round}`, call_id: `c${round}`, name: tools[0].name };
      return [
        200,
        { id: 'r', object: 'response', status: 'completed', output: [{ ...call, arguments: JSON.stringify({ query: fake.queries[round] }) }] },
      ];
    }
    return message(reply(text?.format.schema, instructions, fake));
  },

  '/v1/messages': ({ system, messages, tools, output_config }, fake) => {
    const reply_ = (stop_reason, block) => [
      200,
      { id: 'm', type: 'message', role: 'assistant', stop_reason, content: [{ type: 'thinking', thinking: '', signature: 's' }, block] },
    ];
    if (tools) {
      const round = messages.length >> 1;
      if (round === fake.queries.length) return reply_('end_turn', { type: 'text', text: 'Until 22:00 [1].' });
      return reply_('tool_use', { type: 'tool_use', id: `t${round}`, name: tools[0].name, input: { query: fake.queries[round] } });
    }
    return reply_('end_turn', { type: 'text', text: reply(output_config.format?.schema, system, fake) });
  },
};

function reply(schema, system, fake) {
  if (schema?.properties.route) return JSON.stringify({ route: fake.route });
  if (schema?.properties.ranking) return JSON.stringify({ ranking: fake.ranking });
  if (system.includes('You prepare documents for a search engine')) return 'GENERATED CONTEXT about the zebra.';
  return 'Until 22:00 [1].';
}

/** Texts that share words get similar vectors. Enough to make a search work. */
function vector(text) {
  const values = new Array(64).fill(0.01);
  for (const word of tokenize(text)) {
    let hash = 7;
    for (const char of word) hash = (hash * 31 + char.codePointAt(0)) % 64;
    values[hash] += 1;
  }
  return values;
}
