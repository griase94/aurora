// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Host from "./Tooltip.test.svelte";

const html = (props: Record<string, unknown>) =>
  render(Host, { props }).body.replace(/<!--.*?-->/g, "");

describe("Tooltip on the server", () => {
  it("has the label in the HTML, hidden, before any script runs", () => {
    const out = html({ type: "label", label: "Copy link", text: "" });
    expect(out).toMatch(/<span[^>]*data-slot="tooltip"[^>]*hidden[^>]*>Copy link<\/span>/);
  });

  it("points the trigger at it: aria-labelledby for a label, aria-describedby for a description", () => {
    const label = html({ type: "label" });
    const id = /data-slot="tooltip"/.test(label) && /id="([^"]+)"[^>]*data-slot="tooltip"/.exec(label)?.[1];
    expect(id).toBeTruthy();
    expect(label).toContain(`aria-labelledby="${id}"`);
    expect(label).not.toContain("aria-describedby");

    const description = html({ type: "description" });
    const did = /id="([^"]+)"[^>]*data-slot="tooltip"/.exec(description)?.[1];
    expect(description).toContain(`aria-describedby="${did}"`);
  });

  it("renders no bubble and no bits-ui state words on the trigger", () => {
    const out = html({ shortcut: ["mod", "S"] });
    expect(out).not.toContain("tooltip-content");
    expect(out).not.toContain("data-delay-duration");
    expect(out).toContain('data-state="mine"');
    expect(out).toContain('aria-keyshortcuts="Control+S"');
  });
});
