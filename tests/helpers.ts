/** Small seeded generator: failures can be repeated exactly. */
export function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);

/** Byte n appears Fibonacci(n) times: the frequencies that make the deepest trees. */
export function fibonacciBytes(symbols: number): Uint8Array {
  const counts = [1, 1];
  while (counts.length < symbols) counts.push(counts[counts.length - 1] + counts[counts.length - 2]);
  const out = new Uint8Array(counts.reduce((a, b) => a + b));
  let at = 0;
  counts.forEach((count, byte) => {
    out.fill(byte, at, at + count);
    at += count;
  });
  return out;
}

/** Random data with a random alphabet and more or less uneven frequencies. */
export function randomBytes(random: () => number, maxSize: number): Uint8Array {
  const size = Math.floor(random() * maxSize);
  const alphabet = 1 + Math.floor(random() * 256);
  const start = Math.floor(random() * 256);
  const skew = 1 + random() * 8;
  return Uint8Array.from({ length: size }, () => start + Math.floor(random() ** skew * alphabet));
}
