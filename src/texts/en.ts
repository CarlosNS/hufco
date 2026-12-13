import type { HufErrorCode, Lesson, LetterInfo, Node } from '../engine';
import { escapeHtml } from '../html';
import type { Texts } from './es';

const number = (value: number, decimals: number): string =>
  value.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false });

const tile = (letter: string): string => (letter === ' ' ? 'sp' : escapeHtml(letter));
const named = (letter: string): string => (letter === ' ' ? 'the space' : `“${escapeHtml(letter)}”`);
const namedFirst = (letter: string): string => (letter === ' ' ? 'The space' : named(letter));
const group = (node: Node<string>): string =>
  node.kind === 'leaf' ? `${named(node.symbol)} (${node.weight})` : `a group of ${node.weight}`;

function asFile(original: number, file: number): string {
  const size = `With it, your sentence would take ${file} bytes as a file`;
  if (file < original) return `${size}, less than the ${original} of the original.`;
  if (file > original) return `${size}, more than the ${original} of the original. With a long text it does pay off.`;
  return `${size}, the same as the original. With a long text it does pay off.`;
}

function size(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  return bytes < 999_950 ? `${number(bytes / 1000, 1)} kB` : `${number(bytes / 1_000_000, 1)} MB`;
}

const failures: Record<HufErrorCode | 'unexpected', readonly [string, string]> = {
  'not-huf': ['This is not a Hufco file', 'It is called .huf, but its content is something else. To compress it, change its name.'],
  'newer-version': ['This file comes from a newer version', 'Close this page, open it again to get the latest Hufco and have another go.'],
  damaged: ['This file is damaged', 'It has changed since it was made and cannot be recovered properly. Try another copy.'],
  unexpected: ['Something went wrong', 'We could not finish, perhaps for lack of memory. Your file is just as it was.'],
};

