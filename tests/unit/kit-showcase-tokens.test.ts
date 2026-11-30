/**
 * Every showcase-only chrome token (--sc-*) is written in BOTH theme blocks
 * of showcase.css, so Night never falls back to a Day value.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(
  resolve(__dirname, "..", "..", "apps/docs/src/lib/kit/showcase/showcase.css"),
  "utf8",
);

function block(selectorStart: string): Set<string> {
  const i = css.indexOf(selectorStart);
  if (i < 0) return new Set();
  const open = css.indexOf("{", i);
  const close = css.indexOf("}", open);
  return new Set(
    [...css.slice(open, close).matchAll(/(--sc-[a-z0-9-]+)\s*:/g)].map(
      (m) => m[1]!,
    ),
  );
}

describe("--sc-* chrome tokens", () => {
  const day = block(":root,");
  const night = block(".dark,");
  it("both theme blocks exist and define tokens", () => {
    expect(day.size).toBeGreaterThan(0);
    expect(night.size).toBeGreaterThan(0);
  });
  it("every --sc-* token is defined in both themes", () => {
    // A registered @property (an animated value such as --sc-edge) is not a
    // theme token: it has one initial value and no Day or Night of its own.
    const registered = new Set(
      [...css.matchAll(/@property\s+(--sc-[a-z0-9-]+)/g)].map((m) => m[1]!),
    );
    const used = new Set(
      [...css.matchAll(/var\((--sc-[a-z0-9-]+)\)/g)]
        .map((m) => m[1]!)
        .filter((t) => !registered.has(t)),
    );
    const all = new Set([...day, ...night, ...used]);
    const missing = [...all].filter((t) => !day.has(t) || !night.has(t));
    expect(missing).toEqual([]);
  });
});
