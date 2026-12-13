/** HTML of the files screen for each situation. */

import { escapeHtml } from '../html';
import { t } from '../texts';
import type { FileResult } from './job';

export type FilesState =
  | { readonly kind: 'empty' }
  | { readonly kind: 'working'; readonly name: string }
  | { readonly kind: 'too-large' }
  | { readonly kind: 'unreadable' }
  | FileResult;

const another = (): string => `<button class="boton sec" data-file="reset">${t.files.another}</button>`;
// The result takes the focus when it arrives, so that everyone learns about it.
const title = (html: string, style = ''): string => `<h2 id="resultado" tabindex="-1" ${style}>${html}</h2>`;

const failure = (heading: string, message: string): string =>
  `<div class="panel aviso estrecho">${title(heading, 'class="error"')}<p>${message}</p><button class="boton" data-file="reset">${t.files.another}</button></div>`;

const download = (name: string, url: string): string =>
  `<div class="fila"><a class="boton" href="${url}" download="${escapeHtml(name)}">${t.files.download}</a>${another()}</div>`;

/** `url` points to the resulting file, when there is one. */
export function filesView(state: FilesState, url: string): string {
  switch (state.kind) {
    case 'empty':
      return `<div class="soltar" id="soltar"><h2>${t.files.dropTitle}</h2><p>${t.files.dropNote}</p>
        <div class="fila"><button class="boton" data-file="choose">${t.files.choose}</button><button class="boton sec" data-file="example">${t.files.example}</button></div>
        <p class="nota">${t.files.privacy}</p></div>`;
    case 'working':
      return `<div class="panel estrecho" role="status"><h2>${escapeHtml(state.name)}</h2><p class="trabajando">${t.files.working}</p>
        <button class="boton sec" data-file="reset">${t.files.cancel}</button></div>`;
    case 'recovered':
      return `<div class="panel destacado estrecho">${title(escapeHtml(state.name))}<p class="bien">${t.files.identical}</p>
        <p>${t.files.fromTo(state.before, state.data.length)}</p>${download(state.name, url)}</div>`;
    case 'compressed': {
      const { name, before, gzip } = state;
      const after = state.data.length;
      const largest = Math.max(before, after, gzip ?? 0, 1);
      const row = (label: string, size: number, color: string): string =>
        `<div class="medida"><div class="cab"><span>${label}</span><span class="cifra">${t.files.size(size)}</span></div>
        <span class="barra"><i style="width:${(size / largest) * 100}%;background:${color}"></i></span></div>`;
      return `<div class="resul"><div class="panel destacado">${title(escapeHtml(name))}
          <div class="cifra grande">${t.files.saved(before, after)}</div><p>${t.files.fromTo(before, after)}${after < before ? ` ${t.files.dictionary}` : ''}</p>
          <p class="bien">${t.files.checked}</p>${download(name, url)}</div>
        <div class="escena"><h2>${t.files.sizes}</h2>${row(t.files.original, before, 'var(--gris)')}${row('Hufco', after, 'var(--oro)')}
          ${gzip === null ? '' : row('gzip', gzip, 'var(--violeta)')}<p>${t.files.explain(before, after, gzip)}</p></div></div>`;
    }
    case 'too-large':
      return failure(t.files.tooLargeTitle, t.files.tooLarge);
    case 'unreadable':
      return failure(t.files.unreadableTitle, t.files.unreadable);
    case 'failed':
      return failure(...t.files.failures[state.reason]);
  }
}