export const en: Texts = {
  number,
  tile,
  defaultText: 'she sells sea shells',
  page: {
    title: 'Hufco · how a text shrinks',
    skip: 'Skip to content',
    otherLanguage: 'Español',
    sections: 'Sections',
    home: 'Home',
    lesson: 'Lesson',
    files: 'Files',
    heading: 'How a text shrinks',
    lead: 'Write a sentence and see, step by step, how the Huffman algorithm stores it in fewer bits without losing a letter.',
    sentence: 'Your sentence',
    start: 'Compress',
    usesTitle: 'You use it every day without seeing it',
    zip: 'First it looks for repeated pieces, then it applies Huffman to what is left.',
    png: 'Inside, it uses the same method as ZIP, on the pixels.',
    jpeg: 'It drops detail you can hardly see and stores the rest with Huffman.',
    mp3: 'It does the same with sound: the last stage is a Huffman code.',
    storyTitle: 'From a degree project to this site',
    story1: 'Hufco was born in 2016 as a final degree project: a compressor for Spanish texts written in Java.',
    story2: 'This version does not try to beat modern compressors. It tries to explain the idea they carry inside.',
    original: 'See the original project',
    steps: 'Steps of the lesson',
    filesHeading: 'Try it with your files',
    footer: 'Hufco · what you write or open never leaves your browser',
  },
  steps: ['Count', 'Join', 'Encode', 'Write', 'Read', 'Measure'],
  stepLabel: (step: number, name: string) => `Step ${step}: ${name}`,
  help: 'Up to 60 characters. It never leaves your browser.',
  tooFew: 'Write at least two different letters.',
  back: 'Back',
  next: 'Next',
  changeSentence: 'Change sentence',
  tryFiles: 'Try files',
  treeLabel: (text: string) => `Huffman tree of “${escapeHtml(text)}”`,

  count: {
    intro: `<h1>Which letters repeat the most?</h1>
      <p>We count every character of the sentence, spaces too.</p>
      <p>The more a letter repeats, the more it pays to make it short.</p>
      <p class="nota">Tap a letter to see it in the sentence.</p>`,
    status: ({ letter, count }: LetterInfo, total: number) => `${namedFirst(letter)} appears ${count === 1 ? 'once' : `${count} times`} out of ${total}.`,
    share: ({ count, share }: LetterInfo) => `${count} · ${number(share * 100, 1)}%`,
  },
  merge: {
    intro: `<h1>Always join the two smallest</h1>
      <p>Each join makes a new group, which goes back to the queue with the others. Repeat until only one is left.</p>
      <p>Rare letters are joined first and end up far from the top. Common ones stay close.</p>`,
    status: (left: Node<string>, right: Node<string>) =>
      `Next: ${group(left)} and ${group(right)}. Together they make ${left.weight + right.weight}.`,
    done: 'Only one group is left: the tree is complete.',
    join: 'Join',
    joinAll: 'Join all',
    again: 'Repeat',
    progress: (done: number, total: number) => `Join ${done} of ${total}`,
    waiting: (node: Node<string>) => `${node.kind === 'leaf' ? tile(node.symbol) : 'group'} ${node.weight}`,
  },
  code: {
    intro: `<h1>Each path is a code</h1>
      <p>Go down from the top to the letter: every left branch is a 0 and every right one, a 1.</p>
      <p>Letters are only at the tips, so no code is the beginning of another. That is why it is called an instantaneous code: you know where each letter ends without separators.</p>
      <p class="nota">Tap a letter to see its path.</p>`,
    status: ({ letter, code }: LetterInfo) => `${namedFirst(letter)} is written <span class="cod">${code}</span>.`,
    letter: 'Letter',
    count: 'Times',
    code: 'Code',
    show: (letter: string) => `See the path of ${letter === ' ' ? 'the space' : escapeHtml(letter)}`,
  },
  write: {
    intro: (lesson: Lesson, originalBytes: number, fileBytes: number) => `<h1>The same sentence, in fewer bits</h1>
      <p>The usual way spends 8 bits per letter${lesson.originalBits > lesson.letters.length * 8
        ? ', and more on accented letters or emoji' : ', whichever it is'}. With your tree, common letters take less.</p>
      <p>From ${lesson.originalBits} bits we go down to ${lesson.bits.length}.</p>
      <p class="nota">The dictionary must be stored too, to read the sentence later. ${asFile(originalBytes, fileBytes)}</p>`,
    before: (bits: number) => `Before · ${bits} bits`,
    after: (bits: number) => `With Huffman · ${bits} bits`,
  },
  read: {
    intro: `<h1>Now, the other way round</h1>
      <p>We read the bits one by one and go down the tree. On reaching a letter, we write it and go back to the top.</p>`,
    start: 'We are at the top. Read the first bit.',
    branch: (bit: string) => `A ${bit}: ${bit === '0' ? 'left' : 'right'} branch.`,
    found: (bit: string, letter: string) => `A ${bit}: we reach ${named(letter)}.`,
    done: 'We have the whole sentence back, with nothing lost.',
    one: 'Read one bit',
    all: 'Read all',
    pause: 'Stop',
    again: 'Repeat',
    empty: 'the text will appear here',
    bits: 'Bits of the sentence',
  },
  measure: {
    intro: ({ average, entropy }: Lesson) => {
      const gap = average - entropy;
      return `<h1>Can it be done better?</h1>
      <p>Entropy is the lowest number of bits per letter you can reach by looking at letters one at a time.</p>
      <p>${gap < 0.005 ? 'With your sentence, Huffman lands right on that limit.'
        : `With your sentence, Huffman stays ${number(gap, 2)} bits away from that limit. It is never a whole bit away.`}</p>
      <p>To go lower you have to look at words and repeated pieces. That is what ZIP and modern compressors do before the last step.</p>`;
    },
    saved: (share: number) => `${number(share * 100, 0)}% less`,
    savedNote: 'not counting the dictionary',
    title: 'Bits per letter',
    original: 'Uncompressed',
    originalNote: 'Average of your sentence in UTF-8, the usual way to store text',
    huffman: 'Your Huffman code',
    huffmanNote: 'Average of your sentence',
    limit: 'Theoretical limit',
    limitNote: 'Entropy of your sentence',
  },
  files: {
    size,
    failures,
    dropTitle: 'Drop a file here',
    dropNote: 'Any file, to compress it, or a .huf one to recover it.',
    choose: 'Choose file',
    example: 'Use an example',
    privacy: 'The file never leaves your device. Up to 200 MB.',
    working: 'Working',
    cancel: 'Cancel',
    another: 'Another file',
    download: 'Download',
    identical: 'Checked: it is identical to the original.',
    checked: 'Checked: it comes back identical.',
    dictionary: 'Dictionary included.',
    fromTo: (before: number, after: number) => `From ${size(before)} to ${size(after)}.`,
    saved(before: number, after: number): string {
      const percent = before > after ? (1 - after / before) * 100 : 0;
      return `${number(percent, percent > 0 && percent < 10 ? 1 : 0)}% less`;
    },
    sizes: 'How much it takes',
    original: 'Original',
    explain(before: number, after: number, gzip: number | null): string {
      if (after >= before) return 'Huffman cannot shrink this file. It happens with very small ones and with those already compressed, like a ZIP or a photo.';
      if (gzip === null) return 'Huffman takes advantage of some bytes being more common than others.';
      if (gzip < after) return 'gzip takes less because, besides using Huffman, it takes advantage of repeated pieces.';
      return 'This time Hufco takes less or the same: there are few repeated pieces for gzip to use.';
    },
    tooLargeTitle: 'It is too large',
    tooLarge: 'Hufco works in the memory of the browser and takes files of up to 200 MB.',
    unreadableTitle: 'It could not be read',
    unreadable: 'It may be a folder, or the file may no longer be there.',
  },
};
