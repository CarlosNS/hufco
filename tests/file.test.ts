import { describe, expect, it } from 'vitest';
import { crc32 } from '../src/engine/crc32';
import { HufError, compress, decompress } from '../src/engine/file';
import { fibonacciBytes, randomBytes, seeded, utf8 } from './helpers';

/** Largest header without table: signature 4, version 1, method 1, size up to 8, checksum 4. */
const HEADER = 18;

const same = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((byte, i) => byte === b[i]);
const survives = (data: Uint8Array): boolean => same(decompress(compress(data)), data);

function errorOf(file: Uint8Array): string {
  try {
    decompress(file);
  } catch (error) {
    if (error instanceof HufError) return error.code;
    throw error;
  }
  return 'accepted';
}

const SAMPLE = utf8('la luna alumbra la mar, y la mar alumbra la luna. '.repeat(6));

describe('round trip', () => {
  const cases: Record<string, Uint8Array> = {
    'empty file': utf8(''),
    'one letter': utf8('a'),
    'one letter many times': utf8('a'.repeat(1000)),
    'the zero byte many times': new Uint8Array(1000),
    'the last byte many times': new Uint8Array(1000).fill(255),
    'two letters': utf8('ab'.repeat(500)),
    'accents, quotes, euro and emoji': utf8('Ábaco “comillas” 10 € 👩‍🚀 ñandú '.repeat(20)),
    'Windows and Unix line breaks, tabs': utf8('uno\r\ndos\n\ttres\r'.repeat(50)),
    'every possible byte': Uint8Array.from({ length: 256 * 4 }, (_, i) => i),
    'byte 3, which cut texts short in the 2016 version': utf8('hola\x03 mundo '.repeat(50)),
    'deeper tree than 15 bits': fibonacciBytes(26),
  };
  for (const [name, data] of Object.entries(cases)) it(name, () => expect(survives(data)).toBe(true));

  it('1500 random files', () => {
    const random = seeded(10);
    for (let round = 0; round < 1500; round++) {
      const data = randomBytes(random, 3000);
      if (!survives(data)) throw new Error(`Round ${round} was not recovered`);
    }
  });

  it('every size from 0 to 300, so the last byte ends in every way', () => {
    for (let size = 0; size <= 300; size++) expect(survives(SAMPLE.slice(0, size))).toBe(true);
  });

  it('does not change the input', () => {
    const copy = SAMPLE.slice();
    const file = compress(SAMPLE);
    const fileCopy = file.slice();
    decompress(file);
    expect(same(SAMPLE, copy) && same(file, fileCopy)).toBe(true);
  });

  it('works on a view in the middle of a larger buffer', () => {
    const file = compress(SAMPLE);
    const larger = new Uint8Array(file.length + 20).fill(0xff);
    larger.set(file, 7);
    expect(same(decompress(larger.subarray(7, 7 + file.length)), SAMPLE)).toBe(true);
  });
});

describe('size', () => {
  it('never grows beyond the header', () => {
    const random = seeded(11);
    for (let round = 0; round < 300; round++) {
      const data = randomBytes(random, 2000);
      expect(compress(data).length).toBeLessThanOrEqual(data.length + HEADER);
    }
    const noise = Uint8Array.from({ length: 50000 }, () => Math.floor(random() * 256));
    expect(compress(noise).length).toBeLessThanOrEqual(noise.length + HEADER);
  });

  it('shrinks ordinary text', () => {
    expect(compress(SAMPLE).length).toBeLessThan(SAMPLE.length * 0.6);
  });
});

describe('damaged files', () => {
  const huffman = compress(SAMPLE);
  const stored = compress(utf8('hola'));
  const deep = compress(fibonacciBytes(14));

  it('the samples cover both methods', () => {
    expect([huffman[5], stored[5], deep[5]]).toEqual([1, 0, 1]);
  });

  for (const [name, file] of Object.entries({ huffman, stored, deep })) {
    it(`notices any single changed bit (${name})`, () => {
      for (let bit = 0; bit < file.length * 8; bit++) {
        const broken = file.slice();
        broken[bit >> 3] ^= 1 << (bit & 7);
        if (errorOf(broken) === 'accepted') throw new Error(`Bit ${bit} went unnoticed`);
      }
    });

    it(`notices a file cut short at any point (${name})`, () => {
      for (let size = 0; size < file.length; size++) expect(errorOf(file.slice(0, size))).not.toBe('accepted');
    });

    it(`notices extra data at the end (${name})`, () => {
      for (const extra of [0, 1, 255]) expect(errorOf(Uint8Array.from([...file, extra]))).toBe('damaged');
    });
  }

  it('only ever throws HufError, whatever it is given', () => {
    const random = seeded(12);
    for (let round = 0; round < 20000; round++) {
      const broken = round % 2 ? huffman.slice() : stored.slice();
      const changes = 1 + Math.floor(random() * 6);
      for (let i = 0; i < changes; i++) broken[4 + Math.floor(random() * (broken.length - 4))] = Math.floor(random() * 256);
      errorOf(broken); // Throws again anything that is not a HufError.
    }
  });

  it('tells apart other files and newer versions', () => {
    expect(errorOf(utf8(''))).toBe('not-huf');
    expect(errorOf(utf8('un texto cualquiera'))).toBe('not-huf');
    const newer = huffman.slice();
    newer[4] = 2;
    expect(errorOf(newer)).toBe('newer-version');
  });

  it('rejects a huge declared size without reserving memory', () => {
    const size = [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x7f]; // 2^49 - 1
    const file = Uint8Array.from([...huffman.slice(0, 6), ...size, ...huffman.slice(8)]);
    expect(errorOf(file)).toBe('damaged');
  });
});

describe('format', () => {
  it('uses the standard CRC-32', () => {
    expect(crc32(utf8('123456789'))).toBe(0xcbf43926);
    expect(crc32(utf8(''))).toBe(0);
  });

  // If this fails, files people already have would stop opening: raise the version instead.
  it('version 1 does not change', () => {
    const hex = Array.from(compress(utf8('la luna alumbra la mar '.repeat(3))), (byte) => byte.toString(16).padStart(2, '0')).join('');
    expect(hex).toMatchInlineSnapshot(`"485546430101451ae2f560c40001000670240022434443892f232ee7a44d7c892f232ee7a44d7c892f232ee7a44d7c"`);
  });
});
