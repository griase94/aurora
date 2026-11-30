// @vitest-environment node
/**
 * Examples and do/don't pairs for the agent files: the source of what
 * an agent copies. A do/don't side is read from its story with Svelte's parser,
 * given the imports a consumer needs, and refused when it leans on the docs
 * app, so code in kit.json always runs outside it.
 */
import { describe, expect, it } from "vitest";
import {
  dedent,
  exampleFor,
  storyCode,
} from "../../apps/docs/scripts/kit-examples";

const asEntry = (line: string) =>
  line.replace('"./index.js"', '"@aurora/svelte/thing"');

const story = (body: string, script = "") => `<script module lang="ts">
	import { Thing } from "./index.js";
	import Stage from "$kit/handbuch/Stage.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	${script}
</script>
${body}`;

describe("storyCode", () => {
  it("keeps the do/don't sentences when a side cannot run alone, and code when both can", () => {
    const pair = storyCode(
      story(`<Story name="Do / Don't">
	{#snippet template()}
		<DoDont goodWhy="One red." badWhy="Two reds.">
			{#snippet good()}<Thing variant="critical">Löschen</Thing>{/snippet}
			{#snippet bad()}<Thing variant="critical">Abbrechen</Thing>{/snippet}
		</DoDont>
		<DoDont goodWhy="A strip." badWhy="A filter.">
			{#snippet good()}{@render strip(A)}{/snippet}
			{#snippet bad()}{@render strip(B)}{/snippet}
		</DoDont>
	{/snippet}
</Story>`),
      asEntry,
    ).doDont;
    expect(pair).toHaveLength(2);
    expect(pair[0]!.good).toContain(
      '<Thing variant="critical">Löschen</Thing>',
    );
    expect(pair[0]!.bad).not.toContain("<script");
    expect(pair[1]).toEqual({ goodWhy: "A strip.", badWhy: "A filter." });
  });
});

describe("exampleFor", () => {
  it("reads a component's example file as written, and nothing for one without", () => {
    const button = exampleFor("button");
    expect(button).toHaveLength(1);
    expect(button[0]!.code).toMatch(/^<script lang="ts">/);
    expect(button[0]!.code).toContain('from "@aurora/svelte/button"');
    expect(exampleFor("no-such-component")).toEqual([]);
  });
});

describe("dedent", () => {
  it("removes the common indent and the blank edges", () => {
    expect(dedent("\n\t\t<a>\n\t\t\t<b />\n\t\t</a>\n")).toBe(
      "<a>\n  <b />\n</a>",
    );
  });
});
