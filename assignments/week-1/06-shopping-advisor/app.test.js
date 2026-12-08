import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LoggedTavilySearch } from './agent.js';
import {
  createShoppingHandler,
  extractFinalAgentText,
  handleJsonError,
} from './app.js';
import {
  calculateBundle,
  checkStock,
  filterProducts,
  parseRamGB,
  searchProduct,
} from './product-data.js';
import {
  createCalculateBundleTool,
  createCheckStockTool,
  createFilterProductsTool,
  createSearchProductTool,
  createShoppingTools,
} from './shopping-tools.js';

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

test('parses RAM strings safely', () => {
  assert.equal(parseRamGB('16GB'), 16);
  assert.equal(parseRamGB(' 8 gb '), 8);
  assert.equal(parseRamGB(undefined), null);
  assert.equal(parseRamGB('unknown'), null);
});

test('finds an internal product using a normalized exact name', () => {
  const result = searchProduct('  macbook AIR ');
  assert.equal(result.found, true);
  assert.equal(result.product.name, 'MacBook Air');
  assert.equal(result.product.price, 90000);

  assert.deepEqual(searchProduct('HP Pavilion'), {
    found: false,
    productName: 'HP Pavilion',
    message: 'Product not found in the store catalogue.',
  });
});

test('applies inclusive category and price filtering in JavaScript', () => {
  const result = filterProducts({ category: 'LAPTOP', maxPrice: 60000 });
  assert.deepEqual(result.products.map((product) => product.name), [
    'Lenovo IdeaPad',
    'ASUS Vivobook',
    'Dell Inspiron',
  ]);
  assert.equal(result.products[2].price, 60000);
  assert.equal(result.products[2].available, false);
});

test('applies minimum RAM and preserves stock metadata', () => {
  const result = filterProducts({ category: 'laptop', maxPrice: 60000, minRamGB: 16 });
  assert.deepEqual(result.products.map((product) => ({
    name: product.name,
    available: product.available,
  })), [
    { name: 'ASUS Vivobook', available: true },
    { name: 'Dell Inspiron', available: false },
  ]);

  assert.equal(filterProducts({ category: 'accessories', minRamGB: 8 }).count, 0);
  assert.equal(filterProducts({ category: 'laptop', minRamGB: 32 }).count, 0);
});

test('reports stock and unknown products consistently', () => {
  assert.deepEqual(checkStock('Dell Inspiron'), {
    found: true,
    productName: 'Dell Inspiron',
    stock: 0,
    available: false,
    status: 'out of stock',
  });
  assert.equal(checkStock('ASUS Vivobook').status, 'in stock');
  assert.equal(checkStock('Unknown Laptop').found, false);
});

test('calculates a laptop and accessory bundle deterministically', () => {
  assert.deepEqual(calculateBundle({
    items: [
      { productName: 'ASUS Vivobook', quantity: 1 },
      { productName: 'Mechanical Keyboard', quantity: 1 },
    ],
    budget: 60000,
  }), {
    items: [
      {
        productName: 'ASUS Vivobook',
        unitPrice: 55000,
        quantity: 1,
        subtotal: 55000,
        stock: 5,
        availableForQuantity: true,
      },
      {
        productName: 'Mechanical Keyboard',
        unitPrice: 3500,
        quantity: 1,
        subtotal: 3500,
        stock: 12,
        availableForQuantity: true,
      },
    ],
    missingProducts: [],
    total: 58500,
    allProductsFound: true,
    allItemsAvailable: true,
    budget: 60000,
    withinBudget: true,
    remaining: 1500,
    exceedsBudgetBy: 0,
  });
});

test('bundle calculation exposes missing products, stock shortages and excess', () => {
  const result = calculateBundle({
    items: [
      { productName: 'Dell Inspiron', quantity: 1 },
      { productName: 'Unknown Mouse', quantity: 1 },
    ],
    budget: 50000,
  });

  assert.equal(result.total, 60000);
  assert.equal(result.allProductsFound, false);
  assert.equal(result.allItemsAvailable, false);
  assert.deepEqual(result.missingProducts, ['Unknown Mouse']);
  assert.equal(result.withinBudget, false);
  assert.equal(result.exceedsBudgetBy, 10000);
});

test('registers the three required tools and the bonus bundle tool', () => {
  assert.deepEqual(createShoppingTools(() => {}).map((shoppingTool) => shoppingTool.name), [
    'search_product',
    'filter_products',
    'check_stock',
    'calculate_bundle',
  ]);
});

