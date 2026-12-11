import { ComponentType, lazy, LazyExoticComponent } from 'react';

const DYNAMIC_IMPORT_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /importing a module script failed/i,
  /error loading dynamically imported module/i,
  /loading chunk [\w-]+ failed/i,
  /chunkloaderror/i,
  /failed to load module script/i,
];

export function isDynamicImportError(error: unknown): boolean {
  if (!error) return false;
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? String((error as { name?: unknown }).name ?? '')
      : '';
  const message =
    typeof error === 'string'
      ? error
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : String(error);

  if (name === 'ChunkLoadError') return true;
  return DYNAMIC_IMPORT_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

export interface RetryDynamicImportOptions {
  retries?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Retries transient dynamic ES module import failures (such as brief dev-server restarts
 * or Cloud Run proxy hiccups) with bounded exponential backoff before propagating.
 */
export async function retryDynamicImport<T>(
  importer: () => Promise<T>,
  options: RetryDynamicImportOptions = {}
): Promise<T> {
  const retries = Math.max(0, options.retries ?? 3);
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? 250);
  const sleep = options.sleep ?? defaultSleep;

  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      return await importer();
    } catch (error) {
      if (attempt >= retries || !isDynamicImportError(error)) {
        throw error;
      }
      const delay = baseDelayMs * Math.pow(2, attempt);
      attempt += 1;
      if (delay > 0) {
        await sleep(delay);
      }
    }
  }
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  options?: Pick<RetryDynamicImportOptions, 'retries' | 'baseDelayMs'>
): LazyExoticComponent<T> {
  return lazy(() => retryDynamicImport(importer, options));
}

const PRELOAD_RELOAD_GUARD_KEY = 'cafe_com_o_bode_preload_reload_at';
const PRELOAD_RELOAD_COOLDOWN_MS = 15_000;

/**
 * Handles Vite's `vite:preloadError` event when a stale document tries to load a
 * newly rebuilt or restarted chunk, reloading at most once per cooldown window.
 */
export function registerVitePreloadErrorRecovery(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const lastReloadRaw = window.sessionStorage.getItem(PRELOAD_RELOAD_GUARD_KEY);
      const lastReloadAt = lastReloadRaw ? Number(lastReloadRaw) : 0;
      const now = Date.now();
      if (!Number.isFinite(lastReloadAt) || now - lastReloadAt > PRELOAD_RELOAD_COOLDOWN_MS) {
        event.preventDefault();
        window.sessionStorage.setItem(PRELOAD_RELOAD_GUARD_KEY, String(now));
        window.location.reload();
      }
    } catch {
      // If sessionStorage is unavailable, avoid triggering an unbounded reload loop.
    }
  });
}
