import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createExpenseHandler,
  extractFinalAgentText,
  handleJsonError,
} from './app.js';
import {
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
} from './expense-data.js';
import {
  createBudgetStatusTool,
  createCategoryExpensesTool,
  createExpenseBreakdownTool,
  createExpenseTools,
  createTotalExpensesTool,
} from './expense-tools.js';

async function invokeHandler(handler, body) {
  let status = 200;
  let payload;
  const response = {
    status(code) {
      status = code;
      return this;
    },
    json(value) {
      payload = value;
      return this;
    },
  };

  await handler({ body }, response);
  return { status, payload };
}

test('calculates the reference total using JavaScript', () => {
  assert.equal(getTotalExpenses(), 13500);
  assert.equal(getTotalExpenses([]), 0);
});

test('calculates category totals with normalized input', () => {
  assert.deepEqual(getCategoryExpenses('  FOOD '), {
    found: true,
    category: 'food',
    amount: 2200,
    transactionCount: 3,
  });

  assert.deepEqual(getCategoryExpenses('rent'), {
    found: false,
    category: 'rent',
    amount: 0,
    message: 'No expenses are recorded for this category.',
  });
});

test('groups the reference breakdown and finds the highest category', () => {
  const result = getExpenseBreakdown();

  assert.deepEqual(result.categories, [
    { category: 'shopping', amount: 5500 },
    { category: 'entertainment', amount: 2200 },
    { category: 'food', amount: 2200 },
    { category: 'travel', amount: 1800 },
    { category: 'utilities', amount: 1800 },
  ]);
  assert.deepEqual(result.highestCategory, { category: 'shopping', amount: 5500 });
  assert.equal(result.total, 13500);
  assert.deepEqual(getExpenseBreakdown([]).highestCategory, null);
});

test('calculates remaining budget and a proposed purchase deterministically', () => {
  assert.deepEqual(getBudgetStatus(), {
    budget: 20000,
    total: 13500,
    remaining: 6500,
  });

  assert.deepEqual(getBudgetStatus({ proposedAmount: 8000 }), {
    budget: 20000,
    total: 13500,
    remaining: 6500,
    proposedAmount: 8000,
    canAffordWithinBudget: false,
    afterPurchaseRemaining: -1500,
    exceedsBudgetBy: 1500,
  });

  assert.deepEqual(getBudgetStatus({
    proposedAmount: 100,
    expenseItems: [{ category: 'test', amount: 1100 }],
    budget: 1000,
  }), {
    budget: 1000,
    total: 1100,
    remaining: -100,
    proposedAmount: 100,
    canAffordWithinBudget: false,
    afterPurchaseRemaining: -200,
    exceedsBudgetBy: 200,
  });
});

test('registers exactly four tools with distinct names', () => {
  assert.deepEqual(createExpenseTools(() => {}).map((expenseTool) => expenseTool.name), [
    'get_total_expenses',
    'get_category_expenses',
    'get_expense_breakdown',
    'get_budget_status',
  ]);
});

test('custom tools return calculated results and log actual execution', async () => {
  const logs = [];
  const logger = (line) => logs.push(line);

  const total = JSON.parse(await createTotalExpensesTool(logger).invoke({}));
  const food = JSON.parse(await createCategoryExpensesTool(logger).invoke({ category: ' FOOD ' }));
  const breakdown = JSON.parse(await createExpenseBreakdownTool(logger).invoke({}));
  const budget = JSON.parse(await createBudgetStatusTool(logger).invoke({ proposedAmount: 8000 }));

  assert.equal(total.total, 13500);
  assert.equal(food.amount, 2200);
  assert.equal(breakdown.highestCategory.category, 'shopping');
  assert.equal(budget.exceedsBudgetBy, 1500);
  assert.deepEqual(logs, [
    '[tool:get_total_expenses] input={}',
    '[tool:get_category_expenses] input={"category":"food"}',
    '[tool:get_expense_breakdown] input={}',
    '[tool:get_budget_status] input={"proposedAmount":8000}',
  ]);
});

test('tool schemas reject invalid category and purchase values', async () => {
  await assert.rejects(() => createCategoryExpensesTool(() => {}).invoke({ category: '   ' }));
  await assert.rejects(() => createBudgetStatusTool(() => {}).invoke({ proposedAmount: -1 }));
  await assert.rejects(() => createBudgetStatusTool(() => {}).invoke({ proposedAmount: '8000' }));
});

test('invokes the agent with a normalized prompt and returns only final AI text', async () => {
  const calls = [];
  const handler = createExpenseHandler({
    invoke: async (input) => {
      calls.push(input);
      return {
        messages: [
          { type: 'tool', content: 'private calculation result' },
          { type: 'ai', content: 'You have INR 6,500 remaining.' },
        ],
      };
    },
  });

  const result = await invokeHandler(handler, { prompt: '  How much budget remains?  ' });

  assert.equal(result.status, 200);
  assert.deepEqual(result.payload, { response: 'You have INR 6,500 remaining.' });
  assert.equal(calls.length, 1);
  assert.match(calls[0].messages[0].content, /How much budget remains\?/);
  assert.doesNotMatch(result.payload.response, /private calculation/);
});

test('extracts final text from an AI content block', () => {
  const text = extractFinalAgentText({
    messages: [
      { type: 'tool', content: 'hidden' },
      { type: 'ai', content: [{ type: 'text', text: 'Shopping is the highest category.' }] },
    ],
  });

  assert.equal(text, 'Shopping is the highest category.');
});

test('rejects missing, blank and non-string prompts before invoking the agent', async (t) => {
  let calls = 0;
  const handler = createExpenseHandler({
    invoke: async () => {
      calls += 1;
      return { messages: [{ type: 'ai', content: 'answer' }] };
    },
  });

  for (const body of [{}, { prompt: '   ' }, { prompt: 8000 }]) {
    await t.test(JSON.stringify(body), async () => {
      const result = await invokeHandler(handler, body);
      assert.equal(result.status, 400);
      assert.deepEqual(result.payload, { error: 'prompt must be a non-empty string.' });
      assert.equal(calls, 0);
    });
  }
});

test('returns 502 when the agent fails or has no final answer', async (t) => {
  await t.test('agent failure', async () => {
    const handler = createExpenseHandler({
      invoke: async () => { throw new Error('private model error'); },
    });
    const result = await invokeHandler(handler, { prompt: 'How much have I spent?' });
    assert.equal(result.status, 502);
    assert.deepEqual(result.payload, { error: 'The expense assistant is temporarily unavailable.' });
  });

  await t.test('empty final answer', async () => {
    const handler = createExpenseHandler({
      invoke: async () => ({ messages: [{ type: 'tool', content: 'hidden' }] }),
    });
    const result = await invokeHandler(handler, { prompt: 'How much have I spent?' });
    assert.equal(result.status, 502);
    assert.deepEqual(result.payload, { error: 'The expense assistant returned no final response.' });
  });
});

test('returns 400 for malformed JSON', () => {
  let status = 200;
  let payload;
  let forwarded = false;
  const response = {
    status(code) {
      status = code;
      return this;
    },
    json(value) {
      payload = value;
      return this;
    },
  };

  handleJsonError(
    { type: 'entity.parse.failed' },
    {},
    response,
    () => { forwarded = true; },
  );

  assert.equal(status, 400);
  assert.deepEqual(payload, { error: 'Request body must contain valid JSON.' });
  assert.equal(forwarded, false);
});
