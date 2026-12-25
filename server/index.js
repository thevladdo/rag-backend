import { app } from './app.js';
import { config } from './config.js';

const { host, port } = config.server;

app.listen(port, host, (error) => {
  if (error) throw error;
  console.log(`RAG server on http://${host}:${port}`);
  for (const [role, model] of Object.entries(config.models)) console.log(`  ${role}: ${model}`);
});
