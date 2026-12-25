import { describe, expect, it } from "vitest";
import { globSync, readFileSync } from "node:fs";

/**
 * A menu longer than six items becomes a sheet on a phone. The
 * primitive stays anchored; the rule is kept at the composition, and this
 * guard keeps it true: a static menu has at most six items, and a menu that
 * renders its items from a list is either desktop-only or has a phone sheet.
 */
const MAX_STATIC = 6;

// Dynamic menus and where their phone sheet lives (or why they never show on one).
const DYNAMIC_OK: Record<string, string> = {
  "packages/svelte/src/lib/components/ui/list-toolbar/SortButton.svelte": "BottomSheet below md, same file",
  "packages/svelte/src/lib/components/ui/list-toolbar/ToolbarOverflow.svelte": "BottomSheet below md, same file",
};

const files = globSync(["packages/svelte/src/**/*.svelte"]).filter((f) => !/\.(stories|test)\.svelte$/.test(f));

function menus(src: string): string[] {
  return src.match(/<DropdownMenu\.Content[\s\S]*?<\/DropdownMenu\.Content>/g) ?? [];
}

describe("DropdownMenu length (more than six items is a sheet on a phone)", () => {
  it("no static menu has more than six items", () => {
    const over = files.flatMap((f) =>
      menus(readFileSync(f, "utf8"))
        .map((m) => m.match(/<DropdownMenu\.(Item|RadioItem|CheckboxItem)\b/g)?.length ?? 0)
        .filter((n) => n > MAX_STATIC)
        .map((n) => `${f}: ${n} items`),
    );
    expect(over, "give this menu a BottomSheet below md, like SortButton").toEqual([]);
  });

  it("every menu built from a list is desktop-only or has its phone sheet", () => {
    const dynamic = files.filter((f) => menus(readFileSync(f, "utf8")).some((m) => m.includes("{#each")));
    expect(dynamic.filter((f) => !(f in DYNAMIC_OK))).toEqual([]);
    for (const f of Object.keys(DYNAMIC_OK)) {
      const src = readFileSync(f, "utf8");
      expect(/BottomSheet|Sheet\.|max-md:hidden/.test(src), `${f}: ${DYNAMIC_OK[f]}`).toBe(true);
    }
  });
});
