import { describe, expect, it } from "vitest";
import { breakLongTags } from "../../apps/docs/src/lib/kit/showcase/contract";

describe("breakLongTags: usage snippets keep to the code box", () => {
  it("leaves a short tag on one line", () => {
    const line = '<Button variant="primary">Speichern</Button>';
    expect(breakLongTags(line)).toBe(line);
  });

  it("puts each attribute of a long self-closing tag on its own line", () => {
    const line =
      '<AmountField label="Betrag" bind:value onchange={(cents) => console.log(cents)} placeholder="0,00" required />';
    expect(breakLongTags(line)).toBe(
      [
        "<AmountField",
        '  label="Betrag"',
        "  bind:value",
        "  onchange={(cents) => console.log(cents)}",
        '  placeholder="0,00"',
        "  required",
        "/>",
      ].join("\n"),
    );
  });

  it("keeps quoted spaces and nested braces whole, and indents children", () => {
    const line =
      '  <Callout tone="warn" title="Zwei Wörter mit Leerzeichen" style={{ a: { b: 1 } }} compact>Text</Callout>';
    expect(breakLongTags(line)).toBe(
      [
        "  <Callout",
        '    tone="warn"',
        '    title="Zwei Wörter mit Leerzeichen"',
        "    style={{ a: { b: 1 } }}",
        "    compact",
        "  >",
        "    Text",
        "  </Callout>",
      ].join("\n"),
    );
  });

  it("leaves a long line that is not a tag alone", () => {
    const line = `{#each ${"x".repeat(90)} as y}`;
    expect(breakLongTags(line)).toBe(line);
  });
});
