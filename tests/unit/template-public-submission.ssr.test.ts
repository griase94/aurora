// @vitest-environment node
/**
 * The public form without scripts: the file input itself is the receipt's
 * field. The label and an error summary lead to it, and it carries the field's
 * lines.
 */
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import PublicSubmission from "../../packages/svelte/templates/public-submission/PublicSubmission.svelte";
import { states } from "../../packages/svelte/templates/public-submission/fixtures";

const page = () =>
  render(PublicSubmission, {
    props: {
      ...states({ go: () => {} }).default!,
      form: {
        ok: false,
        errors: { proof: "We could not read this file." },
        values: {},
      },
    },
  }).body.replace(/<!--.*?-->/g, "");
const tags = (body: string, name: string) =>
  body.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];

describe("public-submission: the receipt without scripts", () => {
  it("is the file input: labelled, described, and where the summary leads", () => {
    const body = page();
    const named = [...body.matchAll(/<(\w+)[^>]*\sid="claim-proof"/g)];
    expect(named.map((m) => m[1])).toEqual(["input"]);
    const input = tags(body, "input").find((t) => t.includes('type="file"'))!;
    expect(input).toContain('id="claim-proof"');
    expect(input).toContain('aria-invalid="true"');
    expect(input).not.toMatch(/aria-hidden|tabindex/);
    // Each line it names is on the page, and one of them is the server's word.
    const lines = /aria-describedby="([^"]+)"/.exec(input)![1]!.split(" ");
    const said = lines.map(
      (id) =>
        // The first words after the tag that has the id.
        new RegExp(`\\sid="${id}"[^>]*>(?:<[^>]*>|\\s)*([^<]+)`).exec(
          body,
        )?.[1],
    );
    for (const id of lines) expect(body).toContain(` id="${id}"`);
    expect(said.join(" ")).toContain("We could not read this file.");
    expect(
      tags(body, "label").some((t) => t.includes('for="claim-proof"')),
    ).toBe(true);
  });
});
