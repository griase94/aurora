// @vitest-environment node
/**
 * Every kit spec opens a story through apps/docs/tests/kit/_helpers/story-url.ts, so the
 * a11y addon's own axe scan stays off under test. A spec that writes
 * `viewMode=story` by hand brings the scan back on every load it makes: a
 * second full-document axe run per story on the CI runner's two cores.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  A11Y_MANUAL,
  storyUrl,
} from "../../apps/docs/tests/kit/_helpers/story-url";

const KIT = resolve("apps/docs/tests/kit");

/**
 * Storybook's URL parser for `args` and `globals`, reduced to what these URLs
 * use: `;` between entries, `:` between key and value, dots for nesting, and
 * `!true` / `!false` for booleans (storybook/internal parseArgsParam).
 */
function parseGlobals(url: string): Record<string, unknown> {
  const raw = new URL(url, "http://kit.test").searchParams.get("globals") ?? "";
  const out: Record<string, unknown> = {};
  for (const entry of raw.split(";").filter(Boolean)) {
    const at = entry.indexOf(":");
    const path = entry.slice(0, at).split(".");
    const text = entry.slice(at + 1);
    const value = text === "!true" ? true : text === "!false" ? false : text;
    let node = out;
    for (const key of path.slice(0, -1)) {
      node[key] = (node[key] as Record<string, unknown> | undefined) ?? {};
      node = node[key] as Record<string, unknown>;
    }
    node[path[path.length - 1]!] = value;
  }
  return out;
}

describe("kit specs open stories with the a11y addon's scan off", () => {
  it("storyUrl sets the manual global as a boolean, with or without a theme", () => {
    expect(parseGlobals(storyUrl("components-actions-button--states"))).toEqual(
      { a11y: { manual: true } },
    );
    expect(
      parseGlobals(storyUrl("components-actions-button--states", "Dark")),
    ).toEqual({ theme: "Dark", a11y: { manual: true } });
    expect(A11Y_MANUAL).toBe("a11y.manual:!true");
  });

  it("storyUrl keeps an umlaut id intact and opens story mode", () => {
    const url = new URL(
      storyUrl("patterns-bestätigung--states"),
      "http://kit.test",
    );
    expect(url.pathname).toBe("/iframe.html");
    expect(url.searchParams.get("id")).toBe("patterns-bestätigung--states");
    expect(url.searchParams.get("viewMode")).toBe("story");
  });

  it("no spec under apps/docs/tests/kit builds a story-mode URL by hand", () => {
    const offenders: string[] = [];
    for (const file of readdirSync(KIT).filter((f) => f.endsWith(".spec.ts"))) {
      readFileSync(join(KIT, file), "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/viewMode=story/.test(line)) {
            offenders.push(
              `apps/docs/tests/kit/${file}:${i + 1}: ${line.trim()}`,
            );
          }
        });
    }
    expect(
      offenders,
      `open stories with storyUrl() from apps/docs/tests/kit/_helpers/story-url.ts:\n${offenders.join("\n")}`,
    ).toEqual([]);
  });
});
