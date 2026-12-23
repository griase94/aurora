// The static summary's data, collected from the SAME registry and meta the
// page uses (loaded through Vite SSR at build time). The agent index itself
// is kit:gen's (kit.json, llms.txt, c/<slug>.md at the Handbuch root).
import { ENTRIES } from "./registry-eager";
import { METAS } from "./registry";
import { INDEX, INVENTORY, STUBS, statusFor, handbookUrl } from "./meta";
import { usageFor } from "./maintainer";
import { GROUPS } from "./groups";
import { GLOSSARY } from "./glossary";
import { KNOWN_GAPS } from "./findings";
import {
  importLine,
  snippetFor,
  defaultArgs,
  componentDefaults,
} from "./contract";
import { CHAPTERS, PATTERNS } from "./pages";
import { TEMPLATES } from "./templates/registry";

/**
 * The index (read from each entry's AST at build time) and the entries
 * themselves must agree: the page's sidebar, search and wall read the index,
 * its component pages read the entry. A disagreement fails the build.
 */
export function checkIndex(): void {
  const bad: string[] = [];
  ENTRIES.forEach((e, i) => {
    const m = METAS[i]!;
    const pairs: [string, unknown, unknown][] = [
      ["id", e.id, m.id],
      ["title", e.title, m.title],
      ["group", e.group, m.group],
      ["source", e.source, m.source],
      ["importFrom", e.importFrom, m.importFrom],
      ["importName", e.importName, m.importName],
      // Without kit:gen's facts (optional) an entry may have no summary: "".
      ["summary.en", e.summary?.en ?? "", m.summary.en],
      ["signature", !!e.signature, !!m.signature],
      ["tileShape", e.tileShape ?? null, m.tileShape ?? null],
      ["parts", JSON.stringify(e.parts ?? []), JSON.stringify(m.parts)],
    ];
    for (const [k, a, b] of pairs)
      if (a !== b)
        bad.push(
          `${m.file}: entry.${k} is ${JSON.stringify(a)} at runtime but ${JSON.stringify(b)} in the index (write it as a literal)`,
        );
  });
  if (bad.length)
    throw new Error("showcase index out of step:\n" + bad.join("\n"));
}

export function collect() {
  checkIndex();
  const components = ENTRIES.map((e, i) => {
    const s = statusFor(e.source, true);
    const cd = componentDefaults(e);
    const meta = METAS[i]!;
    return {
      id: e.id,
      title: e.title,
      group: e.group,
      status: s.mark,
      statusReason: s.reason,
      callers: s.callers,
      guards: s.guards,
      summary: meta.summary,
      line: meta.line,
      parts: e.parts ?? [],
      import: importLine(e),
      importFrom: e.importFrom,
      source: e.source,
      handbook: handbookUrl(e.source, e.handbook) || null,
      keywords: e.keywords ?? [],
      controls: Object.fromEntries(
        Object.entries(e.controls ?? {}).map(([k, c]) => [
          k,
          {
            type: c.type,
            ...(c.type === "select" ? { options: c.options } : {}),
            default: cd[k] ?? null,
            fromTv: c.type === "select" ? !!c.fromTv : false,
          },
        ]),
      ),
      a11y: e.a11y
        ? {
            role: e.a11y.role ?? "",
            keys: (e.a11y.keys ?? []).map((k) => ({
              keys: k.keys,
              effect: k.effect.en,
            })),
            focus: e.a11y.focus?.en ?? "",
            hitArea: e.a11y.hit?.en ?? null,
            provedBy: e.a11y.provedBy ?? [],
          }
        : null,
      knownGaps: [
        ...(e.a11y?.gaps ?? []).map((g) => ({
          date: g.date,
          what: g.what.en,
          ticket: g.ticket ?? null,
        })),
      ],
      rules: (e.rules ?? []).map((r) => ({
        do: r.goodWhy.en,
        dont: r.badWhy.en,
      })),
      tokens: e.tokens ?? [],
      related: e.related ?? [],
      usage: snippetFor(e, defaultArgs(e)),
      page: `#/c/${e.id}`,
      frame: e.stage?.mode === "frame",
    };
  });
  const notOnShow = STUBS.map((i) => {
    const s = statusFor(i.file, false);
    return {
      id: i.id,
      title: i.title,
      group: i.group,
      source: i.file,
      statusReason: s.reason,
      callers: usageFor(i.file).length,
      handbook: i.row?.handbook ? handbookUrl(i.file) || null : null,
      page: `#/c/${i.id}`,
    };
  });
  const partsOf = INDEX.filter((i) => i.partOf).map((i) => ({
    id: i.id,
    title: i.title,
    source: i.file,
    shownIn: i.partOf,
    page: `#/c/${i.partOf}`,
  }));
  return {
    $schema: "atlas/kit.json v0 (prototype)",
    name: "Aurora",
    showcase: "Atlas",
    description:
      "Aurora is a design system for SvelteKit apps (Svelte 5 runes, Tailwind v4, bits-ui). Its reference app is a German club-finance app, so components render German app copy; the chrome and this manifest are English.",
    build: INVENTORY.build,
    themes: {
      ids: ["day", "night"],
      apply: 'data-theme="aurora" on <html>, plus class "dark" for night',
    },
    money:
      "Integer cents everywhere; display with formatMoney from $lib/components/ui/money/money.svelte (de-DE, U+2212 minus).",
    groups: GROUPS.map((g) => ({ id: g.id, title: g.title.en, job: g.job.en })),
    components,
    parts: partsOf,
    notOnShow,
    // Only chapters on show: a planned one has no page to link (WS-5).
    foundations: CHAPTERS.filter((c) => c.live).map((c) => ({
      id: c.slug,
      n: c.n,
      live: c.live,
      page: `#/f/${c.slug}`,
    })),
    patterns: PATTERNS.map((p) => ({ id: p.id, page: `#/p/${p.id}` })),
    templates: TEMPLATES.map((m) => ({ id: m.id, page: `#/t/${m.id}` })),
    glossary: GLOSSARY.map((g) => ({
      term: g.term,
      gloss: g.gloss.en,
      code: g.code,
    })),
    knownGaps: KNOWN_GAPS.map((f) => ({
      id: f.id,
      what: f.what.en,
      where: f.where,
      component: f.component,
    })),
  };
}
