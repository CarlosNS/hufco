import { describe, expect, it } from 'vitest';
import { makeLesson } from '../src/engine';
import { STEPS, type LessonState } from '../src/lesson/steps';
import { placeTree } from '../src/lesson/tree-view';

const stateOf = (text: string): LessonState =>
  ({ text, lesson: makeLesson(text), selected: 0, merges: 0, read: 0, playing: false });

/** Every screen a sentence can lead to. */
function* screens(text: string): Generator<string> {
  const state = stateOf(text);
  const rows = state.lesson.table.length;
  for (const step of STEPS) {
    for (let i = 0; i < rows; i++) {
      state.selected = i;
      state.merges = i;
      state.read = Math.round((i / (rows - 1)) * state.lesson.bits.length);
      yield step.intro(state) + step.status(state) + step.stage(state);
    }
  }
}

describe('lesson screens', () => {
  it('never let typed text become HTML', () => {
    for (const html of screens(`<img src=x onerror="alert('1')"> & <i>`)) {
      expect(html).not.toMatch(/<img|<i>|onerror="/);
    }
  });

  it('never show a broken value', () => {
    const texts = ['ab', 'la luna alumbra la mar', 'ñandú 👩‍🚀 €', `${'a'.repeat(59)}b`, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ01234567'];
    for (const text of texts) {
      for (const html of screens(text)) expect(html).not.toMatch(/undefined|NaN|Infinity|\[object/);
    }
  });

  it('say that a file would be larger or smaller, as it really is', () => {
    expect(STEPS[3].intro(stateOf('la luna alumbra la mar'))).toContain('31 bytes como archivo, más que los 22 del original');
    expect(STEPS[3].intro(stateOf('ab'.repeat(30)))).toContain('menos que los 60 del original');
  });
});

describe('tree drawing', () => {
  it('keeps leaves apart and joins between their branches', () => {
    const { placed, width } = placeTree(makeLesson('el veloz murciélago hindú comía feliz cardillo').tree.root);
    const leaves = [...placed.values()].filter(({ node }) => node.kind === 'leaf').map(({ x }) => x).sort((a, b) => a - b);
    for (let i = 1; i < leaves.length; i++) expect(leaves[i] - leaves[i - 1]).toBeGreaterThanOrEqual(62);
    expect(leaves[0]).toBeGreaterThan(22);
    expect(leaves[leaves.length - 1]).toBeLessThan(width - 22);
    for (const { node, x, y } of placed.values()) {
      if (node.kind === 'leaf') continue;
      const left = placed.get(node.left.id)!;
      const right = placed.get(node.right.id)!;
      expect(left.x < x && x < right.x && left.y > y && right.y > y).toBe(true);
    }
  });
});
