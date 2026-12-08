import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LoggedTavilySearch } from './agent.js';
import {
  createCareerHandler,
  extractFinalAgentText,
  handleJsonError,
} from './app.js';

const validRequest = {
  targetRole: 'Backend Developer',
  currentSkills: ['JavaScript', 'Node.js', 'Express', 'MongoDB'],
  experienceLevel: 'Fresher',
  location: 'India',
};

const report = `Current market requirements
Node.js, API design and SQL.
Existing strengths
JavaScript and Express.
Skill gaps and priorities
SQL and testing.
Four-week learning roadmap
Week 1: SQL. Week 2: testing. Week 3: APIs. Week 4: deploy.
Project recommendations
Build and deploy an API.
Sources
https://example.com/job`;

test('Tavily searches are logged with the executed query', async () => {
  const logs = [];
  const search = new LoggedTavilySearch({
    apiWrapper: {
      rawResults: async ({ query }) => ({
        query,
        results: [{
          title: 'Example job',
          url: 'https://example.com/job',
          content: 'Node.js and SQL are required.',
        }],
      }),
    },
    maxResults: 1,
  }, (line) => logs.push(line));

  const result = await search.invoke({ query: 'Backend Developer jobs in India' });

  assert.equal(result.results[0].url, 'https://example.com/job');
  assert.deepEqual(logs, [
    '[tool:tavily_search] input={"query":"Backend Developer jobs in India"}',
  ]);
});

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

test('invokes the agent with a normalized student profile', async () => {
  const calls = [];
  const handler = createCareerHandler({
    invoke: async (input) => {
      calls.push(input);
      return {
        messages: [
          { type: 'tool', content: 'private intermediate search data' },
          { type: 'ai', content: report },
        ],
      };
    },
  });

  const result = await invokeHandler(handler, {
    ...validRequest,
    targetRole: ' Backend Developer ',
    currentSkills: [' JavaScript ', ' Node.js ', ' Express ', ' MongoDB '],
  });

  assert.equal(result.status, 200);
  assert.deepEqual(result.payload, { response: report });
  assert.equal(calls.length, 1);
  assert.deepEqual(
    JSON.parse(calls[0].messages[0].content.split('\n').at(-1)),
    validRequest,
  );
  assert.doesNotMatch(result.payload.response, /private intermediate/);
});

test('extracts the final text content block only', () => {
  const result = extractFinalAgentText({
    messages: [
      { type: 'tool', content: 'search output' },
      { type: 'ai', content: [{ type: 'text', text: report }] },
    ],
  });

  assert.equal(result, report);
});

test('allows an empty currentSkills array for a beginner', async () => {
  let calls = 0;
  const handler = createCareerHandler({
    invoke: async () => {
      calls += 1;
      return { messages: [{ type: 'ai', content: report }] };
    },
  });

  const result = await invokeHandler(handler, {
    ...validRequest,
    currentSkills: [],
  });

  assert.equal(result.status, 200);
  assert.equal(calls, 1);
});

test('rejects invalid requests before invoking the agent', async (t) => {
  let calls = 0;
  const handler = createCareerHandler({
    invoke: async () => {
      calls += 1;
      return { messages: [{ type: 'ai', content: report }] };
    },
  });
  const cases = [
    ['missing target role', { ...validRequest, targetRole: undefined }, /targetRole/],
    ['blank experience level', { ...validRequest, experienceLevel: ' ' }, /experienceLevel/],
    ['non-string location', { ...validRequest, location: 10 }, /location/],
    ['skills is not an array', { ...validRequest, currentSkills: 'Node.js' }, /currentSkills/],
    ['skills contains a non-string', { ...validRequest, currentSkills: ['Node.js', 10] }, /currentSkills/],
    ['skills contains a blank value', { ...validRequest, currentSkills: ['Node.js', ' '] }, /currentSkills/],
  ];

  for (const [label, body, expectedError] of cases) {
    await t.test(label, async () => {
      const result = await invokeHandler(handler, body);
      assert.equal(result.status, 400);
      assert.match(result.payload.error, expectedError);
      assert.equal(calls, 0);
    });
  }
});

test('returns a clear 502 when search or model access fails', async () => {
  const handler = createCareerHandler({
    invoke: async () => {
      throw new Error('private Tavily failure details');
    },
  });

  const result = await invokeHandler(handler, validRequest);
  assert.equal(result.status, 502);
  assert.deepEqual(result.payload, {
    error: 'Career research is unavailable because search or model access failed.',
  });
});

test('returns a clear 502 when the agent has no final answer', async () => {
  const handler = createCareerHandler({
    invoke: async () => ({ messages: [{ type: 'tool', content: 'search output' }] }),
  });

  const result = await invokeHandler(handler, validRequest);
  assert.equal(result.status, 502);
  assert.deepEqual(result.payload, {
    error: 'Career research returned no final response.',
  });
});

test('returns a 400 response for malformed JSON', () => {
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
