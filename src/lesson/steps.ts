/** The six steps of the lesson. Each one turns the state into HTML and nothing else. */

import { compress, readFirstBits, type Lesson } from '../engine';
import { escapeHtml } from '../html';
import { t } from '../texts';
import { drawTree } from './tree-view';

export interface LessonState {
  readonly text: string;
  readonly lesson: Lesson;
  /** Row of the table chosen by the person. */
  selected: number;
  /** Joins already made in step 2. */
  merges: number;
  /** Bits already read in step 5. */
  read: number;
  playing: boolean;
}

export interface Step {
  intro(state: LessonState): string;
  /** Changes while the person plays; screen readers announce it. */
  status(state: LessonState): string;
  stage(state: LessonState): string;
}

const bar = (share: number, color = 'var(--oro)'): string =>
  `<span class="barra"><i style="width:${share * 100}%;background:${color}"></i></span>`;

const count: Step = {
  intro: () => t.count.intro,
  status: ({ lesson, selected }) => t.count.status(lesson.table[selected], lesson.letters.length),
  stage({ lesson, selected }) {
    const chosen = lesson.table[selected].letter;
    const letters = lesson.letters
      .map((letter) => `<span class="${letter === chosen ? 'on' : ''}">${letter === ' ' ? '&nbsp;' : escapeHtml(letter)}</span>`);
    const rows = lesson.table.map((row, i) => `<button id="letra-${i}" data-select="${i}" aria-pressed="${i === selected}" class="${i === selected ? 'on' : ''}">
      <b>${t.tile(row.letter)}</b>${bar(row.count / lesson.table[0].count)}<span>${t.count.share(row)}</span></button>`);
    return `<div class="frase">${letters.join('')}</div><div class="barras">${rows.join('')}</div>`;
  },
};

const merge: Step = {
  intro: () => t.merge.intro,
  status({ lesson, merges }) {
    const step = lesson.tree.steps[merges];
    return step ? t.merge.status(step.waiting[0], step.waiting[1]) : t.merge.done;
  },
  stage({ text, lesson, merges }) {
    const { steps, root } = lesson.tree;
    const step = steps[merges];
    const waiting = step ? step.waiting : [root];
    const groups = waiting.map((node, i) => `<span class="${step && i < 2 ? 'sig' : ''}">${t.merge.waiting(node)}</span>`);
    const joined = new Set(steps.slice(0, merges).map(({ join }) => join.id));
    return `<div class="fila mandos"><button class="boton" id="unir" data-do="join" ${step ? '' : 'disabled'}>${t.merge.join}</button>
      <button class="boton sec" id="unir-todo" data-do="join-all">${step ? t.merge.joinAll : t.merge.again}</button>
      <span class="nota">${t.merge.progress(merges, steps.length)}</span></div>
      <div class="cola">${groups.join('')}</div>
      ${drawTree(text, lesson.tree, { joined, fresh: steps[merges - 1]?.join.id })}`;
  },
};

const code: Step = {
  intro: () => t.code.intro,
  status: ({ lesson, selected }) => t.code.status(lesson.table[selected]),
  stage({ text, lesson, selected }) {
    const chosen = lesson.table[selected];
    const path = readFirstBits(lesson.tree.root, chosen.code, chosen.code.length).path.map((node) => node.id);
    const rows = lesson.table.map((row, i) => `<tr class="${i === selected ? 'on' : ''}">
      <td><button id="codigo-${i}" data-select="${i}" aria-pressed="${i === selected}" aria-label="${t.code.show(row.letter)}">${t.tile(row.letter)}</button></td>
      <td>${row.count}</td><td class="cod">${row.code}</td></tr>`);
    return `<div class="conarbol"><table><thead><tr><th>${t.code.letter}</th><th>${t.code.count}</th><th>${t.code.code}</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table>${drawTree(text, lesson.tree, { path })}</div>`;
  },
};

const write: Step = {
  intro({ text, lesson }) {
    const bytes = new TextEncoder().encode(text);
    return t.write.intro(lesson, bytes.length, compress(bytes).length);
  },
  status: () => '',
  stage({ lesson }) {
    const encoder = new TextEncoder();
    const codes = new Map(lesson.table.map((row) => [row.letter, row.code]));
    const plain = (letter: string): string =>
      Array.from(encoder.encode(letter), (byte) => byte.toString(2).padStart(8, '0')).join(' ');
    const tiles = (bits: (letter: string) => string, style: string): string =>
      `<div class="bits">${lesson.letters.map((letter) => `<span><small>${t.tile(letter)}</small><span class="${style}">${bits(letter)}</span></span>`).join('')}</div>`;
    return `<h2 class="rotulo">${t.write.before(lesson.originalBits)}</h2>${bar(1, 'var(--gris)')}${tiles(plain, '')}
      <h2 class="rotulo" style="color:var(--oro)">${t.write.after(lesson.bits.length)}</h2>${bar(lesson.bits.length / lesson.originalBits)}
      ${tiles((letter) => codes.get(letter)!, 'cod')}`;
  },
};

const read: Step = {
  intro: () => t.read.intro,
  status({ lesson, read: done }) {
    if (done === 0) return t.read.start;
    if (done >= lesson.bits.length) return t.read.done;
    const { path } = readFirstBits(lesson.tree.root, lesson.bits, done);
    const node = path[path.length - 1];
    const bit = lesson.bits[done - 1];
    return node.kind === 'leaf' ? t.read.found(bit, node.symbol) : t.read.branch(bit);
  },
  stage({ text, lesson, read: done, playing }) {
    const { bits, tree } = lesson;
    const { output, path } = readFirstBits(tree.root, bits, done);
    const end = done >= bits.length;
    const tape = done === 0 ? bits
      : `<span class="ya">${bits.slice(0, done - 1)}</span><span class="ahora">${bits[done - 1]}</span>${bits.slice(done)}`;
    return `<div class="fila mandos"><button class="boton" id="leer" data-do="read" ${end ? 'disabled' : ''}>${t.read.one}</button>
      <button class="boton sec" id="leer-todo" data-do="play">${playing ? t.read.pause : end ? t.read.again : t.read.all}</button></div>
      <div class="tira" role="img" aria-label="${t.read.bits}">${tape}</div>
      <div class="salida">${escapeHtml(output.join('')) || `<span class="gris">${t.read.empty}</span>`}</div>
      ${drawTree(text, tree, { path: path.map((node) => node.id) })}`;
  },
};

const measure: Step = {
  intro: ({ lesson }) => t.measure.intro(lesson),
  status: () => '',
  stage({ lesson }) {
    const original = lesson.originalBits / lesson.letters.length;
    const row = (name: string, value: number, color: string, note: string): string =>
      `<div class="medida"><div class="cab"><span>${name}</span><span class="cifra">${t.number(value, 2)}</span></div>
      ${bar(value / original, color)}<span class="nota">${note}</span></div>`;
    return `<div class="ahorro"><div class="cifra grande">${t.measure.saved(1 - lesson.bits.length / lesson.originalBits)}</div>
      <span class="gris">${t.measure.savedNote}</span></div>
      <h2 class="rotulo">${t.measure.title}</h2>
      ${row(t.measure.original, original, 'var(--gris)', t.measure.originalNote)}
      ${row(t.measure.huffman, lesson.average, 'var(--oro)', t.measure.huffmanNote)}
      ${row(t.measure.limit, lesson.entropy, 'var(--verde)', t.measure.limitNote)}`;
  },
};

export const STEPS: readonly Step[] = [count, merge, code, write, read, measure];
