/** Behaviour of the files screen: choosing, dropping, working and downloading. */

import { EXAMPLE } from './example';
import type { FileResult } from './job';
import { filesView, type FilesState } from './view';

/** Everything is done in memory, several copies at a time. */
export const MAX_SIZE = 200 * 1024 * 1024;

/** Returns a function that draws the screen again, for when the language changes. */
export function startFilesScreen(root: HTMLElement, isOpen: () => boolean): () => void {
  const input = document.createElement('input');
  input.type = 'file';
  let worker: Worker | undefined;
  let url = '';
  let current: FilesState = { kind: 'empty' };

  function show(state: FilesState): void {
    current = state;
    URL.revokeObjectURL(url);
    url = 'data' in state ? URL.createObjectURL(new Blob([state.data])) : '';
    root.innerHTML = filesView(state, url);
    document.getElementById('resultado')?.focus();
  }

  function stop(): void {
    worker?.terminate();
    worker = undefined;
  }

  function open(file: File): void {
    stop();
    if (file.size > MAX_SIZE) return show({ kind: 'too-large' });
    show({ kind: 'working', name: file.name });
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<FileResult>) => {
      stop();
      show(data);
    };
    // For instance, when a folder is dropped or the file was deleted meanwhile.
    worker.onerror = () => {
      stop();
      show({ kind: 'unreadable' });
    };
    worker.postMessage(file);
  }

  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) open(file);
    input.value = ''; // Lets the same file be chosen again.
  });

  root.addEventListener('click', (event) => {
    const action = (event.target as Element).closest<HTMLElement>('[data-file]')?.dataset.file;
    if (action === 'choose') input.click();
    if (action === 'example') open(new File([EXAMPLE], 'quijote.txt'));
    if (action === 'reset') {
      stop();
      show({ kind: 'empty' });
      root.querySelector('button')?.focus();
    }
  });

  // Without this, dropping a file outside the box would replace the page with it.
  document.addEventListener('dragover', (event) => {
    event.preventDefault();
    document.getElementById('soltar')?.classList.add('encima');
  });
  document.addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) document.getElementById('soltar')?.classList.remove('encima');
  });
  document.addEventListener('drop', (event) => {
    event.preventDefault();
    document.getElementById('soltar')?.classList.remove('encima');
    const file = event.dataTransfer?.files[0];
    if (file && isOpen()) open(file);
  });

  const redraw = (): void => { root.innerHTML = filesView(current, url); };
  redraw();
  return redraw;
}
