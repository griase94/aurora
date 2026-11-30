/**
 * Shell geometry lives in tokens.
 *
 * Three numbers describe the app chrome: the mobile tab bar's height and the
 * sidebar's two widths. Before the list-shell consolidation every surface that had to clear
 * that chrome re-typed them — the same tab bar as `56px` twice and as
 * `3.5rem` once, the sidebar as `w-[64px]`/`w-[240px]` in Sidebar.svelte but
 * as `4rem`/`15rem` in the one route string that carried all three.
 *
 * The literals were right on the day they were typed and had no way of
 * staying right. Now `--tabbar-h`, `--sidebar-w` and `--sidebar-w-collapsed`
 * are declared once in app.css and CONSUMED by MobileTabBar and Sidebar, so
 * a bar that sits above the tab bar cannot drift away from it.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sourceDirs } from "./helpers/source-dirs";
import { hasApp } from "./helpers/scan-roots";

const SRC = join(process.cwd(), "src");

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(svelte|ts)$/.test(entry)) out.push(full);
  }
  return out;
}

/** The literal spellings these tokens replaced. */
const FORBIDDEN: Array<[RegExp, string]> = [
  [/calc\(56px\s*\+/, "tab-bar height as 56px — use var(--tabbar-h)"],
  [/calc\(3\.5rem\s*\+/, "tab-bar height as 3.5rem — use var(--tabbar-h)"],
  [/(?<![\w-])w-\[240px\]/, "sidebar width — use w-(--sidebar-w)"],
  [
    /(?<![\w-])w-\[64px\]/,
    "collapsed sidebar width — use w-(--sidebar-w-collapsed)",
  ],
  [/calc\(15rem\s*\+/, "sidebar width as 15rem — use var(--sidebar-w)"],
  [
    /calc\(4rem\s*\+/,
    "collapsed sidebar as 4rem — use var(--sidebar-w-collapsed)",
  ],
  [/min-h-\[56px\]/, "tab-bar item height — use min-h-(--tabbar-h)"],
];

describe("Shell-Geometrie", () => {
  it("declares the shell dimensions exactly once, in the tokens' Tailwind theme", () => {
    // The kit's StickyActionBar and toaster read them too, so they sit with
    // Aurora's tokens; app.css must not declare them a second time.
    const css = [
      ...(hasApp() ? [join(SRC, "app.css")] : []),
      join(process.cwd(), "packages/tokens/src/lib/tailwind.css"),
    ]
      .map((f) => readFileSync(f, "utf-8"))
      .join("\n");
    for (const token of [
      "--tabbar-h",
      // How far the FAB pokes above the tab bar. StickyActionBar has to clear
      // it and MobileTabBar sets it — the same two-files-one-number shape the
      // other tokens are here for.
      "--fab-overhang",
      "--sidebar-w",
      "--sidebar-w-collapsed",
    ]) {
      const declarations = css.match(new RegExp(`${token}:`, "g")) ?? [];
      expect(
        declarations.length,
        `${token} declared ${declarations.length}×`,
      ).toBe(1);
    }
  });

  it("no component re-types a shell dimension as a literal", () => {
    const offenders: string[] = [];
    for (const file of sourceDirs(process.cwd()).flatMap((d) => walk(d))) {
      const src = readFileSync(file, "utf-8");
      for (const [pattern, why] of FORBIDDEN) {
        if (pattern.test(src)) {
          offenders.push(`${file.slice(process.cwd().length + 1)}: ${why}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
