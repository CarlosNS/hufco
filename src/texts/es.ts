/** Every text of the site. Functions return HTML. The other languages follow this shape. */

import type { HufErrorCode, Lesson, LetterInfo, Node } from '../engine';
import { escapeHtml } from '../html';

const number = (value: number, decimals: number): string =>
  value.toLocaleString('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** A letter inside a tile, where a blank would not be seen. */
const tile = (letter: string): string => (letter === ' ' ? 'esp' : escapeHtml(letter));
/** A letter in the middle of a sentence. */
const named = (letter: string): string => (letter === ' ' ? 'el espacio' : `«${escapeHtml(letter)}»`);
const namedFirst = (letter: string): string => (letter === ' ' ? 'El espacio' : named(letter));
const times = (count: number): string => (count === 1 ? '1 vez' : `${count} veces`);
const group = (node: Node<string>): string =>
  node.kind === 'leaf' ? `${named(node.symbol)} (${node.weight})` : `un grupo de ${node.weight}`;

/** How the sentence would do as a real file, dictionary included. */
function asFile(original: number, file: number): string {
  const size = `Con él, tu frase ocuparía ${file} bytes como archivo`;
  if (file < original) return `${size}, menos que los ${original} del original.`;
  if (file > original) return `${size}, más que los ${original} del original. En un texto largo sí compensa.`;
  return `${size}, igual que el original. En un texto largo sí compensa.`;
}

/** Decimal units, like the ones shown by phones and most systems. */
function size(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  return bytes < 999_950 ? `${number(bytes / 1000, 1)} kB` : `${number(bytes / 1_000_000, 1)} MB`;
}

const failures: Record<HufErrorCode | 'unexpected', readonly [string, string]> = {
  'not-huf': ['Este archivo no es de Hufco', 'Se llama .huf, pero su contenido es otro. Si quieres comprimirlo, cámbiale el nombre.'],
  'newer-version': ['Este archivo es de una versión más nueva', 'Cierra esta página, vuelve a abrirla para tener el último Hufco y prueba otra vez.'],
  damaged: ['Este archivo está dañado', 'Ha cambiado desde que se creó y no se puede recuperar bien. Prueba con otra copia.'],
  unexpected: ['Algo ha fallado', 'No hemos podido terminar, quizá por falta de memoria. Tu archivo sigue como estaba.'],
};

export const es = {
  number,
  tile,
  defaultText: 'la luna alumbra la mar',
  /** Fixed texts of index.html. */
  page: {
    title: 'Hufco · cómo se encoge un texto',
    skip: 'Saltar al contenido',
    otherLanguage: 'English',
    sections: 'Secciones',
    home: 'Inicio',
    lesson: 'Lección',
    files: 'Archivos',
    heading: 'Cómo se encoge un texto',
    lead: 'Escribe una frase y mira, paso a paso, cómo el algoritmo de Huffman la guarda en menos bits sin perder una letra.',
    sentence: 'Tu frase',
    start: 'Comprimir',
    usesTitle: 'Lo usas cada día sin verlo',
    zip: 'Primero busca trozos repetidos y después aplica Huffman a lo que queda.',
    png: 'Por dentro usa el mismo método que el ZIP, sobre los píxeles.',
    jpeg: 'Descarta detalle que apenas se ve y guarda el resto con Huffman.',
    mp3: 'Hace lo mismo con el sonido: lo último es un código de Huffman.',
    storyTitle: 'De un TFG a esta web',
    story1: 'Hufco nació en 2016 como trabajo de fin de grado: un compresor de textos en castellano hecho en Java.',
    story2: 'Esta versión no quiere ganar a los compresores actuales. Quiere que se entienda la idea que todos llevan dentro.',
    original: 'Ver el proyecto original',
    steps: 'Pasos de la lección',
    filesHeading: 'Prueba con tus archivos',
    footer: 'Hufco · lo que escribes o abres no sale de tu navegador',
  },
  steps: ['Contar', 'Unir', 'Codificar', 'Escribir', 'Leer', 'Medir'],
  stepLabel: (step: number, name: string) => `Paso ${step}: ${name}`,
  help: 'Hasta 60 caracteres. No sale de tu navegador.',
  tooFew: 'Escribe al menos dos letras distintas.',
  back: 'Atrás',
  next: 'Siguiente',
  changeSentence: 'Cambiar frase',
  tryFiles: 'Probar archivos',
  treeLabel: (text: string) => `Árbol de Huffman de «${escapeHtml(text)}»`,

  count: {
    intro: `<h1>¿Qué letras se repiten más?</h1>
      <p>Contamos cada carácter de la frase, también los espacios.</p>
      <p>Cuanto más se repite una letra, más interesa que ocupe poco.</p>
      <p class="nota">Toca una letra para verla en la frase.</p>`,
    status: ({ letter, count }: LetterInfo, total: number) => `${namedFirst(letter)} sale ${times(count)} de ${total}.`,
    share: ({ count, share }: LetterInfo) => `${count} · ${number(share * 100, 1)} %`,
  },
  merge: {
    intro: `<h1>Une siempre los dos más pequeños</h1>
      <p>Cada unión crea un grupo nuevo, que vuelve a la fila con los demás. Se repite hasta que queda uno solo.</p>
      <p>Las letras raras se unen primero y quedan lejos de la cima. Las frecuentes, cerca.</p>`,
    status: (left: Node<string>, right: Node<string>) =>
      `Ahora tocan ${group(left)} y ${group(right)}. Juntos suman ${left.weight + right.weight}.`,
    done: 'Ya solo queda un grupo: el árbol está completo.',
    join: 'Unir',
    joinAll: 'Unir todo',
    again: 'Repetir',
    progress: (done: number, total: number) => `Unión ${done} de ${total}`,
    waiting: (node: Node<string>) => `${node.kind === 'leaf' ? tile(node.symbol) : 'grupo'} ${node.weight}`,
  },
  code: {
    intro: `<h1>Cada camino es un código</h1>
      <p>Baja desde la cima hasta la letra: cada rama izquierda es un 0 y cada derecha, un 1.</p>
      <p>Las letras solo están en las puntas, así que ningún código es el principio de otro. Por eso se llama código instantáneo: sabes dónde acaba cada letra sin separadores.</p>
      <p class="nota">Toca una letra para ver su camino.</p>`,
    status: ({ letter, code }: LetterInfo) => `${namedFirst(letter)} se escribe <span class="cod">${code}</span>.`,
    letter: 'Letra',
    count: 'Veces',
    code: 'Código',
    show: (letter: string) => `Ver el camino de ${letter === ' ' ? 'el espacio' : escapeHtml(letter)}`,
  },
  write: {
    intro: (lesson: Lesson, originalBytes: number, fileBytes: number) => `<h1>La misma frase, en menos bits</h1>
      <p>Lo normal es gastar 8 bits por letra${lesson.originalBits > lesson.letters.length * 8
        ? ', y más en las tildes, las eñes o los emojis' : ', sea cual sea'}. Con tu árbol, las frecuentes gastan menos.</p>
      <p>De ${lesson.originalBits} bits pasamos a ${lesson.bits.length}.</p>
      <p class="nota">Falta guardar el diccionario, para poder leerla después. ${asFile(originalBytes, fileBytes)}</p>`,
    before: (bits: number) => `Antes · ${bits} bits`,
    after: (bits: number) => `Con Huffman · ${bits} bits`,
  },
  read: {
    intro: `<h1>Ahora, al revés</h1>
      <p>Leemos los bits de uno en uno y bajamos por el árbol. Al llegar a una letra, la escribimos y volvemos a la cima.</p>`,
    start: 'Estamos en la cima. Lee el primer bit.',
    branch: (bit: string) => `Un ${bit}: rama ${bit === '0' ? 'izquierda' : 'derecha'}.`,
    found: (bit: string, letter: string) => `Un ${bit}: llegamos a ${named(letter)}.`,
    done: 'Hemos recuperado la frase completa, sin perder nada.',
    one: 'Leer un bit',
    all: 'Leer todo',
    pause: 'Parar',
    again: 'Repetir',
    empty: 'aquí aparecerá el texto',
    bits: 'Bits de la frase',
  },
  measure: {
    intro: ({ average, entropy }: Lesson) => {
      const gap = average - entropy;
      return `<h1>¿Se puede hacer mejor?</h1>
      <p>La entropía es el mínimo de bits por letra que se puede alcanzar mirando las letras de una en una.</p>
      <p>${gap < 0.005 ? 'Con tu frase, Huffman llega justo a ese límite.'
        : `Con tu frase, Huffman se queda a ${number(gap, 2)} bits de ese límite. Nunca llega a alejarse 1 bit.`}</p>
      <p>Para bajar más hay que mirar palabras y trozos repetidos. Es lo que hacen ZIP y los compresores modernos antes de dar el último paso.</p>`;
    },
    saved: (share: number) => `${number(share * 100, 0)} % menos`,
    savedNote: 'sin contar el diccionario',
    title: 'Bits por letra',
    original: 'Sin comprimir',
    originalNote: 'Media de tu frase en UTF-8, la forma habitual de guardar texto',
    huffman: 'Tu código de Huffman',
    huffmanNote: 'Media de tu frase',
    limit: 'Límite teórico',
    limitNote: 'Entropía de tu frase',
  },
  files: {
    size,
    failures,
    dropTitle: 'Suelta aquí un archivo',
    dropNote: 'Cualquiera, para comprimirlo, o uno .huf para recuperarlo.',
    choose: 'Elegir archivo',
    example: 'Usar un ejemplo',
    privacy: 'El archivo no sale de tu equipo. Hasta 200 MB.',
    working: 'Trabajando',
    cancel: 'Cancelar',
    another: 'Otro archivo',
    download: 'Descargar',
    identical: 'Comprobado: es idéntico al original.',
    checked: 'Comprobado: al recuperarlo sale idéntico.',
    dictionary: 'Incluye el diccionario.',
    fromTo: (before: number, after: number) => `De ${size(before)} a ${size(after)}.`,
    saved(before: number, after: number): string {
      const percent = before > after ? (1 - after / before) * 100 : 0;
      return `${number(percent, percent > 0 && percent < 10 ? 1 : 0)} % menos`;
    },
    sizes: 'Cuánto ocupa',
    original: 'Original',
    explain(before: number, after: number, gzip: number | null): string {
      if (after >= before) {
        return 'Este archivo no se deja encoger con Huffman. Pasa con los muy pequeños y con los que ya vienen comprimidos, como un ZIP o una foto.';
      }
      if (gzip === null) return 'Huffman aprovecha que unos bytes se repiten más que otros.';
      if (gzip < after) return 'gzip ocupa menos porque, además de usar Huffman, aprovecha los trozos que se repiten.';
      return 'Esta vez Hufco ocupa menos o lo mismo: hay pocos trozos repetidos que gzip pueda aprovechar.';
    },
    tooLargeTitle: 'Es demasiado grande',
    tooLarge: 'Hufco trabaja en la memoria del navegador y admite archivos de hasta 200 MB.',
    unreadableTitle: 'No se ha podido leer',
    unreadable: 'Puede que sea una carpeta o que el archivo ya no esté ahí.',
  },
};

export type Texts = typeof es;
