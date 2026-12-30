import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearChunkReloadFlag,
  isDynamicImportError,
  retryDynamicImport,
  shouldAutoReloadForChunkError,
} from './lazyWithRetry';

test('isDynamicImportError matches browser dynamic import failures and ignores regular errors', () => {
  assert.equal(
    isDynamicImportError(
      new TypeError('Failed to fetch dynamically imported module: https://example.com/View.tsx')
    ),
    true
  );
  assert.equal(isDynamicImportError(new Error('Importing a module script failed.')), true);
  assert.equal(isDynamicImportError(new Error('Loading chunk 42 failed.')), true);
  assert.equal(isDynamicImportError(new Error('Cannot read properties of undefined')), false);
});

test('retryDynamicImport retries transient import failures with backoff and succeeds', async () => {
  const delays: number[] = [];
  let attempts = 0;

  const result = await retryDynamicImport(
    async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new TypeError('Failed to fetch dynamically imported module: /PortfolioView.tsx');
      }
      return 'loaded';
    },
    {
      retries: 2,
      baseDelayMs: 200,
      wait: async (ms) => {
        delays.push(ms);
      },
    }
  );

  assert.equal(result, 'loaded');
  assert.equal(attempts, 3);
  assert.deepEqual(delays, [200, 400]);
});

test('retryDynamicImport does not retry non-chunk runtime errors', async () => {
  let attempts = 0;
  await assert.rejects(
    retryDynamicImport(
      async () => {
        attempts += 1;
        throw new Error('Syntax or runtime bug');
      },
      { retries: 2, wait: async () => {} }
    ),
    /Syntax or runtime bug/
  );
  assert.equal(attempts, 1);
});

test('shouldAutoReloadForChunkError reloads once within cooldown and resets after clearing', () => {
  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };

  assert.equal(shouldAutoReloadForChunkError(storage, 'PortfolioView', 1000, 15_000), true);
  assert.equal(shouldAutoReloadForChunkError(storage, 'PortfolioView', 5000, 15_000), false);
  assert.equal(shouldAutoReloadForChunkError(storage, 'PortfolioView', 17_000, 15_000), true);

  clearChunkReloadFlag(storage, 'PortfolioView');
  assert.equal(shouldAutoReloadForChunkError(storage, 'PortfolioView', 17_100, 15_000), true);
});
