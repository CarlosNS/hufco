/** Reads and writes .huf files. The format is described in docs/formato.md. */

import { crc32 } from './crc32';
import { MAX_LENGTH, byteLengths, canonicalCodes } from './lengths';

const MAGIC = [0x48, 0x55, 0x46, 0x43]; // "HUFC"
const VERSION = 1;
const STORED = 0;
const HUFFMAN = 1;

export type HufErrorCode = 'not-huf' | 'newer-version' | 'damaged';

/** The only error that decompress throws. The screen decides the wording from `code`. */
export class HufError extends Error {
  constructor(readonly code: HufErrorCode, detail: string) {
    super(detail);
    this.name = 'HufError';
  }
}

const damaged = (detail: string): HufError => new HufError('damaged', detail);

export function compress(data: Uint8Array): Uint8Array<ArrayBuffer> {
  const counts = new Float64Array(256);
  for (let i = 0; i < data.length; i++) counts[data[i]]++;
  const lengths = byteLengths(counts);

  let bits = 0;
  for (let byte = 0; byte < 256; byte++) bits += counts[byte] * lengths[byte];
  const table = data.length > 0 ? writeTable(lengths) : [];
  const payload = Math.ceil(bits / 8);

  // When Huffman does not help, keep the data as it is: a file never grows beyond its header.
  const useHuffman = table.length + payload < data.length;
  const crc = crc32(data);
  const header = [
    ...MAGIC, VERSION, useHuffman ? HUFFMAN : STORED, ...writeNumber(data.length),
    crc & 0xff, (crc >>> 8) & 0xff, (crc >>> 16) & 0xff, crc >>> 24,
  ];
  if (useHuffman) header.push(...table);

  const out = new Uint8Array(header.length + (useHuffman ? payload : data.length));
  out.set(header);
  if (useHuffman) writeBits(data, lengths, out, header.length);
  else out.set(data, header.length);
  return out;
}

/** Whether the content starts like a .huf file, whatever its name. */
export const isHuf = (file: Uint8Array): boolean => MAGIC.every((byte, i) => file[i] === byte);

export function decompress(file: Uint8Array): Uint8Array<ArrayBuffer> {
  if (!isHuf(file)) throw new HufError('not-huf', 'The signature is missing');
  const reader = new Reader(file, MAGIC.length);
  const version = reader.byte();
  if (version > VERSION) throw new HufError('newer-version', `Unknown version ${version}`);
  if (version !== VERSION) throw damaged('Bad version');

  const method = reader.byte();
  const size = reader.number();
  const crc = (reader.byte() | (reader.byte() << 8) | (reader.byte() << 16) | (reader.byte() << 24)) >>> 0;

  let data: Uint8Array<ArrayBuffer>;
  if (method === STORED) {
    data = new Uint8Array(reader.rest());
    if (data.length !== size) throw damaged('Wrong size');
  } else if (method === HUFFMAN) {
    const lengths = readTable(reader);
    data = readBits(reader.rest(), lengths, size);
  } else {
    throw damaged('Unknown method');
  }
  if (crc32(data) !== crc) throw damaged('Checksum mismatch');
  return data;
}

/** Walks through the header, failing cleanly when the file is cut short. */
class Reader {
  constructor(private readonly file: Uint8Array, private at: number) {}

  byte(): number {
    if (this.at >= this.file.length) throw damaged('The file is cut short');
    return this.file[this.at++];
  }

  /** Little-endian groups of 7 bits; the high bit says whether more follow. */
  number(): number {
    let value = 0;
    for (let scale = 1; scale <= 2 ** 49; scale *= 128) {
      const byte = this.byte();
      value += (byte & 0x7f) * scale;
      if (byte < 0x80) {
        if (byte === 0 && scale > 1) throw damaged('Badly written number');
        if (!Number.isSafeInteger(value)) break;
        return value;
      }
    }
    throw damaged('Number too large');
  }

  rest(): Uint8Array {
    return this.file.subarray(this.at);
  }
}

function writeNumber(value: number): number[] {
  const bytes: number[] = [];
  while (value >= 0x80) {
    bytes.push((value % 0x80) | 0x80);
    value = Math.floor(value / 0x80);
  }
  bytes.push(value);
  return bytes;
}

/**
 * Which bytes are used, in two levels of 16-bit masks (groups of 16 values, then
 * values in each group), followed by the length of each used byte in 4 bits.
 */
