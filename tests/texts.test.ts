import { afterEach, describe, expect, it } from 'vitest';
import html from '../index.html?raw';
import { makeLesson } from '../src/engine';
import { filesView } from '../src/files/view';
import { STEPS } from '../src/lesson/steps';
import { LANGUAGES, setLanguage } from '../src/texts';

const { es, en } = LANGUAGES;

/** Paths of every text in an object, such as "files.size". */
const paths = (value: object, prefix = ''): string[] =>
  Object.entries(value).flatMap(([key, each]) => (each && typeof each === 'object' ? paths(each, `${prefix}${key}.`) : [`${prefix}${key}:${typeof each}`]));

afterEach(() => setLanguage('es'));

describe('languages', () => {
  it('have the same texts', () => expect(paths(en).sort()).toEqual(paths(es).sort()));

  it('match index.html, which is what people see before the script runs', () => {
    const fixed = [...html.matchAll(/data-t="(\w+)"[^>]*>([^<]*)</g)];
    expect(fixed.length).toBeGreaterThanOrEqual(20);
    for (const [, key, text] of fixed) expect([key, text]).toEqual([key, es.page[key as keyof typeof es.page]]);
    for (const [, label, key] of html.matchAll(/aria-label="([^"]*)" data-t-label="(\w+)"/g)) {
      expect(label).toBe(es.page[key as keyof typeof es.page]);
    }
  });

  it('do not leave Spanish words on the English screens', () => {
    setLanguage('en');
    const text = en.defaultText;
    const state = { text, lesson: makeLesson(text), selected: 0, merges: 1, read: 3, playing: false };
    const screens = STEPS.map((step) => step.intro(state) + step.status(state) + step.stage(state));
    const data = new Uint8Array(5);
    screens.push(
      filesView({ kind: 'empty' }, ''), filesView({ kind: 'too-large' }, ''), filesView({ kind: 'unreadable' }, ''), filesView({ kind: 'working', name: 'a' }, ''),
      filesView({ kind: 'compressed', name: 'a', data, before: 9, gzip: 4 }, ''), filesView({ kind: 'recovered', name: 'a', data, before: 9 }, ''),
      ...(['not-huf', 'damaged', 'newer-version', 'unexpected'] as const).map((reason) => filesView({ kind: 'failed', reason }, '')));
    for (const screen of screens) {
      const visible = screen.replace(/<[^>]*>/g, ' ') + [...screen.matchAll(/aria-label="([^"]*)"/g)].map((match) => match[1]).join(' ');
      expect(visible).not.toMatch(/[áéíóúñ¿¡«»]|\b(el|la|los|de|que|con|un|una|por|esp)\b/i);
    }
  });
});
