// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Host from "./Toggletip.test.svelte";

describe("Toggletip on the server", () => {
  it("renders the trigger and an empty status region, and no bubble", () => {
    const out = render(Host, { props: {} }).body.replace(/<!--.*?-->/g, "");
    expect(out).toContain('data-slot="toggletip-trigger"');
    expect(out).toContain('aria-label="More information"');
    expect(out).toMatch(/role="status"[^>]*data-slot="toggletip-status"[^>]*><\/span>|data-slot="toggletip-status"[^>]*role="status"[^>]*><\/span>/);
    expect(out).not.toContain("toggletip-content");
  });
});