function writeTable(lengths: Uint8Array): number[] {
  let groups = 0;
  const masks: number[] = [];
  const nibbles: number[] = [];
  for (let group = 0; group < 16; group++) {
    let mask = 0;
    for (let i = 0; i < 16; i++) {
      const length = lengths[group * 16 + i];
      if (length === 0) continue;
      mask |= 1 << i;
      nibbles.push(length);
    }
    if (mask === 0) continue;
    groups |= 1 << group;
    masks.push(mask & 0xff, mask >>> 8);
  }
  const table = [groups & 0xff, groups >>> 8, ...masks];
  for (let i = 0; i < nibbles.length; i += 2) table.push((nibbles[i] << 4) | (nibbles[i + 1] ?? 0));
  return table;
}

function readTable(reader: Reader): Uint8Array {
  const mask16 = (): number => reader.byte() | (reader.byte() << 8);
  const groups = mask16();
  const used: number[] = [];
  for (let group = 0; group < 16; group++) {
    if (!(groups & (1 << group))) continue;
    const mask = mask16();
    if (mask === 0) throw damaged('Empty group in the table');
    for (let i = 0; i < 16; i++) if (mask & (1 << i)) used.push(group * 16 + i);
  }
  if (used.length === 0) throw damaged('Empty table');

  const lengths = new Uint8Array(256);
  let space = 0; // Share of all possible codes in use, in units of 2^-MAX_LENGTH.
  for (let i = 0; i < used.length; i += 2) {
    const pair = reader.byte();
    lengths[used[i]] = pair >>> 4;
    if (i + 1 < used.length) lengths[used[i + 1]] = pair & 0x0f;
    else if (pair & 0x0f) throw damaged('Unexpected data after the table');
  }
  for (const byte of used) {
    if (lengths[byte] === 0) throw damaged('A used byte has no code');
    space += 2 ** (MAX_LENGTH - lengths[byte]);
  }
  // Kraft: a Huffman code fills the space exactly. A lone symbol uses half of it.
  const expected = used.length === 1 ? 2 ** (MAX_LENGTH - 1) : 2 ** MAX_LENGTH;
  if (space !== expected) throw damaged('The codes do not form a tree');
  return lengths;
}

/** Writes the code of every byte, most significant bit first. The last byte is filled with zeros. */
function writeBits(data: Uint8Array, lengths: Uint8Array, out: Uint8Array, at: number): void {
  const codes = canonicalCodes(lengths);
  let buffer = 0;
  let pending = 0; // Bits waiting in the buffer, always fewer than 8 between symbols.
  for (let i = 0; i < data.length; i++) {
    const byte = data[i];
    buffer = (buffer << lengths[byte]) | codes[byte];
    pending += lengths[byte];
    while (pending >= 8) {
      pending -= 8;
      out[at++] = buffer >>> pending;
    }
    buffer &= (1 << pending) - 1;
  }
  if (pending > 0) out[at] = buffer << (8 - pending);
}

function readBits(payload: Uint8Array, lengths: Uint8Array, size: number): Uint8Array<ArrayBuffer> {
  // Every symbol takes at least one bit: reject absurd sizes before reserving memory.
  if (size > payload.length * 8) throw damaged('The file is cut short');

  // For any 15 bits, the table gives the byte they start with and its length: byte << 4 | length.
  const codes = canonicalCodes(lengths);
  const table = new Uint16Array(2 ** MAX_LENGTH);
  const mask = table.length - 1;
  for (let byte = 0; byte < 256; byte++) {
    if (lengths[byte] === 0) continue;
    const shift = MAX_LENGTH - lengths[byte];
    table.fill((byte << 4) | lengths[byte], codes[byte] << shift, (codes[byte] + 1) << shift);
  }

  const out = new Uint8Array(size);
  let at = 0;
  let buffer = 0;
  let pending = 0;
  let padding = 0; // Zero bits added after the end so the last codes can be looked up.
  for (let i = 0; i < size; i++) {
    while (pending < MAX_LENGTH) {
      if (at < payload.length) buffer = (buffer << 8) | payload[at++];
      else {
        buffer <<= 8;
        padding += 8;
      }
      pending += 8;
    }
    const entry = table[(buffer >>> (pending - MAX_LENGTH)) & mask];
    if (entry === 0) throw damaged('Unknown code');
    out[i] = entry >>> 4;
    pending -= entry & 0x0f;
    buffer &= (1 << pending) - 1;
    if (pending < padding) throw damaged('The file is cut short');
  }
  // Only the zeros that fill the last byte may be left.
  const left = pending - padding + (payload.length - at) * 8;
  if (left >= 8 || buffer !== 0) throw damaged('Unexpected data at the end');
  return out;
}
