import 'dotenv/config';
import { createShoppingAgent } from './agent.js';
import { createApp } from './app.js';

const googleApiKey = process.env.GOOGLE_API_KEY?.trim();
const tavilyApiKey = process.env.TAVILY_API_KEY?.trim();
const modelName = process.env.GEMINI_MODEL?.trim();
const port = Number(process.env.PORT || 3000);

if (
  !googleApiKey
  || googleApiKey === 'your_google_api_key'
  || !tavilyApiKey
  || tavilyApiKey === 'your_tavily_api_key'
  || !modelName
) {
  console.error('Set GOOGLE_API_KEY, TAVILY_API_KEY and GEMINI_MODEL in .env before starting.');
  process.exit(1);
}

const agent = createShoppingAgent(modelName);
const app = createApp(agent);

app.listen(port, '127.0.0.1', () => {
  console.log(`Shopping advisor API listening at http://127.0.0.1:${port}`);
});
