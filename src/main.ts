import { makeLesson } from './engine';
import { startFilesScreen } from './files/screen';
import { STEPS, type LessonState } from './lesson/steps';
import { language, setLanguage, t, translatePage, type Language } from './texts';

const TEXT_KEY = 'hufco-frase';
const LANGUAGE_KEY = 'hufco-idioma';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element #${id}`);
  return found as T;
}

const home = element('vista-inicio');
const lessonView = element('vista-leccion');
const filesPage = element('vista-archivos');
const input = element<HTMLInputElement>('texto');
const help = element('ayuda');
const stage = element('escena');
const status = element('aviso');
const back = element<HTMLAnchorElement>('atras');
const next = element<HTMLAnchorElement>('sigue');

const enoughLetters = (text: string): boolean => new Set(splitText(text)).size >= 2;
const splitText = (text: string): readonly string[] => (text ? makeLesson(text).letters : []);
const newState = (text: string): LessonState =>
  ({ text, lesson: makeLesson(text), selected: 0, merges: 0, read: 0, playing: false });

setLanguage(preferredLanguage());
let state = newState(savedText());
let step = 0; // The lesson goes from 1 to 6; 0 is any other page.
let timer: number | undefined;

/** The language chosen before or, the first time, the one of the browser. */
function preferredLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch { /* Storage may be blocked. */ }
  return /^(es|ca|gl|eu)\b/i.test(navigator.language) ? 'es' : 'en';
}

/** The sentence lasts until the tab is closed, so reloading does not lose it. */
function savedText(): string {
  try {
    const text = sessionStorage.getItem(TEXT_KEY) ?? '';
    if (enoughLetters(text)) return text;
  } catch { /* Storage may be blocked: start with the example. */ }
  return t.defaultText;
}

function stopPlaying(): void {
  window.clearInterval(timer);
  state.playing = false;
}

