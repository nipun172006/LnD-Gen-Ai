import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import { createApp } from './app.js';

const apiKey = process.env.GEMINI_API_KEY?.trim();
const model = process.env.GEMINI_MODEL?.trim();
const port = Number(process.env.PORT || 3000);

if (!apiKey || apiKey === 'your_gemini_api_key' || !model) {
  console.error('Set GEMINI_API_KEY and GEMINI_MODEL in .env before starting.');
  process.exit(1);
}

const gemini = new GoogleGenAI({ apiKey });
const app = createApp(gemini, model);

app.listen(port, '127.0.0.1', () => {
  console.log(`Support API listening at http://127.0.0.1:${port}`);
});
