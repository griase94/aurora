// ⌘K: one index over components (by title, id, purpose, keywords, glossary
// aliases and job words), register stubs, pages, glossary terms, and tokens
// by name OR value, read from the live stylesheet.
import { GLOSSARY, JOB_WORDS } from "./glossary";
import { INDEX } from "./meta";
import { CHAPTERS, PATTERNS } from "./pages";
import { TEMPLATES } from "./templates/registry";
import { t, L, type StringKey } from "./i18n/strings";
import {
  liveTokenNames,
  tokenValue,
  tokenColor,
  hex,
  toRgba,
} from "./instruments/measure";
import type { Theme } from "./route.svelte";
import { PUBLIC } from "./public";

export type HitKind = "component" | "part" | "stub" | "page" | "term" | "token";
export interface Hit {
  kind: HitKind;
  id: string;
  title: string;
  sub: string;
  href?: string;
  /** Token hits: the swatch colour and the text Enter copies. */
  swatch?: string;
  /** A command rather than a place: "keys" opens the Keyboard list. */
  action?: "keys";
  copy?: string;
  score: number;
}

export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss")
    .replace(/ae/g, "a")
    .replace(/oe/g, "o")
    .replace(/ue/g, "u")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9#]+/g, "");
}

function scoreText(q: string, fields: [string, number][]): number {
  let best = 0;
  for (const [f, w] of fields) {
    const n = norm(f);
    if (!n) continue;
    if (n === q) best = Math.max(best, w * 3);
    else if (n.startsWith(q)) best = Math.max(best, w * 2);
    else if (n.includes(q)) best = Math.max(best, w);
  }
  return best;
}

let tokenCache: {
  theme: Theme;
  rows: { name: string; value: string; hex: string | null }[];
} | null = null;