test('custom tools return business results and log execution', async () => {
  const logs = [];
  const logger = (line) => logs.push(line);

  const product = JSON.parse(await createSearchProductTool(logger).invoke({ productName: ' MacBook Air ' }));
  const filtered = JSON.parse(await createFilterProductsTool(logger).invoke({
    category: 'LAPTOP',
    maxPrice: 60000,
    minRamGB: 16,
  }));
  const stock = JSON.parse(await createCheckStockTool(logger).invoke({ productName: 'Dell Inspiron' }));
  const bundle = JSON.parse(await createCalculateBundleTool(logger).invoke({
    items: [{ productName: 'Lenovo IdeaPad', quantity: 1 }, { productName: 'Logitech Mouse' }],
    budget: 60000,
  }));

  assert.equal(product.product.price, 90000);
  assert.equal(filtered.count, 2);
  assert.equal(stock.available, false);
  assert.equal(bundle.total, 46500);
  assert.deepEqual(logs, [
    '[tool:search_product] input={"productName":"MacBook Air"}',
    '[tool:filter_products] input={"category":"laptop","maxPrice":60000,"minRamGB":16}',
    '[tool:check_stock] input={"productName":"Dell Inspiron"}',
    '[tool:calculate_bundle] input={"items":[{"productName":"Lenovo IdeaPad","quantity":1},{"productName":"Logitech Mouse","quantity":1}],"budget":60000}',
  ]);
});

test('tool schemas reject invalid filter and bundle inputs', async () => {
  await assert.rejects(() => createFilterProductsTool(() => {}).invoke({ category: 'laptop', maxPrice: -1 }));
  await assert.rejects(() => createFilterProductsTool(() => {}).invoke({ category: 'laptop', minRamGB: 0 }));
  await assert.rejects(() => createCalculateBundleTool(() => {}).invoke({ items: [] }));
  await assert.rejects(() => createCheckStockTool(() => {}).invoke({ productName: '   ' }));
});

test('logged Tavily tool returns external results and records its query', async () => {
  const logs = [];
  const search = new LoggedTavilySearch({
    apiWrapper: {
      rawResults: async ({ query }) => ({
        query,
        results: [{ title: 'Example listing', url: 'https://example.com/asus', content: 'Price listing' }],
      }),
    },
    maxResults: 1,
  }, (line) => logs.push(line));

  const result = await search.invoke({ query: 'ASUS Vivobook price India' });
  assert.equal(result.results[0].url, 'https://example.com/asus');
  assert.deepEqual(logs, ['[tool:tavily_search] input={"query":"ASUS Vivobook price India"}']);
});

test('invokes the agent with a normalized prompt and returns only final AI text', async () => {
  const calls = [];
  const handler = createShoppingHandler({
    invoke: async (input) => {
      calls.push(input);
      return {
        messages: [
          { type: 'tool', content: 'private catalogue result' },
          { type: 'ai', content: 'The ASUS Vivobook is in stock for INR 55,000.' },
        ],
      };
    },
  });

  const result = await invokeHandler(handler, { prompt: '  Recommend a 16GB laptop.  ' });
  assert.equal(result.status, 200);
  assert.deepEqual(result.payload, { response: 'The ASUS Vivobook is in stock for INR 55,000.' });
  assert.equal(calls.length, 1);
  assert.match(calls[0].messages[0].content, /Recommend a 16GB laptop\./);
  assert.doesNotMatch(result.payload.response, /private catalogue/);
});

test('extracts final text from an AI content block', () => {
  const text = extractFinalAgentText({
    messages: [
      { type: 'tool', content: 'hidden' },
      { type: 'ai', content: [{ type: 'text', text: 'The Dell Inspiron is out of stock.' }] },
    ],
  });
  assert.equal(text, 'The Dell Inspiron is out of stock.');
});

test('rejects missing, blank and non-string prompts before invoking the agent', async (t) => {
  let calls = 0;
  const handler = createShoppingHandler({
    invoke: async () => {
      calls += 1;
      return { messages: [{ type: 'ai', content: 'answer' }] };
    },
  });

  for (const body of [{}, { prompt: '   ' }, { prompt: 60000 }]) {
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
    const handler = createShoppingHandler({
      invoke: async () => { throw new Error('private model error'); },
    });
    const result = await invokeHandler(handler, { prompt: 'Price of MacBook Air?' });
    assert.equal(result.status, 502);
    assert.deepEqual(result.payload, { error: 'The shopping advisor is temporarily unavailable.' });
  });

  await t.test('empty final answer', async () => {
    const handler = createShoppingHandler({
      invoke: async () => ({ messages: [{ type: 'tool', content: 'hidden' }] }),
    });
    const result = await invokeHandler(handler, { prompt: 'Price of MacBook Air?' });
    assert.equal(result.status, 502);
    assert.deepEqual(result.payload, { error: 'The shopping advisor returned no final response.' });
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
