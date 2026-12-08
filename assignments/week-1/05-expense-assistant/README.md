# Assignment 05 — AI Smart Expense Assistant

An Express API that uses a LangChain agent and four custom tools to answer natural-language questions about one simulated month of expenses. Every total, category amount and budget comparison is calculated deterministically in JavaScript before Gemini writes the final response.

## Setup

Use Node.js 20 or newer. From this folder, run:

```sh
npm install
cp .env.example .env
```

Add your Google AI Studio key to `.env`. Do not commit this file.

```env
GOOGLE_API_KEY=your_google_api_key
GEMINI_MODEL=gemini-flash-latest
PORT=3000
```

Start the API:

```sh
npm start
```

## POST `/expenses/chat`

Send a non-empty `prompt` string:

```json
{
  "prompt": "Where am I spending the most money and how much budget is left?"
}
```

A successful request returns HTTP `200` with only the final natural-language answer:

```json
{
  "response": "Shopping is your highest spending category at INR 5,500. You have INR 6,500 remaining from your INR 20,000 monthly budget."
}
```

Invalid input returns `400`. A failed model call or missing final answer returns a generic `502` without exposing internal details.

## Deterministic reference values

| Category | Amount (INR) |
| --- | ---: |
| Food | 2,200 |
| Travel | 1,800 |
| Shopping | 5,500 |
| Entertainment | 2,200 |
| Utilities | 1,800 |
| **Total** | **13,500** |
| **Remaining budget** | **6,500** |

The monthly budget is INR 20,000. A proposed additional expense of INR 8,000 would exceed it by INR 1,500.

## Custom tools

| Tool | Purpose |
| --- | --- |
| `get_total_expenses` | Calculates total recorded expenditure |
| `get_category_expenses` | Calculates expenditure for one normalized category or returns not found |
| `get_expense_breakdown` | Groups spending by category and identifies the highest category |
| `get_budget_status` | Calculates budget, total and remaining balance; optionally evaluates a proposed expense |

All four tools have Zod schemas. The business logic uses JavaScript `filter()` and `reduce()` operations, so the language model never supplies financial arithmetic. Combined questions can trigger multiple tools. Actual executions are logged in the terminal, for example:

```text
[tool:get_expense_breakdown] input={}
[tool:get_budget_status] input={"proposedAmount":8000}
```

## Testing

Run the automated test suite:

```sh
npm test
```

The tests cover every reference total, category normalization, unknown categories, empty data, an already-exceeded budget, proposed expense arithmetic, all tool schemas and logs, API validation, final-message extraction, malformed JSON and upstream failures.

For live testing, import [expense-assistant.postman_collection.json](expense-assistant.postman_collection.json). It includes all seven required acceptance cases.

## Acceptance cases

| Prompt | Expected result |
| --- | --- |
| How much have I spent? | INR 13,500 |
| How much did I spend on food? | INR 2,200 |
| Which category is highest? | Shopping at INR 5,500 |
| How much budget remains? | INR 6,500 |
| Can I spend another INR 8,000? | Exceeds the budget by INR 1,500 |
| How can I reduce expenses? | Suggestions grounded in the actual category breakdown |
| How much did I spend on rent? | No recorded expenses for that category |

## Postman test results

### 1. Total expenditure — `200 OK`

![Total expenditure response](<screenshots/Screenshot 2026-12-08 at 16.13.44.png>)

### 2. Food expenditure — `200 OK`

![Food expenditure response](<screenshots/Screenshot 2026-12-08 at 16.13.56.png>)

### 3. Highest spending category — `200 OK`

![Highest category response](<screenshots/Screenshot 2026-12-08 at 16.14.06.png>)

### 4. Remaining budget — `200 OK`

![Remaining budget response](<screenshots/Screenshot 2026-12-08 at 16.14.31.png>)

### 5. Proposed INR 8,000 purchase — `200 OK`

![Proposed purchase response](<screenshots/Screenshot 2026-12-08 at 16.15.33.png>)

### 6. Data-grounded expense reduction suggestions — `200 OK`

![Expense reduction suggestions response](<screenshots/Screenshot 2026-12-08 at 16.15.58.png>)

### 7. Unknown rent category — `200 OK`

![Unknown category response](<screenshots/Screenshot 2026-12-08 at 16.16.13.png>)

## Tool execution evidence

The terminal log confirms that the agent executed the deterministic expense tool before reporting the remaining budget.

![Expense tool execution log](<screenshots/Screenshot 2026-12-08 at 17.58.24.png>)

## Project files

```text
05-expense-assistant/
├── agent.js
├── app.js
├── app.test.js
├── expense-assistant.postman_collection.json
├── expense-data.js
├── expense-tools.js
├── package.json
├── server.js
└── screenshots/
```
