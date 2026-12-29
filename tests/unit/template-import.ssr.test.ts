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
    // Up to its words: a class may hold a ">" of its own.
    const check = body.slice(0, body.indexOf("Check the file"));
    expect(check.slice(check.lastIndexOf("<button"))).toContain(
      'type="submit"',
    );
    expect(check.slice(check.lastIndexOf("<button"))).not.toContain(
      "aria-disabled",
    );
    expect(body).not.toContain("Choose a file first.");
    const input = body.slice(body.indexOf("<input"), body.indexOf("</form>"));
    expect(input).toContain('type="file"');
    expect(input).toMatch(/\srequired[\s=>]/);
  });

  it("holds every row it was given", () => {
    const props = states({ go: () => {} }).default!;
    const body = page("default");
    for (const { email } of props.check!.added.rows)
      expect(body).toContain(email);
    expect(body).toContain("noscript:block");
  });
});
