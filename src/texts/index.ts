/** The texts of the current language, always up to date as `t`. */

import { en } from './en';
import { es, type Texts } from './es';

export type Language = 'es' | 'en';
export { es };
export const LANGUAGES: Readonly<Record<Language, Texts>> = { es, en };

export let language: Language = 'es';
export let t: Texts = es;

export function setLanguage(next: Language): void {
  language = next;
  t = LANGUAGES[next];
}

/** Fixed texts of index.html: each element names its own in data-t or data-t-label. */
export function translatePage(): void {
  const text = (key: string): string => t.page[key as keyof Texts['page']];
  document.documentElement.lang = language;
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((each) => { each.textContent = text(each.dataset.t!); });
  document.querySelectorAll<HTMLElement>('[data-t-label]').forEach((each) => each.setAttribute('aria-label', text(each.dataset.tLabel!)));
}
