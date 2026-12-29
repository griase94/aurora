// @vitest-environment node
/**
 * The import without scripts: the check button cannot know there whether a
 * file is chosen, so it must not say that it waits for one, and no row may
 * depend on a press that nothing answers.
 */
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Import from "../../packages/svelte/templates/import/Import.svelte";
import { states } from "../../packages/svelte/templates/import/fixtures";

const page = (state: string) =>
  render(Import, { props: states({ go: () => {} })[state]! }).body.replace(
    /<!--.*?-->/g,
    "",
  );

describe("import: without scripts", () => {
  it("offers the check, and leaves the missing file to the browser", () => {
    const body = page("choose");
    const check = /<button[^>]*type="submit"[^>]*>/.exec(body)?.[0];
    expect(check).toBeDefined();
    expect(check).not.toContain("aria-disabled");
    expect(body).not.toContain("Choose a file first.");
    const input = /<input[^>]*type="file"[^>]*>/.exec(body)?.[0];
    expect(input).toMatch(/\srequired/);
  });

  it("holds every row it was given", () => {
    const props = states({ go: () => {} }).default!;
    const body = page("default");
    for (const { email } of props.check!.added.rows)
      expect(body).toContain(email);
    expect(body).toContain("noscript:block");
  });
});
