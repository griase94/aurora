// @vitest-environment node
/**
 * The public form without scripts: the drawn button cannot open the file
 * picker then, so the file input itself is the field. The label and an error
 * summary lead to it, and it carries the field's lines.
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
    const line = /aria-describedby="([^" ]+)/.exec(input)?.[1];
    expect(body).toMatch(new RegExp(`\\sid="${line}"`));
    expect(
      tags(body, "label").some((t) => t.includes('for="claim-proof"')),
    ).toBe(true);
  });
});
