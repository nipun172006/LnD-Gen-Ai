export const expenses = Object.freeze([
  { id: 1, category: 'food', amount: 450 },
  { id: 2, category: 'travel', amount: 1200 },
  { id: 3, category: 'shopping', amount: 2500 },
  { id: 4, category: 'food', amount: 800 },
  { id: 5, category: 'entertainment', amount: 1500 },
  { id: 6, category: 'travel', amount: 600 },
  { id: 7, category: 'food', amount: 950 },
  { id: 8, category: 'shopping', amount: 3000 },
  { id: 9, category: 'utilities', amount: 1800 },
  { id: 10, category: 'entertainment', amount: 700 },
]);

export const monthlyBudget = 20000;

function normalizeCategory(category) {
  return typeof category === 'string' ? category.trim().toLowerCase() : '';
}

export function getTotalExpenses(expenseItems = expenses) {
  return expenseItems.reduce((total, expense) => total + expense.amount, 0);
}

export function getCategoryExpenses(category, expenseItems = expenses) {
  const normalizedCategory = normalizeCategory(category);
  const matchingExpenses = expenseItems.filter(
    (expense) => normalizeCategory(expense.category) === normalizedCategory,
  );

  if (matchingExpenses.length === 0) {
    return {
      found: false,
      category: normalizedCategory,
      amount: 0,
      message: 'No expenses are recorded for this category.',
    };
  }

  return {
    found: true,
    category: normalizedCategory,
    amount: getTotalExpenses(matchingExpenses),
    transactionCount: matchingExpenses.length,
  };
}

export function getExpenseBreakdown(expenseItems = expenses) {
  const breakdown = expenseItems.reduce((totals, expense) => {
    const category = normalizeCategory(expense.category);
    totals[category] = (totals[category] || 0) + expense.amount;
    return totals;
  }, {});

  const categories = Object.entries(breakdown)
    .map(([category, amount]) => ({ category, amount }))
    .sort((first, second) => second.amount - first.amount || first.category.localeCompare(second.category));

  return {
    categories,
    highestCategory: categories[0] || null,
    total: getTotalExpenses(expenseItems),
  };
}

export function getBudgetStatus({
  proposedAmount,
  expenseItems = expenses,
  budget = monthlyBudget,
} = {}) {
  const total = getTotalExpenses(expenseItems);
  const remaining = budget - total;
  const status = { budget, total, remaining };

  if (proposedAmount !== undefined) {
    const afterPurchaseRemaining = remaining - proposedAmount;
    status.proposedAmount = proposedAmount;
    status.canAffordWithinBudget = afterPurchaseRemaining >= 0;
    status.afterPurchaseRemaining = afterPurchaseRemaining;
    status.exceedsBudgetBy = Math.max(0, -afterPurchaseRemaining);
  }

  return status;
}
