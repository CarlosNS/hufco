import { describe, expect, it } from 'vitest';
import { EXAMPLE } from '../src/files/example';
import { processFile, recoveredName, type FileResult } from '../src/files/job';
import { filesView } from '../src/files/view';
import { es } from '../src/texts';
import { seeded, utf8 } from './helpers';

const bytes = (text: string) => new Uint8Array(utf8(text));

async function there(name: string, data: Uint8Array<ArrayBuffer>) {
  const result = await processFile(name, data);
  if (result.kind !== 'compressed') throw new Error(`Unexpected ${result.kind}`);
  return result;
}

describe('files', () => {
  it('compress and come back with their name', async () => {
    const result = await there('quijote.txt', bytes(EXAMPLE));
    expect(result.name).toBe('quijote.txt.huf');
    expect(result.data.length).toBeLessThan(result.before);
    expect(result.gzip).toBeGreaterThan(0);
    const back = await processFile(result.name, result.data);
    expect(back).toMatchObject({ kind: 'recovered', name: 'quijote.txt' });
    expect(new TextDecoder().decode((back as { data: Uint8Array }).data)).toBe(EXAMPLE);
  });

  it('are recognised by their content even after being renamed', async () => {
    const { data } = await there('a.txt', bytes(EXAMPLE));
    expect(await processFile('foto.png', data)).toMatchObject({ kind: 'recovered', name: 'recuperado-foto.png' });
  });

  it('say what is wrong', async () => {
    expect(await processFile('falso.huf', bytes('hola'))).toEqual({ kind: 'failed', reason: 'not-huf' });
    const { data } = await there('a.txt', bytes(EXAMPLE));
    data[data.length - 9] ^= 4;
    expect(await processFile('a.txt.huf', data)).toEqual({ kind: 'failed', reason: 'damaged' });
  });

  it('get back the name given by the browser to repeated downloads', () => {
    expect(recoveredName('notas.txt.huf')).toBe('notas.txt');
    expect(recoveredName('notas.txt (1).huf')).toBe('notas.txt');
    expect(recoveredName('notas.txt(2).HUF')).toBe('notas.txt');
    expect(recoveredName('notas (1).txt.huf')).toBe('notas (1).txt');
    expect(recoveredName('.huf')).toBe('recuperado-');
  });
});

describe('files screen', () => {
  const view = (result: FileResult) => filesView(result, 'blob:x');

  it('never lets a file name become HTML', async () => {
    const name = `"><img src=x onerror='alert(1)'>.txt`;
    const result = await there(name, bytes(EXAMPLE));
    for (const html of [view(result), view(await processFile(result.name, result.data)), filesView({ kind: 'working', name }, '')]) {
      expect(html).not.toMatch(/<img|onerror='/);
    }
  });

  it('is honest when a file does not shrink', async () => {
    const random = seeded(30);
    const noise = await there('ruido.zip', Uint8Array.from({ length: 5000 }, () => random() * 256));
    expect(view(noise)).toContain('0 % menos');
    expect(view(noise)).toContain(es.files.explain(5000, noise.data.length, noise.gzip));
    expect(es.files.explain(5000, noise.data.length, noise.gzip)).toMatch(/no se deja encoger/);
    expect(view(noise)).not.toContain(es.files.dictionary);
    const empty = await there('vacio.txt', bytes(''));
    expect(view(empty)).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('writes sizes and savings without surprises', () => {
    expect([0, 999, 1000, 14691, 52443600].map(es.files.size)).toEqual(['0 B', '999 B', '1,0 kB', '14,7 kB', '52,4 MB']);
    expect(es.files.size(999960)).toBe('1,0 MB');
    expect(es.files.saved(14691, 9087)).toBe('38 % menos');
    expect(es.files.saved(29756, 29611)).toBe('0,5 % menos');
  });

  it('only says that gzip wins when it does', () => {
    expect(es.files.explain(1000, 600, 400)).toMatch(/gzip ocupa menos/);
    expect(es.files.explain(1000, 600, 650)).toMatch(/Hufco ocupa menos/);
    expect(es.files.explain(1000, 600, null)).not.toMatch(/gzip/);
  });
});
