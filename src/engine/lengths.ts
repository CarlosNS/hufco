/** Code lengths for the file format, never longer than MAX_LENGTH bits. */

import { buildTree, codesOf } from './tree';

/** Lengths are stored in 4 bits, where 0 is not a valid length. */
export const MAX_LENGTH = 15;

/**
 * Best possible lengths with a limit, by the package-merge algorithm.
 * Plain Huffman can go deeper than the limit when frequencies are very uneven.
 */
export function limitedLengths<S>(weights: readonly (readonly [S, number])[], limit: number): Map<S, number> {
  if (weights.length > 2 ** limit) throw new RangeError('Too many symbols for this limit');
  if (weights.length === 1) return new Map([[weights[0][0], 1]]);

  interface Package { weight: number; symbols: S[] }
  const singles: Package[] = weights
    .map(([symbol, weight]) => ({ weight, symbols: [symbol] }))
    .sort((a, b) => a.weight - b.weight);

  let row = singles;
  for (let level = 1; level < limit; level++) {
    const pairs: Package[] = [];
    for (let i = 0; i + 1 < row.length; i += 2) {
      pairs.push({ weight: row[i].weight + row[i + 1].weight, symbols: [...row[i].symbols, ...row[i + 1].symbols] });
    }
    row = [...singles, ...pairs].sort((a, b) => a.weight - b.weight);
  }

  // Each time a symbol appears among the chosen packages, its code grows one bit.
  const lengths = new Map<S, number>();
  for (const { symbols } of row.slice(0, 2 * weights.length - 2)) {
    for (const symbol of symbols) lengths.set(symbol, (lengths.get(symbol) ?? 0) + 1);
  }
  return lengths;
}

/** Code length in bits of each byte value, or 0 when it is not used. */
export function byteLengths(counts: ArrayLike<number>): Uint8Array {
  const lengths = new Uint8Array(256);
  const used: [number, number][] = [];
  for (let byte = 0; byte < 256; byte++) if (counts[byte] > 0) used.push([byte, counts[byte]]);
  if (used.length === 0) return lengths;

  const codes = codesOf(buildTree(used).root);
  let longest = 0;
  for (const [byte, code] of codes) {
    lengths[byte] = Math.min(code.length, 255);
    longest = Math.max(longest, code.length);
  }
  if (longest > MAX_LENGTH) {
    for (const [byte, length] of limitedLengths(used, MAX_LENGTH)) lengths[byte] = length;
  }
  return lengths;
}

/**
 * Canonical codes: shorter first and, within a length, in byte order.
 * Knowing the lengths is enough to rebuild them, so files only store lengths.
 */
export function canonicalCodes(lengths: Uint8Array): Uint16Array {
  const perLength = new Uint16Array(MAX_LENGTH + 1);
  for (const length of lengths) if (length > 0) perLength[length]++;

  const next = new Uint16Array(MAX_LENGTH + 2);
  for (let length = 1; length <= MAX_LENGTH; length++) next[length + 1] = (next[length] + perLength[length]) << 1;

  const codes = new Uint16Array(256);
  for (let byte = 0; byte < 256; byte++) if (lengths[byte] > 0) codes[byte] = next[lengths[byte]]++;
  return codes;
}
