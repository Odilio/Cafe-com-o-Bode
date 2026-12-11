import test from 'node:test';
import assert from 'node:assert/strict';
import { isDynamicImportError, retryDynamicImport } from './lazyWithRetry';

test('isDynamicImportError identifies browser and bundler chunk fetch failures', () => {
  assert.equal(
    isDynamicImportError(
      new TypeError(
        'Failed to fetch dynamically imported module: https://example.run.app/src/components/Encounter001View.tsx'
      )
    ),
    true
  );
  assert.equal(isDynamicImportError(new TypeError('Importing a module script failed.')), true);
  const chunkErr = new Error('Loading chunk 42 failed.');
  chunkErr.name = 'ChunkLoadError';
  assert.equal(isDynamicImportError(chunkErr), true);
  assert.equal(isDynamicImportError(new Error('Syntax error inside component')), false);
  assert.equal(isDynamicImportError(null), false);
});

test('retryDynamicImport resolves immediately when first attempt succeeds', async () => {
  let calls = 0;
  const delays: number[] = [];
  const result = await retryDynamicImport(
    async () => {
      calls += 1;
      return { default: 'ok' };
    },
    {
      retries: 3,
      baseDelayMs: 100,
      sleep: async (ms) => {
        delays.push(ms);
      },
    }
  );
  assert.deepEqual(result, { default: 'ok' });
  assert.equal(calls, 1);
  assert.deepEqual(delays, []);
});

test('retryDynamicImport retries transient dynamic import errors with exponential backoff', async () => {
  let calls = 0;
  const delays: number[] = [];
  const result = await retryDynamicImport(
    async () => {
      calls += 1;
      if (calls < 3) {
        throw new TypeError(
          'Failed to fetch dynamically imported module: https://example.run.app/src/components/Encounter001View.tsx'
        );
      }
      return { default: 'recovered' };
    },
    {
      retries: 3,
      baseDelayMs: 100,
      sleep: async (ms) => {
        delays.push(ms);
      },
    }
  );
  assert.deepEqual(result, { default: 'recovered' });
  assert.equal(calls, 3);
  assert.deepEqual(delays, [100, 200]);
});

test('retryDynamicImport does not retry non-import errors', async () => {
  let calls = 0;
  await assert.rejects(
    () =>
      retryDynamicImport(
        async () => {
          calls += 1;
          throw new Error('Unexpected state invariant failure');
        },
        { retries: 3, baseDelayMs: 10, sleep: async () => {} }
      ),
    /Unexpected state invariant failure/
  );
  assert.equal(calls, 1);
});

test('retryDynamicImport propagates error after exhausting retries', async () => {
  let calls = 0;
  const delays: number[] = [];
  await assert.rejects(
    () =>
      retryDynamicImport(
        async () => {
          calls += 1;
          throw new TypeError('Failed to fetch dynamically imported module: /src/View.tsx');
        },
        {
          retries: 2,
          baseDelayMs: 50,
          sleep: async (ms) => {
            delays.push(ms);
          },
        }
      ),
    /Failed to fetch dynamically imported module/
  );
  assert.equal(calls, 3);
  assert.deepEqual(delays, [50, 100]);
});
