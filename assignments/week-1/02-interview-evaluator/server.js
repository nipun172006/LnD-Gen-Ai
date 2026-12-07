import 'dotenv/config';
import { ChatGoogle } from '@langchain/google';
import { createApp } from './app.js';

const apiKey = process.env.GOOGLE_API_KEY?.trim();
const model = process.env.GEMINI_MODEL?.trim();
const port = Number(process.env.PORT || 3000);

if (!apiKey || apiKey === 'your_google_api_key' || !model) {
  console.error('Set GOOGLE_API_KEY and GEMINI_MODEL in .env before starting.');
  process.exit(1);
}

const llm = new ChatGoogle(model, {
  temperature: 0.2,
  maxRetries: 2,
});
const app = createApp(llm);

app.listen(port, '127.0.0.1', () => {
  console.log(`Interview evaluator listening at http://127.0.0.1:${port}`);
});
