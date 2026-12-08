import 'dotenv/config';
import { createExpenseAgent } from './agent.js';
import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3000;
const modelName = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const agent = createExpenseAgent(modelName);
const app = createApp(agent);

app.listen(port, '127.0.0.1', () => {
  console.log(`Expense assistant API listening at http://127.0.0.1:${port}`);
});
