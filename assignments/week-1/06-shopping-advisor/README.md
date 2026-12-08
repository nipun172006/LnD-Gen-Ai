# Assignment 06 — AI Shopping Advisor and Market Comparison Agent

An Express API that combines deterministic internal catalogue tools with Tavily web research. It answers store questions, applies budget and RAM filters, checks availability, calculates bundle totals and performs explicit online comparisons with retrieved source links.

## Setup

Use Node.js 20 or newer. From this folder, run:

```sh
npm install
cp .env.example .env
```

Add your Google AI Studio and Tavily keys to `.env`. Do not commit this file.

```env
GOOGLE_API_KEY=your_google_api_key
TAVILY_API_KEY=your_tavily_api_key
GEMINI_MODEL=gemini-flash-latest
PORT=3000
```

Start the API:

```sh
npm start
```

## POST `/shopping/chat`

Send a non-empty `prompt` string:

```json
{
  "prompt": "Recommend an available laptop with at least 16GB RAM within INR 60,000."
}
```

A successful request returns HTTP `200` containing only the final natural-language response:

```json
{
  "response": "The ASUS Vivobook costs INR 55,000, has 16GB RAM and is in stock. The Dell Inspiron also meets the price and RAM filters but is out of stock."
}
```

Invalid input returns `400`. A failed model or search call returns a generic `502` without exposing credentials or internal details.

## Fictional internal catalogue

| Product | Category | Store price (INR) | Stock | RAM |
| --- | --- | ---: | ---: | --- |
| Lenovo IdeaPad | Laptop | 45,000 | 8 | 8GB |
| ASUS Vivobook | Laptop | 55,000 | 5 | 16GB |
| MacBook Air | Laptop | 90,000 | 3 | 16GB |
| Dell Inspiron | Laptop | 60,000 | 0 | 16GB |
| Logitech Mouse | Accessories | 1,500 | 20 | — |
| Mechanical Keyboard | Accessories | 3,500 | 12 | — |

These store prices and stock counts are fictional. They are never presented as external market data.

## Tools

| Tool | Evidence and responsibility |
| --- | --- |
| `search_product` | Retrieves one exact product from the internal catalogue |
| `filter_products` | Applies category, inclusive maximum-price and minimum-RAM filters in JavaScript |
| `check_stock` | Checks internal stock and availability |
| `calculate_bundle` | Bonus tool that calculates exact combined store price, stock and budget status |
| `tavily_search` | Retrieves current external comparison evidence and source URLs when explicitly requested |

All internal tools use Zod schemas and deterministic JavaScript business logic. Tool executions are logged with their inputs. The agent uses Tavily only for explicit online research; routine store lookups never need web search.

For online comparisons, the response must separate the fictional store price from external findings, include URLs actually returned by Tavily, and state when exact model/configuration matching cannot be confirmed.

## Testing

Run the automated suite:

```sh
npm test
```

The tests cover normalized lookups, unknown products, safe RAM parsing, inclusive INR 60,000 filtering, out-of-stock disclosure, unavailable RAM requirements, bundle arithmetic, missing products, quantity availability, tool schemas and logs, Tavily execution logging, API validation and upstream errors.

For live testing, import [shopping-advisor.postman_collection.json](shopping-advisor.postman_collection.json). The collection includes all seven acceptance cases and defines its own `baseUrl` variable.

## Acceptance cases

| Prompt | Expected behaviour |
| --- | --- |
| Price of MacBook Air? | Internal store lookup: INR 90,000 |
| Which laptops cost less than or equal to INR 60,000? | Lenovo, ASUS and Dell, with stock disclosed |
| Is Dell Inspiron available? | Out of stock |
| Recommend an available laptop with at least 16GB RAM within INR 60,000. | ASUS Vivobook |
| Compare the ASUS Vivobook store price with current online prices and include the source links. | Internal lookup plus Tavily evidence, links and model uncertainty |
| Recommend one available laptop and one available accessory from the store with a combined price within INR 60,000. | Stock-aware bundle with a JavaScript-calculated total |
| What is an operating system? | Direct conceptual answer without unnecessary store or web tools |

## Postman test results

### 1. MacBook Air store price — `200 OK`

![MacBook Air store price](<screenshots/Screenshot 2026-12-08 at 16.29.13.png>)

### 2. Laptops within INR 60,000 — `200 OK`

![Laptops within INR 60000](<screenshots/Screenshot 2026-12-08 at 16.29.22.png>)

### 3. Dell Inspiron availability — `200 OK`

![Dell Inspiron availability](<screenshots/Screenshot 2026-12-08 at 16.29.27.png>)

### 4. Available 16GB laptop within INR 60,000 — `200 OK`

![Available 16GB laptop](<screenshots/Screenshot 2026-12-08 at 16.29.42.png>)

### 5. ASUS Vivobook online comparison — `200 OK`

![ASUS Vivobook online comparison](<screenshots/Screenshot 2026-12-08 at 16.29.48.png>)

### 6. Laptop and accessory bundle within INR 60,000 — `200 OK`

![Laptop and accessory bundle](<screenshots/Screenshot 2026-12-08 at 16.29.53.png>)

### 7. General operating-system question — `200 OK`

![General operating system question](<screenshots/Screenshot 2026-12-08 at 16.29.59.png>)

## Tool execution evidence

The server logs show internal product search, filtering and stock checks; Tavily is used for the explicit online comparison; and the bundle total is calculated with `calculate_bundle`.

![Tool execution logs](<screenshots/Screenshot 2026-12-08 at 16.30.26.png>)

## Project files

```text
06-shopping-advisor/
├── agent.js
├── app.js
├── app.test.js
├── product-data.js
├── shopping-advisor.postman_collection.json
├── shopping-tools.js
├── package.json
├── server.js
└── screenshots/
```