function tokens(theme: Theme) {
  if (tokenCache && tokenCache.theme === theme) return tokenCache.rows;
  // The chrome's own tokens and library internals (sonner's toast plumbing,
  // Tailwind's --tw-* state) are not Aurora's vocabulary.
  const rows = liveTokenNames()
    .filter((n) => !/^--(sc|toast|sonner|tw|bits)-/.test(n))
    .map((name) => {
      const value = tokenValue(name, theme);
      const looksColour =
        /^(#|rgb|hsl|oklch|oklab|color\(|color-mix|lab\(|lch\()/i.test(value);
      const c = looksColour ? tokenColor(name, theme) : null;
      return { name, value, hex: c && c.a > 0 ? hex(c) : null };
    });
  tokenCache = { theme, rows };
  return rows;
}

export function search(raw: string, theme: Theme): Hit[] {
  const q = norm(raw);
  if (!q) return [];
  const hits: Hit[] = [];

  // Components, their parts, and stubs. A live entry always ranks above a
  // part or a stub that matches as well: a search lands on a page with a demo.
  for (const i of INDEX) {
    const m = i.meta;
    // The public build lists only what is on show: no stub ever leads to a
    // "not on show yet" page.
    if (PUBLIC && !m && !i.partOf) continue;
    const aliases = GLOSSARY.filter((g) => g.leadsTo.includes(i.id)).flatMap(
      (g) => [g.term, ...g.aliases],
    );
    const jobs = Object.entries(JOB_WORDS)
      .filter(([, ids]) => ids.includes(i.id))
      .map(([w]) => w);
    const s = scoreText(q, [
      [i.title, 10],
      [i.id, 8],
      ...((m?.keywords ?? []).map((k) => [k, 5]) as [string, number][]),
      ...(aliases.map((a) => [a, 4]) as [string, number][]),
      ...(jobs.map((w) => [w, 4]) as [string, number][]),
      [m ? m.summary.en : "", 2],
    ]);
    if (s <= 0) continue;
    const parent = i.partOf ? INDEX.find((x) => x.id === i.partOf) : undefined;
    hits.push({
      kind: m ? "component" : i.partOf ? "part" : "stub",
      id: i.id,
      title: i.title,
      sub: m
        ? L(m.line)
        : parent
          ? t("search.partOf", { whole: parent.title })
          : t("search.kind.stub"),
      href: `#/c/${i.id}`,
      // A live entry outranks a part or a stub that matches as well or even
      // better (an exact stub title against a live keyword), while a strong
      // page or glossary match still beats a weak component one.
      score: m ? s + 1 : i.partOf ? s * 0.6 : s * 0.4,
    });
  }

  // Pages.
  const pages: { id: string; title: StringKey; href: string }[] = [
    { id: "home", title: "nav.overview", href: "#/" },
    { id: "all", title: "nav.all", href: "#/all" },
    { id: "status", title: "nav.status", href: "#/status" },
    ...CHAPTERS.filter((c) => c.live).map((c) => ({
      id: c.slug,
      title: c.title,
      href: `#/f/${c.slug}`,
    })),
    ...PATTERNS.map((p) => ({ id: p.id, title: p.title, href: `#/p/${p.id}` })),
    { id: "templates", title: "nav.templates", href: "#/t" },
  ];
  // A command: the Keyboard list, the one way back to the shortcut switch
  // once the single-key shortcuts are off.
  {
    const s = scoreText(q, [
      [t("keys.title"), 7],
      [t("keys.single"), 6],
      ["shortcuts", 5],
      ["keyboard", 5],
      ["tastatur", 5],
    ]);
    if (s > 0)
      hits.push({
        kind: "page",
        id: "keys",
        title: t("keys.title"),
        sub: t("keys.single"),
        action: "keys",
        score: s,
      });
  }
  for (const p of pages) {
    const s = scoreText(q, [
      [t(p.title), 7],
      [p.id, 6],
    ]);
    if (s > 0)
      hits.push({
        kind: "page",
        id: p.id,
        title: t(p.title),
        sub: t("search.kind.page"),
        href: p.href,
        score: s,
      });
  }

  // Screen templates.
  for (const m of TEMPLATES) {
    const s = scoreText(q, [
      [m.title, 7],
      [m.id, 6],
      [m.keywords.join(" "), 3],
      [m.purpose, 2],
    ]);
    if (s > 0)
      hits.push({
        kind: "page",
        id: `template-${m.id}`,
        title: m.title,
        sub: t("search.kind.template"),
        href: `#/t/${m.id}`,
        score: s,
      });
  }

  // Glossary terms.
  for (const g of GLOSSARY) {
    const s = scoreText(q, [
      [g.term, 9],
      ...(g.aliases.map((a) => [a, 6]) as [string, number][]),
      [g.code, 4],
    ]);
    if (s > 0) {
      const first = g.leadsTo[0];
      hits.push({
        kind: "term",
        id: "term-" + g.term,
        title: g.term,
        sub: L(g.gloss),
        href: first ? `#/c/${first}` : (g.page ?? "#/all"),
        score: s,
      });
    }
  }

  // Tokens by name or value.
  const qc =
    /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw.trim()) ||
    /^(rgb|oklch|hsl)\(/i.test(raw.trim())
      ? toRgba(raw.trim())
      : null;
  const qhex = qc ? hex(qc) : null;
  const qName = raw.trim().replace(/^-*/, "");
  // A query that reads as a token (`--…`, `#…`, a colour) wants tokens first;
  // any other query wants components, so tokens rank below them and only the
  // best three show ("but" listed five toast internals above Dialog).
  const wantsTokens = /^(--|#)/.test(raw.trim()) || !!qc;
  const tokenHits: Hit[] = [];
  for (const r of tokens(theme)) {
    let s = 0;
    if (qhex && r.hex === qhex) s = 30 - Math.min(10, r.name.length / 4);
    else if (!qhex && qName.length >= 2 && norm(r.name).includes(norm(qName)))
      s = norm(r.name) === norm(qName) ? 9 : 3;
    if (s > 0)
      tokenHits.push({
        kind: "token",
        id: r.name,
        title: r.name,
        sub: r.value.length > 60 ? r.value.slice(0, 57) + "…" : r.value,
        swatch: r.hex ?? undefined,
        copy: `var(${r.name})`,
        score: wantsTokens ? s : Math.min(s, 1) * 0.5,
      });
  }
  tokenHits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  hits.push(...(wantsTokens ? tokenHits : tokenHits.slice(0, 3)));

  return hits
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, 40);
}
