/**
 * German golden test: the reference configuration (the German messages,
 * de-DE, EUR, Europe/Berlin) renders the same words as before the English
 * core existed.
 *
 * Every showcase entry of the kit is rendered with all its snippets, and the
 * visible text plus the accessible strings (aria-label, title, placeholder,
 * alt, ...) are compared with a file per entry in `__golden__/`. Those files
 * were written on the commit BEFORE the message packs replaced the German
 * literals in core (see the file history), so a diff here is a change in
 * what a German consumer sees.
 *
 * Updating a file is a deliberate act: `vitest -u` and say why in the commit.
 * A new specimen needs its file too. Vitest would write a missing one without
 * a word here and fail in CI, so the test asks for it by name.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  afterEach,
  beforeAll,
  beforeEach,
  afterAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { defaultArgs } from "$atlas/contract";
import GoldenHost from "./GoldenHost.test.svelte";

const modules = import.meta.glob("../components/ui/**/*.showcase.svelte", {
  eager: true,
}) as Record<
  string,
  { entry: Parameters<typeof defaultArgs>[0] & { id: string } }
>;

const ATTRS = [
  "aria-label",
  "aria-description",
  "aria-roledescription",
  "aria-valuetext",
  "aria-placeholder",
  "title",
  "placeholder",
  "alt",
];

/** Visible text of each block element on its own line, then the accessible strings. */
function goldenText(root: Element): string {
  const text = (root.textContent ?? "").replace(/\s+/g, " ").trim();
  const attrs: string[] = [];
  for (const el of root.querySelectorAll("*")) {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v && v.trim()) attrs.push(`${a}=${v.replace(/\s+/g, " ").trim()}`);
    }
  }
  return `${text}\n--\n${attrs.join("\n")}\n`;
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-15T10:00:00Z") });
  // happy-dom has no FontFaceSet; the toast specimen waits for the fonts.
  const fonts = Object.assign([], {
    ready: Promise.resolve(),
    check: () => true,
  });
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: fonts,
  });
});
afterAll(() => vi.useRealTimers());
afterEach(() => cleanup());
// A portal or a late effect of one entry must not leak into the next.
beforeEach(() => {
  document.body.innerHTML = "";
});

describe("German golden: the reference configuration renders unchanged words", () => {
  const entries = Object.entries(modules)
    .map(([path, m]) => ({ path, entry: m.entry }))
    .filter((e) => e.entry?.id)
    .sort((a, b) => a.entry.id.localeCompare(b.entry.id));

  it("finds the showcases", () => {
    expect(entries.length).toBeGreaterThan(40);
  });

  for (const { entry } of entries) {
    it(entry.id, async () => {
      let out: string;
      let failure: unknown;
      try {
        render(GoldenHost, {
          props: { entry: entry as never, args: defaultArgs(entry) },
        });
        await tick();
        out = goldenText(document.body);
      } catch (error) {
        failure = error;
        out = `RENDER ERROR: ${(error as Error).message.split("\n")[0]}\n`;
      }
      const file = resolve(import.meta.dirname, `__golden__/${entry.id}.txt`);
      if (!existsSync(file)) {
        // a specimen that does not render has no words to keep
        if (failure) throw failure;
        if (expect.getState().snapshotState.snapshotUpdateState !== "all")
          throw new Error(
            `No golden text for the specimen "${entry.id}". Write it, read it and commit it: pnpm test:fast packages/svelte/src/lib/locales/golden-de.test.ts -u -t "words ${entry.id}$"`,
          );
      }
      await expect(out).toMatchFileSnapshot(file);
    });
  }
});
