// @vitest-environment node
/**
 * The props table is read from each component's source (apps/docs/scripts/kit-index.ts
 * sourceFacts). These cases pin how it reads wrapper types, `| undefined`,
 * notes written on the destructuring, and where a note's first sentence ends.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  firstSentence,
  propsDataset,
  sourceFacts,
  withoutUndefined,
} from "../../apps/docs/scripts/kit-index";

import { fileTempRoot } from "../_helpers/temp-root.js";

// Every temp directory of this file lives here and goes when it ends.
const TMP = fileTempRoot("kit-index-props-test");

const dir = mkdtempSync(join(TMP, "kit-index-props-"));
function facts(script: string) {
  const f = join(dir, `C${Math.random().toString(36).slice(2)}.svelte`);
  writeFileSync(f, `<script lang="ts">\n${script}\n</script>\n`);
  return Object.fromEntries(sourceFacts(f).props.map((p) => [p.name, p]));
}

describe("withoutUndefined", () => {
  it("drops only a top-level undefined", () => {
    expect(withoutUndefined("string | undefined")).toBe("string");
    expect(
      withoutUndefined("((s: string | undefined) => void) | undefined"),
    ).toBe("((s: string | undefined) => void)");
    expect(withoutUndefined("Snippet<[string | undefined]>")).toBe(
      "Snippet<[string | undefined]>",
    );
  });
});

describe("firstSentence", () => {
  it("ends at a capital letter's full stop, not at a list label", () => {
    expect(firstSentence("Uses variant A. Then more.")).toBe("Uses variant A.");
    expect(firstSentence("Pick a. or b. first. More.")).toBe(
      "Pick a. or b. first.",
    );
    expect(firstSentence("Use e.g. this one. More.")).toBe(
      "Use e.g. this one.",
    );
  });
});

describe("sourceFacts", () => {
  it("reads Omit, Pick and Partial by their meaning", () => {
    const p = facts(`
      type Base = { a: string; b: number; c: boolean };
      let { a }: Omit<Base, "b"> = $props();`);
    expect(Object.keys(p).sort()).toEqual(["a", "c"]);
    const q = facts(`
      type Base = { a: string; b: number };
      let { a }: Pick<Base, "a"> = $props();`);
    expect(Object.keys(q)).toEqual(["a"]);
    const r = facts(`
      type Base = { a: string };
      let { a }: Partial<Base> = $props();`);
    expect(r["a"]!.required).toBe(false);
  });

  it("reads Required by its meaning, and a Pick or Omit through a local key alias", () => {
    const r = facts(`
      type Base = { a?: string; b: number };
      let { a }: Required<Base> = $props();`);
    expect(r["a"]!.required).toBe(true);
    const p = facts(`
      type Base = { a: string; b: number };
      type Keys = "a";
      let { a }: Pick<Base, Keys> = $props();`);
    expect(Object.keys(p)).toEqual(["a"]);
    const o = facts(`
      type Base = { a: string; b: number };
      type Keys = "b";
      let { a }: Omit<Base, Keys> = $props();`);
    expect(Object.keys(o)).toEqual(["a"]);
    // A key list the reader cannot see (imported) keeps every prop rather
    // than dropping them all.
    const u = facts(`
      import type { Keys } from "./elsewhere";
      type Base = { a: string; b: number };
      let { a }: Pick<Base, Keys> = $props();`);
    expect(Object.keys(u).sort()).toEqual(["a", "b"]);
  });

  it("keeps a callback's own undefined", () => {
    const p = facts(`
      let { onGap }: { onGap?: (s: string | undefined) => void } = $props();`);
    expect(p["onGap"]!.type).toBe("(s: string | undefined) => void");
  });

  it("takes a note from the destructuring, and from a comment with a link", () => {
    const p = facts(`
      const X = 1;
      let {
        /** Paints its own stage. */
        standalone = false,
        tone,
      }: {
        standalone?: boolean;
        /** Overrides {@link X} here. */
        tone?: string;
      } = $props();`);
    expect(p["standalone"]!.description).toBe("Paints its own stage.");
    expect(p["tone"]!.description).toBe("Overrides `X` here.");
  });
});

describe("propsDataset (the API chapter's data)", () => {
  const prop = (name: string, studio = false) => ({
    name,
    type: "boolean",
    required: false,
    ...(studio ? { studio: true } : {}),
  });
  const family = {
    name: "Dialog",
    source:
      "packages/svelte/src/lib/components/ui/dialog/dialog-content.svelte",
    props: [prop("size"), prop("tone", true)],
    parts: [
      {
        name: "Dialog.Root",
        export: "Dialog",
        source: "r",
        props: [],
        propsType: "X.RootProps",
      },
      {
        name: "Dialog.Content",
        export: "DialogContent",
        source: "c",
        props: [prop("size"), prop("tone", true)],
      },
    ],
  } as never as Parameters<typeof propsDataset>[0][number];
  const shown = {
    ...family,
    props: [prop("size")],
    parts: [
      (family.parts as unknown[])[0],
      {
        name: "Dialog.Content",
        export: "DialogContent",
        source: "c",
        props: [prop("size")],
      },
    ],
  } as never as Parameters<typeof propsDataset>[0][number];

  it("keeps every declared name and lists the parts without the knobs", () => {
    const out = propsDataset([family], [shown], true)[family.source!]!;
    // The page documents the Root, which declares nothing here: the category
    // rule decides, not Content's props (`source` names Content's file).
    expect(out.declared).toEqual([]);
    expect(out.hidden).toEqual(["tone"]);
    expect(out.parts!.map((p) => p.name)).toEqual([
      "Dialog.Root",
      "Dialog.Content",
    ]);
    expect(out.parts![1]!.props.map((p) => p.name)).toEqual(["size"]);
    expect(out.parts![0]!.propsType).toBe("X.RootProps");
  });

  it("a family whose Root declares props names those, not the file source points at", () => {
    const withRoot = {
      ...family,
      parts: [
        {
          name: "Dialog.Root",
          export: "Dialog",
          source: "r",
          props: [prop("open"), prop("onOpenChange")],
        },
        (family.parts as unknown[])[1],
      ],
    } as never as Parameters<typeof propsDataset>[0][number];
    const out = propsDataset([withRoot], [withRoot], false)[family.source!]!;
    expect(out.declared).toEqual(["open", "onOpenChange", "children"]);
  });

  it("hides nothing in the internal build", () => {
    const out = propsDataset([family], [family], false)[family.source!]!;
    expect(out.hidden).toBeUndefined();
    expect(out.parts![1]!.props.map((p) => p.name)).toEqual(["size", "tone"]);
  });
});