/** Shows the page named in the address: #inicio, #leccion-1 to #leccion-6 or #archivos. */
function route(moveFocus = true): void {
  stopPlaying();
  const match = /^#leccion-([1-6])$/.exec(location.hash);
  step = match ? Number(match[1]) : 0;
  const page = step > 0 ? lessonView : location.hash === '#archivos' ? filesPage : home;
  const pages = [home, lessonView, filesPage]; // In the order of the menu.
  for (const each of pages) each.hidden = each !== page;
  document.body.classList.toggle('portada', page === home);
  document.querySelectorAll<HTMLAnchorElement>('header nav a').forEach((link, i) => {
    if (pages[i] === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (step > 0) {
    state.read = 0;
    element('pasos').innerHTML = t.steps.map((name, i) =>
      `<li><a href="#leccion-${i + 1}" data-n="${i + 1}" class="${i + 1 < step ? 'visto' : ''}" aria-label="${t.stepLabel(i + 1, name)}"${i + 1 === step ? ' aria-current="step"' : ''}>${name}</a></li>`).join('');
    element('explica').innerHTML = STEPS[step - 1].intro(state);
    back.textContent = step === 1 ? t.changeSentence : t.back;
    back.href = step === 1 ? '#inicio' : `#leccion-${step - 1}`;
    next.textContent = step === STEPS.length ? t.tryFiles : t.next;
    next.href = step === STEPS.length ? '#archivos' : `#leccion-${step + 1}`;
    stage.innerHTML = '';
    update();
  }
  document.title = step > 0 ? `${t.steps[step - 1]} · Hufco` : page === filesPage ? `${t.page.files} · Hufco` : t.page.title;
  const heading = page.querySelector('h1')!;
  heading.tabIndex = -1;
  if (!moveFocus) return;
  window.scrollTo(0, 0);
  // Screen readers say the title of the new page, as if it had been loaded.
  heading.focus({ preventScroll: true });
}

/** Redraws what changes while playing, keeping the focus and the sideways scroll. */
function update(): void {
  const focused = stage.contains(document.activeElement) ? document.activeElement!.id : '';
  const scrolled = document.getElementById('lienzo')?.scrollLeft ?? 0;
  // While playing, only the end is announced: one message per bit would be noise.
  status.setAttribute('aria-live', state.playing ? 'off' : 'polite');
  status.innerHTML = STEPS[step - 1].status(state);
  stage.innerHTML = STEPS[step - 1].stage(state);

  const canvas = document.getElementById('lienzo');
  if (canvas) {
    canvas.scrollLeft = scrolled;
    const look = Number(canvas.dataset.look ?? NaN) * canvas.scrollWidth;
    const margin = Math.min(60, canvas.clientWidth / 4);
    if (look < canvas.scrollLeft + margin || look > canvas.scrollLeft + canvas.clientWidth - margin) {
      canvas.scrollLeft = look - canvas.clientWidth / 2;
    }
  }
  if (focused) {
    const target = document.getElementById(focused);
    const usable = target instanceof HTMLButtonElement && target.disabled ? target.nextElementSibling : target;
    (usable as HTMLElement | null)?.focus({ preventScroll: true });
  }
}

function play(): void {
  const total = state.lesson.bits.length;
  if (state.playing) {
    stopPlaying();
  } else {
    if (state.read >= total) state.read = 0;
    state.playing = true;
    // Long sentences go faster, so that reading them does not become tedious.
    timer = window.setInterval(() => {
      state.read++;
      if (state.read >= total) stopPlaying();
      update();
    }, Math.max(60, Math.min(320, 15000 / total)));
  }
  update();
}

const actions: Record<string, () => void> = {
  join() {
    state.merges++;
    update();
  },
  'join-all'() {
    const total = state.lesson.tree.steps.length;
    state.merges = state.merges < total ? total : 0;
    update();
  },
  read() {
    stopPlaying();
    state.read++;
    update();
  },
  play,
};

stage.addEventListener('click', (event) => {
  const button = (event.target as Element).closest('button');
  if (!button) return;
  if (button.dataset.select !== undefined) {
    state.selected = Number(button.dataset.select);
    update();
  } else if (button.dataset.do) {
    actions[button.dataset.do]();
  }
});

document.addEventListener('keydown', (event) => {
  if (step === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  // Arrows scroll the tree while it has the focus.
  if (event.target instanceof Element && event.target.closest('.lienzo')) return;
  if (event.key === 'ArrowRight' && step < STEPS.length) next.click();
  if (event.key === 'ArrowLeft') back.click();
});

element('empezar').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = input.value.trim();
  const valid = enoughLetters(text);
  help.textContent = valid ? t.help : t.tooFew;
  help.classList.toggle('error', !valid);
  if (!valid) return input.focus();
  stopPlaying();
  state = newState(text);
  try {
    sessionStorage.setItem(TEXT_KEY, text);
  } catch { /* It only means the sentence is lost on reload. */ }
  location.hash = '#leccion-1';
});

const redrawFiles = startFilesScreen(element('archivo'), () => !filesPage.hidden);

/** Writes everything in the current language. */
function showLanguage(): void {
  translatePage();
  const other = element('idioma');
  other.lang = language === 'es' ? 'en' : 'es';
  help.textContent = t.help;
  help.classList.remove('error');
  input.value = state.text;
  redrawFiles();
  route(false);
}

element('idioma').addEventListener('click', () => {
  const untouched = state.text === t.defaultText;
  setLanguage(language === 'es' ? 'en' : 'es');
  if (untouched) state = newState(t.defaultText);
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch { /* It will be asked to the browser again next time. */ }
  showLanguage();
});

// A button instead of a link: the address names the page, so it must not change.
element('saltar').addEventListener('click', () => {
  document.querySelector<HTMLElement>('main:not([hidden]) h1')?.focus();
});

window.addEventListener('hashchange', () => route());
showLanguage();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* Only the offline use is lost. */ });
}
