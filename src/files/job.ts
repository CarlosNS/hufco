/** What happens to a file, without any screen: it runs in a worker and in the tests. */

import { HufError, compress, decompress, isHuf, type HufErrorCode } from '../engine';

export type FileResult =
  | { readonly kind: 'compressed'; readonly name: string; readonly data: Uint8Array<ArrayBuffer>; readonly before: number; readonly gzip: number | null }
  | { readonly kind: 'recovered'; readonly name: string; readonly data: Uint8Array<ArrayBuffer>; readonly before: number }
  | { readonly kind: 'failed'; readonly reason: HufErrorCode | 'unexpected' };

/** Compresses any file, or recovers it when it already is a .huf one. */
export async function processFile(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<FileResult> {
  try {
    if (isHuf(bytes) || /\.huf$/i.test(name)) {
      return { kind: 'recovered', name: recoveredName(name), data: decompress(bytes), before: bytes.length };
    }
    const data = compress(bytes);
    // Nobody should delete an original trusting a copy that cannot be read back.
    if (!sameBytes(decompress(data), bytes)) return { kind: 'failed', reason: 'unexpected' };
    return { kind: 'compressed', name: `${name}.huf`, data, before: bytes.length, gzip: await gzipSize(bytes) };
  } catch (error) {
    return { kind: 'failed', reason: error instanceof HufError ? error.code : 'unexpected' };
  }
}

/** Browsers call a repeated download "notas.txt (1).huf": that must give "notas.txt" again. */
export function recoveredName(name: string): string {
  const original = name.replace(/( ?\(\d+\))?\.huf$/i, '');
  return original === name || original === '' ? `recuperado-${name.replace(/\.huf$/i, '')}` : original;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Size with the gzip of the browser, or null when it does not have one. */
async function gzipSize(bytes: Uint8Array<ArrayBuffer>): Promise<number | null> {
  if (typeof CompressionStream === 'undefined') return null;
  const reader = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip')).getReader();
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return size;
    size += value.length;
  }
}
