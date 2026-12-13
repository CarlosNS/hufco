import { describe, expect, it } from 'vitest';
import { makeLesson, readFirstBits, splitLetters } from '../src/engine/lesson';
import { seeded } from './helpers';

describe('lesson', () => {
  it('gives the figures of the mock-up for "la luna alumbra la mar"', () => {
    const lesson = makeLesson('la luna alumbra la mar');
    expect(lesson.originalBits).toBe(176);
    expect(lesson.bits).toHaveLength(62);
    expect(lesson.table[0]).toMatchObject({ letter: 'a', count: 6 });
    expect(lesson.average).toBeCloseTo(2.82, 2);
    expect(lesson.entropy).toBeCloseTo(2.75, 2);
  });

  it('keeps visible letters in one piece', () => {
    expect(splitLetters('ñ👩‍🚀é')).toEqual(['ñ', '👩‍🚀', 'é']);
  });

  it('stays between the entropy and one bit more, and reads back the sentence', () => {
    const random = seeded(20);
    const alphabet = [...'aaaaeeeoosrnidl ,ñáé😀€'];
    for (let round = 0; round < 300; round++) {
      const size = 1 + Math.floor(random() * 60);
      const text = Array.from({ length: size }, () => alphabet[Math.floor(random() * alphabet.length)]).join('');
      const { tree, bits, average, entropy } = makeLesson(text);
      expect(average).toBeGreaterThanOrEqual(entropy - 1e-9);
      expect(average).toBeLessThanOrEqual(entropy + 1);
      expect(readFirstBits(tree.root, bits, bits.length).output.join('')).toBe(text);
    }
  });

  it('shows the way down, bit by bit', () => {
    const { tree, bits, table } = makeLesson('abracadabra');
    const first = table[0];
    expect(bits.startsWith(first.code)).toBe(true);
    expect(readFirstBits(tree.root, bits, 0)).toEqual({ output: [], path: [tree.root] });
    const done = readFirstBits(tree.root, bits, first.code.length);
    expect(done.output).toEqual(['a']);
    expect(done.path).toHaveLength(first.code.length + 1);
    expect(readFirstBits(tree.root, bits, first.code.length + 1).path).toHaveLength(2);
  });

  it('copes with a sentence of one repeated letter', () => {
    const lesson = makeLesson('aaaa');
    expect(lesson).toMatchObject({ bits: '0000', average: 1, entropy: 0 });
    expect(readFirstBits(lesson.tree.root, lesson.bits, 4).output).toEqual(['a', 'a', 'a', 'a']);
  });
});
