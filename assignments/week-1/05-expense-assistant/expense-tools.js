import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import {
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
} from './expense-data.js';

function logExecution(logger, name, input = {}) {
  logger(`[tool:${name}] input=${JSON.stringify(input)}`);
}

export function createTotalExpensesTool(logger = console.log) {
  return tool(
    async (input) => {
      logExecution(logger, 'get_total_expenses', input);
      return JSON.stringify({ total: getTotalExpenses(), currency: 'INR' });
    },
    {
      name: 'get_total_expenses',
      description: 'Calculates the total amount spent across every recorded expense. Use this before stating total expenditure.',
      schema: z.object({}),
    },
  );
}

export function createCategoryExpensesTool(logger = console.log) {
  return tool(
    async ({ category }) => {
      const normalizedCategory = category.trim().toLowerCase();
      logExecution(logger, 'get_category_expenses', { category: normalizedCategory });
      return JSON.stringify({
        ...getCategoryExpenses(normalizedCategory),
        currency: 'INR',
      });
    },
    {
      name: 'get_category_expenses',
      description: 'Calculates spending for one requested category and reports when that category has no recorded expenses.',
      schema: z.object({
        category: z.string().trim().min(1).describe('The expense category to look up'),
      }),
    },
  );
}

export function createExpenseBreakdownTool(logger = console.log) {
  return tool(
    async (input) => {
      logExecution(logger, 'get_expense_breakdown', input);
      return JSON.stringify({
        ...getExpenseBreakdown(),
        currency: 'INR',
      });
    },
    {
      name: 'get_expense_breakdown',
      description: 'Groups spending by category and identifies the highest-spending category. Use it for comparisons and data-grounded saving suggestions.',
      schema: z.object({}),
    },
  );
}

export function createBudgetStatusTool(logger = console.log) {
  return tool(
    async (input) => {
      logExecution(logger, 'get_budget_status', input);
      return JSON.stringify({
        ...getBudgetStatus(input),
        currency: 'INR',
      });
    },
    {
      name: 'get_budget_status',
      description: 'Calculates the monthly budget, total spent and remaining balance. When the user proposes another purchase, pass its amount to deterministically calculate whether it fits and any budget excess.',
      schema: z.object({
        proposedAmount: z.number().finite().positive().optional()
          .describe('An optional proposed additional expense in INR'),
      }),
    },
  );
}

export function createExpenseTools(logger = console.log) {
  return [
    createTotalExpensesTool(logger),
    createCategoryExpensesTool(logger),
    createExpenseBreakdownTool(logger),
    createBudgetStatusTool(logger),
  ];
}
