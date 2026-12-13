/** Huffman tree construction, shared by the lesson and the file codec. */

export interface Leaf<S> {
  readonly kind: 'leaf';
  readonly id: number;
  readonly weight: number;
  readonly symbol: S;
}

export interface Join<S> {
  readonly kind: 'join';
  readonly id: number;
  readonly weight: number;
  readonly left: Node<S>;
  readonly right: Node<S>;
}

export type Node<S> = Leaf<S> | Join<S>;

/** One merge: the groups waiting before it (lightest first) and the join it makes. */
export interface MergeStep<S> {
  readonly waiting: readonly Node<S>[];
  readonly join: Join<S>;
}

export interface HuffmanTree<S> {
  readonly root: Node<S>;
  readonly leaves: readonly Leaf<S>[];
  readonly steps: readonly MergeStep<S>[];
}

/** Lightest first. Ties go to the oldest node, so equal input always gives an equal tree. */
const byWeight = (a: Node<unknown>, b: Node<unknown>): number => a.weight - b.weight || a.id - b.id;

/** Builds the tree by joining the two lightest groups until one is left. */
export function buildTree<S>(weights: Iterable<readonly [S, number]>): HuffmanTree<S> {
  let nextId = 0;
  const leaves: Leaf<S>[] = [];
  for (const [symbol, weight] of weights) {
    if (!(weight > 0)) throw new RangeError('Every weight must be greater than zero');
    leaves.push({ kind: 'leaf', id: nextId++, weight, symbol });
  }
  if (leaves.length === 0) throw new RangeError('A tree needs at least one symbol');

  const steps: MergeStep<S>[] = [];
  let waiting: Node<S>[] = [...leaves].sort(byWeight);
  while (waiting.length > 1) {
    const [left, right, ...rest] = waiting;
    const join: Join<S> = { kind: 'join', id: nextId++, weight: left.weight + right.weight, left, right };
    steps.push({ waiting, join });
    // A new join has the highest id, so it goes after every group of the same weight.
    const at = rest.findIndex((node) => node.weight > join.weight);
    rest.splice(at === -1 ? rest.length : at, 0, join);
    waiting = rest;
  }
  return { root: waiting[0], leaves, steps };
}

/** Code of every symbol: 0 for each left branch and 1 for each right one. */
export function codesOf<S>(root: Node<S>): Map<S, string> {
  const codes = new Map<S, string>();
  // A lone symbol has no branches, but it still needs one bit to be written.
  if (root.kind === 'leaf') return codes.set(root.symbol, '0');
  const walk = (node: Node<S>, prefix: string): void => {
    if (node.kind === 'leaf') {
      codes.set(node.symbol, prefix);
      return;
    }
    walk(node.left, prefix + '0');
    walk(node.right, prefix + '1');
  };
  walk(root, '');
  return codes;
}
