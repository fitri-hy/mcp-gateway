export async function retry<T>(fn: () => Promise<T>, retries = 3, delayMs = 200): Promise<T> {
  let lastErr: any;
  for (let i = 0; i < retries; i++) {
    try { return await fn(); } catch(err){ lastErr = err; await new Promise(r => setTimeout(r, delayMs)); }
  }
  throw lastErr;
}

export function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
