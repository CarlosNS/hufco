import { describe, expect, it } from 'vitest';
import { MAX_LENGTH, byteLengths, canonicalCodes, limitedLengths } from '../src/engine/lengths';
import { buildTree, codesOf } from '../src/engine/tree';
import { seeded } from './helpers';

const randomWeights = (random: () => number, symbols: number, max = 50): [number, number][] =>
  Array.from({ length: symbols }, (_, i) => [i, 1 + Math.floor(random() * max)]);

/** Cheapest cost of any prefix code, trying every set of lengths allowed by Kraft's inequality. */
function bruteForceCost(weights: number[], limit: number): number {
  const sorted = [...weights].sort((a, b) => b - a);
  const search = (i: number, shortest: number, space: number): number => {
    if (i === sorted.length) return 0;
    let best = Infinity;
    for (let length = shortest; length <= limit; length++) {
      const left = space - 2 ** (limit - length);
      if (left >= 0) best = Math.min(best, sorted[i] * length + search(i + 1, length, left));
    }
    return best;
  };
  return search(0, 1, 2 ** limit);
}

describe('tree', () => {
  it('joins the two lightest groups at every step', () => {
    const random = seeded(1);
    for (let round = 0; round < 200; round++) {
      const tree = buildTree(randomWeights(random, 2 + Math.floor(random() * 30)));
      expect(tree.steps).toHaveLength(tree.leaves.length - 1);
      for (const { waiting, join } of tree.steps) {
        const weights = waiting.map((node) => node.weight);
        expect(weights).toEqual([...weights].sort((a, b) => a - b));
        expect([join.left, join.right]).toEqual([waiting[0], waiting[1]]);
      }
    }
  });

  it('gives instantaneous codes: none is the beginning of another', () => {
    const random = seeded(2);
    for (let round = 0; round < 200; round++) {
      const codes = [...codesOf(buildTree(randomWeights(random, 2 + Math.floor(random() * 40))).root).values()].sort();
      for (let i = 1; i < codes.length; i++) expect(codes[i].startsWith(codes[i - 1])).toBe(false);
    }
  });

  it('is never worse than the best code found by brute force', () => {
    const random = seeded(3);
    for (let round = 0; round < 150; round++) {
      const weights = randomWeights(random, 2 + Math.floor(random() * 6), 30);
      const codes = codesOf(buildTree(weights).root);
      const cost = weights.reduce((sum, [symbol, weight]) => sum + weight * codes.get(symbol)!.length, 0);
      expect(cost).toBe(bruteForceCost(weights.map(([, weight]) => weight), 7));
    }
  });

  it('handles a lone symbol and refuses an empty or invalid set', () => {
    expect([...codesOf(buildTree([['a', 5]]).root)]).toEqual([['a', '0']]);
    expect(() => buildTree([])).toThrow(RangeError);
    expect(() => buildTree([['a', 0]])).toThrow(RangeError);
    expect(() => buildTree([['a', NaN]])).toThrow(RangeError);
  });
});

describe('limited lengths', () => {
  it('are the best possible ones within the limit', () => {
    const random = seeded(4);
    for (let round = 0; round < 200; round++) {
      const limit = 3 + Math.floor(random() * 2);
      const weights = randomWeights(random, 2 + Math.floor(random() * 7), random() < 0.5 ? 5 : 500);
      const lengths = limitedLengths(weights, limit);
      const cost = weights.reduce((sum, [symbol, weight]) => sum + weight * lengths.get(symbol)!, 0);
      expect(Math.max(...lengths.values())).toBeLessThanOrEqual(limit);
      expect(cost).toBe(bruteForceCost(weights.map(([, weight]) => weight), limit));
    }
  });

  it('match plain Huffman when the limit does not matter', () => {
    const random = seeded(5);
    for (let round = 0; round < 50; round++) {
      const weights = randomWeights(random, 2 + Math.floor(random() * 60));
      const codes = codesOf(buildTree(weights).root);
      const limited = limitedLengths(weights, 30);
      const cost = (length: (symbol: number) => number) => weights.reduce((sum, [s, w]) => sum + w * length(s), 0);
      expect(cost((s) => limited.get(s)!)).toBe(cost((s) => codes.get(s)!.length));
    }
  });

  it('never go over 15 bits, even with all 256 bytes and extreme frequencies', () => {
    const counts = Float64Array.from({ length: 256 }, (_, i) => Math.min(1.6 ** i, 2 ** 40));
    const lengths = byteLengths(counts);
    expect(Math.max(...lengths)).toBe(MAX_LENGTH);
    expect(Math.min(...lengths)).toBeGreaterThan(0);
    expect(lengths.reduce((sum, length) => sum + 2 ** -length, 0)).toBe(1);
  });
});

describe('canonical codes', () => {
  it('follow the example of the DEFLATE standard (RFC 1951, 3.2.2)', () => {
    const lengths = new Uint8Array(256);
    lengths.set([3, 3, 3, 3, 3, 2, 4, 4], 'A'.charCodeAt(0));
    const codes = canonicalCodes(lengths);
    expect([...codes.slice(65, 73)]).toEqual([0b010, 0b011, 0b100, 0b101, 0b110, 0b00, 0b1110, 0b1111]);
  });
});
