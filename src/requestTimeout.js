export const REQUEST_TIMEOUT_CODE = 'REQUEST_TIMEOUT';

export function withTimeout(promise, timeoutMs, message, code = REQUEST_TIMEOUT_CODE) {
  const safeMs = Math.max(1, timeoutMs);
  let timerId;
  const timeout = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const error = new Error(message);
      error.code = code;
      reject(error);
    }, safeMs);
  });
  return Promise.race([
    Promise.resolve(promise).finally(() => clearTimeout(timerId)),
    timeout,
  ]);
}

export function isTransientError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const status = Number(error.status || 0);
  if (
    code === REQUEST_TIMEOUT_CODE ||
    code === 'ACCESS_TIMEOUT' ||
    code === 'ACCESS_TRANSIENT' ||
    code === 'PGRST000' ||
    code === 'PGRST001' ||
    code === 'PGRST002' ||
    code === '57014' ||
    code === '502' ||
    code === '503' ||
    code === '504' ||
    status >= 500
  ) {
    return true;
  }
  if (error.name === 'AbortError') return true;
  const message = String(error.message || '');
  return /taking too long|unable to reach|timed out|failed to fetch|networkerror|load failed|fetch failed|connection refused|temporarily unavailable/i.test(
    message,
  );
}

export function computeBackoffDelay(baseMs, failures, maxMs) {
  const exponent = Math.max(0, Math.min(failures, 6));
  return Math.min(maxMs, baseMs * (2 ** exponent));
}
