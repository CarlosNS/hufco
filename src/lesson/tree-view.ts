/** Draws the tree as a constellation: stars are joins and dotted lines are branches. */

import type { HuffmanTree, Node } from '../engine';
import { t } from '../texts';

const COLUMN = 62;
const ROW = 74;
const COLOR = {
  gold: '#f9b25a', gold2: '#ffd166', cream: '#f6eee2', gray: '#a89cce', night: '#14102c', panel: '#2a2052', line: '#8fa0e8',
};

export interface Placed {
  readonly node: Node<string>;
  readonly x: number;
  readonly y: number;
  /** -1 for a left branch, 1 for a right one. */
  readonly side: number;
}

/** Leaves share the width evenly and every join sits halfway between its two branches. */
export function placeTree(root: Node<string>): { placed: Map<number, Placed>; width: number; height: number } {
  const placed = new Map<number, Placed>();
  let column = 0;
  let deepest = 0;
  const place = (node: Node<string>, depth: number, side: number): number => {
    deepest = Math.max(deepest, depth);
    const x = node.kind === 'leaf'
      ? column++ * COLUMN + COLUMN / 2
      : (place(node.left, depth + 1, -1) + place(node.right, depth + 1, 1)) / 2;
    placed.set(node.id, { node, x, y: depth * ROW + 30, side });
    return x;
  };
  place(root, 0, 1);
  return { placed, width: column * COLUMN, height: deepest * ROW + 80 };
}

export interface TreeOptions {
  /** Ids of the joins to draw. All of them when missing. */
  readonly joined?: ReadonlySet<number>;
  /** Ids from the top down to a highlighted node. */
  readonly path?: readonly number[];
  /** Id of a join to highlight together with its two branches. */
  readonly fresh?: number;
}

export function drawTree(text: string, tree: HuffmanTree<string>, options: TreeOptions = {}): string {
  const { placed, width, height } = placeTree(tree.root);
  const path = new Set(options.path ?? []);
  const lines: string[] = [];
  const nodes: string[] = [];

  for (const { node, x, y, side } of placed.values()) {
    const lit = path.has(node.id) || node.id === options.fresh;
    if (node.kind === 'leaf') {
      const size = node.symbol === ' ' ? 20 : 28;
      nodes.push(`<rect x="${x - 22}" y="${y - 16}" width="44" height="34" fill="${lit ? COLOR.gold : COLOR.panel}"/>
        <text x="${x}" y="${y + 8}" font-size="${size}" fill="${lit ? COLOR.night : COLOR.cream}">${t.tile(node.symbol)}</text>
        <text x="${x}" y="${y + 40}" font-size="20" fill="${COLOR.gray}">${node.weight}</text>`);
      continue;
    }
    if (options.joined && !options.joined.has(node.id)) continue;
    [node.left, node.right].forEach((child, bit) => {
      const end = placed.get(child.id)!;
      const on = node.id === options.fresh || (path.has(node.id) && path.has(child.id));
      lines.push(`<line x1="${x}" y1="${y}" x2="${end.x}" y2="${end.y}" stroke="${on ? COLOR.gold : COLOR.line}" stroke-width="4" stroke-dasharray="4 5"/>
        <text x="${(x + end.x) / 2 + (bit ? 13 : -13)}" y="${(y + end.y) / 2 + 4}" font-size="22" fill="${on ? COLOR.gold2 : COLOR.gray}">${bit}</text>`);
    });
    const color = lit ? COLOR.gold : COLOR.cream;
    nodes.push(`<path d="M${x - 2} ${y - 14}h4v10h10v4h-10v10h-4v-10h-10v-4h10z" fill="${color}"/>
      <rect x="${x - 6}" y="${y - 8}" width="12" height="12" fill="${color}"/>
      <text x="${x + 22 * side}" y="${y - 6}" font-size="20" fill="${color}">${node.weight}</text>`);
  }

  // Where to look when the tree is wider than the screen, as a share of the width.
  const focus = options.path?.length ? options.path[options.path.length - 1] : options.fresh;
  const look = focus === undefined ? '' : ` data-look="${placed.get(focus)!.x / width}"`;
  return `<div class="lienzo" id="lienzo" tabindex="0" role="img" aria-label="${t.treeLabel(text)}"${look}>
    <svg viewBox="0 0 ${width} ${height}" style="min-width:${Math.round(width * 0.65)}px;max-width:${Math.round(width * 1.25)}px">${lines.join('')}${nodes.join('')}</svg></div>`;
}
