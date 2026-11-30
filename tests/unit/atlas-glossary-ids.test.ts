// @vitest-environment node
/**
 * Every component id the Atlas names by hand leads somewhere: the glossary's
 * `leadsTo` (⌘K's Enter on a term), the job words, the Home wall's curated
 * tiles and the stub groups. After the Atlas stopped showing the app's
 * specimens, "Beleg" in ⌘K led to "Nothing on show here" and the Home wall
 * lost three of its eight tiles without a word; an id that is no index entry
 * and no register row fails here instead.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildRegister } from "../../apps/docs/src/lib/kit/showcase/plugins/kit-inventory";
import { buildIndex } from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index";
import {
  GLOSSARY,
  JOB_WORDS,
} from "../../apps/docs/src/lib/kit/showcase/glossary";
import { STUB_GROUP } from "../../apps/docs/src/lib/kit/showcase/groups";
import { CHAPTERS } from "../../apps/docs/src/lib/kit/showcase/pages";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "../..");
ensureKitGen(REPO);
const entries = buildIndex(REPO).entries;
const live = new Set(entries.map((e) => e.id));
const known = new Set([...live, ...buildRegister(REPO).map((r) => r.slug)]);

const HOME = readFileSync(
  join(REPO, "apps/docs/src/lib/kit/showcase/pages/Home.svelte"),
  "utf8",
);
/** The Home wall's ids, read from its CURATED list. */
const CURATED = [
  ...(/const CURATED = \[([\s\S]*?)\];/.exec(HOME)?.[1] ?? "").matchAll(
    /"([a-z0-9-]+)"/g,
  ),
].map((m) => m[1]!);

describe("the Atlas's hand-written ids", () => {
  it("every glossary term leads to a component or a page", () => {
    for (const g of GLOSSARY) {
      expect(
        g.leadsTo.filter((id) => !known.has(id)),
        g.term,
      ).toEqual([]);
      // ⌘K's Enter goes to the first: a live page, not a stub.
      if (g.leadsTo[0])
        expect(live.has(g.leadsTo[0]), `${g.term}: ${g.leadsTo[0]}`).toBe(true);
      if (g.page) {
        const slug = /^#\/f\/(.+)$/.exec(g.page)?.[1];
        expect(
          CHAPTERS.some((c) => c.slug === slug),
          `${g.term}: ${g.page}`,
        ).toBe(true);
      }
    }
  });

  it("every job word names components the index knows", () => {
    for (const [word, ids] of Object.entries(JOB_WORDS)) {
      expect(ids.length, word).toBeGreaterThan(0);
      expect(
        ids.filter((id) => !known.has(id)),
        word,
      ).toEqual([]);
    }
  });

  it("the Home wall shows eight live tiles", () => {
    expect(CURATED.filter((id) => !live.has(id))).toEqual([]);
    // Eight: neither three nor two columns leaves a lone tile stretched
    // across the last row (Home.svelte).
    expect(CURATED).toHaveLength(8);
  });

  it("every stub group names a register row", () => {
    expect(Object.keys(STUB_GROUP).filter((id) => !known.has(id))).toEqual([]);
  });
});
