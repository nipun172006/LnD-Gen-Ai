import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createHelpdeskHandler,
  extractFinalAgentText,
  handleJsonError,
} from './app.js';
import { getUniversityInformation } from './university-data.js';
import { createUniversityInformationTool } from './university-tool.js';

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

test('looks up a policy using normalized topic text', () => {
  assert.deepEqual(getUniversityInformation('  LIBRARY '), {
    found: true,
    topic: 'library',
    information: 'The library is open from 8 AM to 10 PM.',
  });
});

test('returns a clear not-found result for an unknown topic', () => {
  assert.deepEqual(getUniversityInformation('hostel'), {
    found: false,
    topic: 'hostel',
    information: 'No university information is available for this topic.',
  });
});

test('custom tool validates input, performs lookup and logs execution', async () => {
  const logs = [];
  const universityTool = createUniversityInformationTool((line) => logs.push(line));
  const result = JSON.parse(await universityTool.invoke({ topic: 'fees' }));

  assert.equal(result.found, true);
  assert.equal(result.information, 'The semester fee payment deadline is December 5.');
  assert.deepEqual(logs, ['[tool:get_university_information] topic="fees" found=true']);
  await assert.rejects(() => universityTool.invoke({ topic: 5 }));
});

test('invokes the agent with a normalized prompt and returns only final AI text', async () => {
  const calls = [];
  const handler = createHelpdeskHandler({
    invoke: async (input) => {
      calls.push(input);
      return {
        messages: [
          { type: 'tool', content: 'private policy lookup result' },
          { type: 'ai', content: 'The semester fee deadline is December 5.' },
        ],
      };
    },
  });

  const result = await invokeHandler(handler, { prompt: '  When must I pay fees?  ' });

  assert.equal(result.status, 200);
  assert.deepEqual(result.payload, { response: 'The semester fee deadline is December 5.' });
  assert.equal(calls.length, 1);
  assert.match(calls[0].messages[0].content, /When must I pay fees\?/);
  assert.doesNotMatch(result.payload.response, /private policy lookup/);
});

test('extracts final text from a content block', () => {
  const text = extractFinalAgentText({
    messages: [
      { type: 'tool', content: 'hidden' },
      { type: 'ai', content: [{ type: 'text', text: 'Information is unavailable.' }] },
    ],
  });

  assert.equal(text, 'Information is unavailable.');
});

test('rejects missing, blank and non-string prompts before invoking the agent', async (t) => {
  let calls = 0;
  const handler = createHelpdeskHandler({
    invoke: async () => {
      calls += 1;
      return { messages: [{ type: 'ai', content: 'answer' }] };
    },
  });

  for (const body of [{}, { prompt: '   ' }, { prompt: 75 }]) {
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
    const handler = createHelpdeskHandler({
      invoke: async () => { throw new Error('private model error'); },
    });
    const result = await invokeHandler(handler, { prompt: 'When are exams?' });
    assert.equal(result.status, 502);
    assert.deepEqual(result.payload, { error: 'The helpdesk agent is temporarily unavailable.' });
  });

  await t.test('empty final answer', async () => {
    const handler = createHelpdeskHandler({
      invoke: async () => ({ messages: [{ type: 'tool', content: 'hidden' }] }),
    });
    const result = await invokeHandler(handler, { prompt: 'When are exams?' });
    assert.equal(result.status, 502);
    assert.deepEqual(result.payload, { error: 'The helpdesk agent returned no final response.' });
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
