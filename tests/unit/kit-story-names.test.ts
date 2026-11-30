// @vitest-environment node
/**
 * Sidebar story names are short English noun phrases: at most three
 * words, ASCII, no decision codes or PR numbers. A specimen its docs page
 * already shows carries `!dev` and leaves the sidebar instead of naming a
 * behaviour in a sentence. Ids never move with a name: `exportName` holds
 * them.
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const REPO = resolve(__dirname, "..", "..");

/** Every <Story> opening tag of the Handbook's story files that stays in the sidebar. */
function sidebarStories(): { file: string; name: string }[] {
  const files = execSync(
    "git ls-files 'packages/svelte/src/lib/**/*.stories.svelte' 'apps/docs/src/lib/kit/**/*.stories.svelte'",
    { cwd: REPO, encoding: "utf8" },
  )
    .trim()
    .split("\n")
    .filter((f) => f && !f.includes("/kit/workshop/"));
  const out: { file: string; name: string }[] = [];
  for (const file of files) {
    const text = readFileSync(resolve(REPO, file), "utf8");
    const metaHidden = /defineMeta\(\s*\{[\s\S]*?tags:\s*\[[^\]]*"!dev"/.test(
      text.slice(0, text.indexOf("</script>")),
    );
    if (metaHidden) continue;
    for (const m of text.matchAll(/<Story\b((?:[^>"]|"[^"]*")*)>/g)) {
      const attrs = m[1]!;
      if (/"!dev"/.test(attrs)) continue;
      const name = /\bname=(["'])((?:(?!\1).)*)\1/.exec(attrs)?.[2];
      if (name) out.push({ file, name });
    }
  }
  return out;
}

describe("sidebar story names", () => {
  const stories = sidebarStories();

  it("finds the sidebar's stories", () => {
    expect(stories.length).toBeGreaterThan(100);
  });

  it("are at most three words, ASCII, with no decision code", () => {
    const bad = stories
      .filter(
        ({ name }) =>
          name.split(/\s+/).length > 3 ||
          /[^\x20-\x7e]/.test(name) ||
          /\b(?:SI|W\d|D\d|B\d)\b|#\d{3}|\bSI-/.test(name),
      )
      .map(({ file, name }) => `${file}: "${name}"`);
    expect(bad).toEqual([]);
  });

  it("the Playground comes first after Docs on every page (preview.ts storySort)", () => {
    const text = readFileSync(
      resolve(REPO, "apps/docs/.storybook/preview.ts"),
      "utf8",
    );
    // The comparator is evaluated by Storybook as plain JS, so it can be here.
    const start = text.indexOf("storySort: ") + "storySort: ".length;
    let depth = 0;
    let end = start;
    for (let i = text.indexOf("{", start); i < text.length; i++) {
      if (text[i] === "{") depth++;
      if (text[i] === "}" && --depth === 0) {
        end = i + 1;
        break;
      }
    }
    const sort = new Function(`return ${text.slice(start, end)}`)() as (
      a: unknown,
      b: unknown,
    ) => number;
    const title = "Components/Fields/MoneyField";
    const entries = [
      { title, name: "Plain", type: "story" },
      { title, name: "Edge charge", type: "story" },
      { title, name: "Playground", type: "story" },
      { title, name: "Docs", type: "docs" },
      { title, name: "Anatomy", type: "story" },
    ];
    // A shuffled copy sorts to the same order: docs, playground, then file order.
    const order = [...entries].reverse().sort(sort as never);
    expect(order.slice(0, 2).map((e) => e.name)).toEqual([
      "Docs",
      "Playground",
    ]);
  });
});
