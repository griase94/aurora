/**
 * What of the geometry lint's findings blocks, and which excuses are used up.
 * Apart from the spec, so tests/unit/kit-geometry-verdict.test.ts holds it.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { GeometryFinding, GeometryRule } from "./geometry-lint";

/** One finding, with where it was seen. */
export type Seen = GeometryFinding & {
  story: string;
  width: number;
  theme: "Light" | "Dark";
};

/** One excused part. `story` may end in `--*` for every story of a page. */
export type Excuse = {
  story: string;
  rule: GeometryRule;
  /** Part of the finding's target; it names the part, never everything. */
  target: string;
  /** `allow`: right as it is. `known`: a fault, waiting for `owner`. */
  kind: "allow" | "known";
  reason: string;
  owner?: string;
  /** Only at these widths; omitted: at all. */
  widths?: number[];
};

export type Fault = {
  story: string;
  rule: GeometryRule;
  target: string;
  detail: string;
  /** Every width and theme it was seen at. */
  where: string;
};

/** The page a story id belongs to; it names the page's file in the list. */
export const pageOf = (story: string) => story.split("--")[0]!;

/**
 * The list: a folder with one file per page of the Handbook, so that two open
 * pull requests meet in it only when they change the same page. An entry in a
 * file of another page is an error: nobody would look for it there.
 */
export function readExcuses(dir: string): Excuse[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .flatMap((file) => {
      const list = JSON.parse(
        readFileSync(join(dir, file), "utf8"),
      ) as Excuse[];
      for (const e of list)
        if (`${pageOf(e.story)}.json` !== file)
          throw new Error(`${file} holds an entry of ${e.story}`);
      return list;
    });
}

const ofStory = (excuse: Excuse, story: string) =>
  excuse.story.endsWith("--*")
    ? story.startsWith(excuse.story.slice(0, -1))
    : story === excuse.story;

export function judgeGeometry(opts: {
  seen: readonly Seen[];
  excuses: readonly Excuse[];
  /** The stories that were measured to the end; staleness is judged on them. */
  stories: readonly string[];
  /** The widths this run measured. */
  widths: readonly number[];
}): { faults: Fault[]; stale: string[] } {
  const used = new Set<Excuse>();
  const open = new Map<string, Fault & { at: Map<number, Set<string>> }>();
  for (const s of opts.seen) {
    const excuse = opts.excuses.find(
      (e) =>
        e.rule === s.rule &&
        ofStory(e, s.story) &&
        s.target.includes(e.target) &&
        (!e.widths || e.widths.includes(s.width)),
    );
    if (excuse) {
      used.add(excuse);
      continue;
    }
    const key = `${s.story}|${s.rule}|${s.target}`;
    const fault = open.get(key) ?? {
      story: s.story,
      rule: s.rule,
      target: s.target,
      detail: s.detail,
      where: "",
      at: new Map<number, Set<string>>(),
    };
    fault.at.set(s.width, (fault.at.get(s.width) ?? new Set()).add(s.theme));
    open.set(key, fault);
  }
  const faults = [...open.values()].map(({ at, ...fault }) => ({
    ...fault,
    where: [...at]
      .map(([w, themes]) =>
        themes.size === 2 ? `${w}` : `${w} ${[...themes][0]}`,
      )
      .join(", "),
  }));
  // An excuse is stale when a story it names was measured at a width it
  // covers and the finding never came. An entry seen only at a phone's
  // width names `widths`, so the desktop half does not call it stale.
  const stale = opts.excuses
    .filter(
      (e) =>
        !used.has(e) &&
        opts.stories.some((id) => ofStory(e, id)) &&
        (e.widths ?? opts.widths).some((w) => opts.widths.includes(w)),
    )
    .map(
      (e) =>
        `${e.story}: "${e.target}" no longer breaks ${e.rule}; remove it from apps/docs/tests/kit/geometry-lint.known/${pageOf(e.story)}.json`,
    );
  return { faults, stale };
}
