import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from './app.js';

const model = 'example-test-model';
const validRequest = {
  customerName: 'Rahul',
  complaint: 'I received a damaged product yesterday.',
  tone: 'professional',
};

async function startApp(t, generateContent) {
  const app = createApp({ models: { generateContent } }, model);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));

  return (body) => fetch(`http://127.0.0.1:${server.address().port}/support/reply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('passes policy, customer data, and each supported tone to Gemini', async (t) => {
  const calls = [];
  const send = await startApp(t, async (request) => {
    calls.push(request);
    return { text: ' Replacement is available after verification. ' };
  });

  for (const tone of ['professional', 'friendly', 'apologetic']) {
    await t.test(tone, async () => {
      const body = { ...validRequest, tone };
      const result = await send({ ...body, customerName: ' Rahul ' });

      assert.equal(result.status, 200);
      assert.deepEqual(await result.json(), {
        response: 'Replacement is available after verification.',
      });

      const request = calls.at(-1);
      assert.equal(request.model, model);
      assert.deepEqual(JSON.parse(request.contents), body);
      assert.match(request.config.systemInstruction, /seven days of delivery/);
      assert.match(request.config.systemInstruction, /five to seven business days/);
      assert.match(request.config.systemInstruction, /replacement after verification/);
      assert.match(request.config.systemInstruction, /only before shipment/);
    });
  }
});

test('rejects invalid requests before calling Gemini', async (t) => {
  let modelCalls = 0;
  const send = await startApp(t, async () => {
    modelCalls += 1;
    return { text: 'Unexpected model call.' };
  });

  const cases = [
    ['missing name', { ...validRequest, customerName: undefined }, /customerName/],
    ['non-string name', { ...validRequest, customerName: 1 }, /customerName/],
    ['empty complaint', { ...validRequest, complaint: '' }, /complaint/],
    ['whitespace complaint', { ...validRequest, complaint: ' ' }, /complaint/],
    ['non-string complaint', { ...validRequest, complaint: [] }, /complaint/],
    ['missing tone', { ...validRequest, tone: undefined }, /tone/],
    ['unsupported tone', { ...validRequest, tone: 'angry' }, /tone/],
    ['invalid JSON', '{', /valid JSON/],
  ];

  for (const [label, body, error] of cases) {
    await t.test(label, async () => {
      const result = await send(body);
      assert.equal(result.status, 400);
      assert.match((await result.json()).error, error);
      assert.equal(modelCalls, 0);
    });
  }
});

test('returns a generic 502 for empty and failed model responses', async (t) => {
  const send = await startApp(t, async ({ contents }) => {
    if (JSON.parse(contents).tone === 'apologetic') {
      throw new Error('Private upstream details');
    }
    return { text: '  ' };
  });

  for (const tone of ['friendly', 'apologetic']) {
    const result = await send({ ...validRequest, tone });
    assert.equal(result.status, 502);
    assert.deepEqual(await result.json(), { error: 'Unable to generate a support reply.' });
  }
});
