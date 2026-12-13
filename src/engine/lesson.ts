/** Everything the lesson shows about a sentence, computed once. */

import { buildTree, codesOf, type HuffmanTree, type Node } from './tree';

export interface LetterInfo {
  readonly letter: string;
  readonly count: number;
  /** From 0 to 1. */
  readonly share: number;
  readonly code: string;
}

export interface Lesson {
  /** The sentence, split into the letters a person sees. */
  readonly letters: readonly string[];
  /** Different letters, most frequent first. */
  readonly table: readonly LetterInfo[];
  readonly tree: HuffmanTree<string>;
  /** The whole sentence in Huffman codes, as a string of 0 and 1. */
  readonly bits: string;
  /** Size in UTF-8, the usual way of storing text. */
  readonly originalBits: number;
  /** Average bits per letter with this tree. */
  readonly average: number;
  /** Lowest possible average when coding letter by letter. */
  readonly entropy: number;
}

/** Splits into visible letters, so that accents and joined emoji stay in one piece. */
export function splitLetters(text: string): string[] {
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) return [...text];
  return Array.from(new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(text), (part) => part.segment);
}

export function makeLesson(text: string): Lesson {
  const letters = splitLetters(text);
  const counts = new Map<string, number>();
  for (const letter of letters) counts.set(letter, (counts.get(letter) ?? 0) + 1);

  const tree = buildTree(counts);
  const codes = codesOf(tree.root);
  const table = [...counts]
    .map(([letter, count]) => ({ letter, count, share: count / letters.length, code: codes.get(letter)! }))
    .sort((a, b) => b.count - a.count); // Stable: ties keep the order of the sentence.
  const bits = letters.map((letter) => codes.get(letter)!).join('');

  return {
    letters,
    table,
    tree,
    bits,
    originalBits: new TextEncoder().encode(text).length * 8,
    average: bits.length / letters.length,
    // "+ 0" turns the -0 of a single repeated letter into a plain 0.
    entropy: -table.reduce((sum, { share }) => sum + share * Math.log2(share), 0) + 0,
  };
}

export interface ReadState {
  /** Letters already recovered. */
  readonly output: readonly string[];
  /** Nodes from the top of the tree to the current one. */
  readonly path: readonly Node<string>[];
}

/** State of the decoder after reading the first `count` bits. */
export function readFirstBits(root: Node<string>, bits: string, count: number): ReadState {
  const output: string[] = [];
  let path: Node<string>[] = [root];
  for (let i = 0; i < Math.min(count, bits.length); i++) {
    if (root.kind === 'leaf') {
      output.push(root.symbol);
      continue;
    }
    // A finished letter stays on show until the next bit, which starts again from the top.
    if (path[path.length - 1].kind === 'leaf') path = [root];
    const node = path[path.length - 1];
    if (node.kind === 'leaf') break;
    const next = bits[i] === '0' ? node.left : node.right;
    path.push(next);
    if (next.kind === 'leaf') output.push(next.symbol);
  }
  return { output, path };
}
