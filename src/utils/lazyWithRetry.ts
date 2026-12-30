import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const CHUNK_RELOAD_PREFIX = 'gigi_chunk_reload_';
const DEFAULT_RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'string'
        ? error
        : '';

  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\w-]+ failed|ChunkLoadError/i.test(
    message
  );
}

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function shouldAutoReloadForChunkError(
  storage: StorageLike | null | undefined,
  chunkKey: string,
  nowMs: number = Date.now(),
  cooldownMs: number = DEFAULT_RELOAD_COOLDOWN_MS
): boolean {
  if (!storage) return false;
  const key = `${CHUNK_RELOAD_PREFIX}${chunkKey}`;
  try {
    const raw = storage.getItem(key);
    const lastTs = raw ? Number(raw) : NaN;
    if (Number.isFinite(lastTs) && nowMs - lastTs < cooldownMs) {
      return false;
    }
    storage.setItem(key, String(nowMs));
    return true;
  } catch {
    return false;
  }
}

export function clearChunkReloadFlag(
  storage: Pick<Storage, 'removeItem'> | null | undefined,
  chunkKey: string
): void {
  if (!storage) return;
  try {
    storage.removeItem(`${CHUNK_RELOAD_PREFIX}${chunkKey}`);
  } catch {
    // Ignore storage access errors in restricted iframes.
  }
}

export interface RetryImportOptions {
  retries?: number;
  baseDelayMs?: number;
  wait?: (ms: number) => Promise<void>;
}

const defaultWait = (ms: number) =>
  new Promise<void>((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });

export async function retryDynamicImport<T>(
  factory: () => Promise<T>,
  options: RetryImportOptions = {}
): Promise<T> {
  const retries = options.retries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 450;
  const wait = options.wait ?? defaultWait;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await factory();
    } catch (error) {
      lastError = error;
      if (!isDynamicImportError(error) || attempt >= retries) {
        throw error;
      }
      await wait(baseDelayMs * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  chunkKey: string
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      const mod = await retryDynamicImport(factory);
      if (typeof window !== 'undefined') {
        clearChunkReloadFlag(window.sessionStorage, chunkKey);
      }
      return mod;
    } catch (error) {
      if (
        typeof window !== 'undefined' &&
        isDynamicImportError(error) &&
        shouldAutoReloadForChunkError(window.sessionStorage, chunkKey)
      ) {
        window.location.reload();
        // Keep Suspense mounted briefly while the browser navigates to the reloaded page.
        return new Promise<{ default: T }>(() => {});
      }
      throw error;
    }
  });
}
