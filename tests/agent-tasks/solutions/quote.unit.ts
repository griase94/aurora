// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import { Quote } from "./index.js";

const words = createRawSnippet(() => ({
  render: () => "<span>Could I keep it until Friday?</span>",
}));
const html = (props: Record<string, unknown> = {}) =>
  render(Quote, { props: { children: words, ...props } }).body;

describe("Quote", () => {
  it("puts the words in a blockquote and the author outside of it", () => {
    const out = html({ author: "Ada Amsel" });
    const quoted = /<blockquote[^>]*>([\s\S]*)<\/blockquote>/.exec(out)?.[1];
    expect(quoted).toContain("Could I keep it until Friday?");
    expect(quoted).not.toContain("Ada Amsel");
    expect(out).toMatch(/<figcaption[^>]*>\s*Ada Amsel\s*<\/figcaption>/);
  });

  it("leaves no empty line for an author it does not have", () => {
    expect(html()).not.toContain("figcaption");
    expect(html({ author: "" })).not.toContain("figcaption");
  });

  it("is md by default, and sm is smaller", () => {
    expect(html()).toBe(html({ size: "md" }));
    expect(html()).toContain("text-lead");
    expect(html({ size: "sm" })).toContain("text-body");
  });

  it("merges class and spreads rest on the root", () => {
    const root = /<figure[^>]*>/.exec(
      html({ class: "mt-4", "data-testid": "q" }),
    )?.[0];
    expect(root).toMatch(/class="[^"]*border-s-2[^"]* mt-4/);
    expect(root).toContain('data-testid="q"');
  });
});
