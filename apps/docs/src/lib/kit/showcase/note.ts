// A prop note from a component's JSDoc, made fit for English chrome:
// `{@link X}` becomes code (a link when X is an entry), and German domain
// words and quoted German copy are marked lang="de", with the glossary's
// gloss where it has one. Nothing of the source text is dropped.
import { GLOSSARY } from "./glossary";
import { INDEX } from "./meta";
import { L } from "./i18n/strings";
import { isGerman } from "./lang";

export type NotePart =
  | { k: "text"; s: string }
  | { k: "code"; s: string; href?: string }
  | { k: "de"; s: string; gloss?: string };

/** German words the kit's JSDoc uses inside English sentences. */
const DE_WORDS = new Set([
  ...GLOSSARY.map((g) => g.term),
  "Auslagen",
  "Belege",
  "Begründung",
  "Verzicht",
  "Mitglied",
  "Saldo",
  "Korrektur",
  "archiviert",
  "Umsatz",
  "wirtschaftlicher",
  "Geschäftsbetrieb",
  "Sonstige",
  "Eintritt",
  "Geburt",
  "Buchung",
  "Buchungen",
]);

const glossOf = (w: string): string | undefined => {
  const g = GLOSSARY.find((x) => x.term.toLowerCase() === w.toLowerCase());
  return g ? L(g.gloss) : undefined;
};

const hrefOf = (name: string): string | undefined => {
  const it = INDEX.find((i) => i.title === name);
  return it ? `#/c/${it.id}` : undefined;
};

function words(s: string, out: NotePart[]) {
  const re = /[A-Za-zÄÖÜäöüß]+/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (!DE_WORDS.has(m[0])) continue;
    if (m.index > last) out.push({ k: "text", s: s.slice(last, m.index) });
    out.push({ k: "de", s: m[0], gloss: glossOf(m[0]) });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ k: "text", s: s.slice(last) });
}

const looksGerman = (s: string) =>
  /[äöüßÄÖÜ]/.test(s) ||
  isGerman(s) ||
  s.split(/\s+/).some((w) => DE_WORDS.has(w.replace(/[^A-Za-zÄÖÜäöüß]/g, "")));

export function noteParts(src: string): NotePart[] {
  const out: NotePart[] = [];
  // {@link X} / {@link X label}, `code`, German quotes „…“, straight "…",
  // and '…' after a space or bracket. A code span is set as code: raw
  // backticks in a reference table read as noise (70 notes showed them).
  const re =
    /\{@link\s+([^\s}]+)(?:\s+([^}]+))?\}|`([^`]+)`|(„[^“"]*[“"])|("[^"\n]+")|((?<=[\s(])'[^'\n]+')/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) words(src.slice(last, m.index), out);
    if (m[1]) out.push({ k: "code", s: m[2] ?? m[1], href: hrefOf(m[1]) });
    else if (m[3]) out.push({ k: "code", s: m[3], href: hrefOf(m[3]) });
    else {
      const q = m[0];
      if (looksGerman(q.slice(1, -1))) out.push({ k: "de", s: q });
      else out.push({ k: "text", s: q });
    }
    last = m.index + m[0].length;
  }
  if (last < src.length) words(src.slice(last), out);
  return out;
}
