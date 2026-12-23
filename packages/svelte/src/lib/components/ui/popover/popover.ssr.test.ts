// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Host from "./popover.test.svelte";

describe("Popover on the server", () => {
  it.each([{}, { content: { presentation: "sheet" as const } }])("renders the trigger and no surface %o", (props) => {
    const out = render(Host, { props }).body;
    expect(out).toContain('data-slot="popover-trigger"');
    expect(out).toContain('aria-expanded="false"');
    expect(out).not.toContain("data-popover-content");
  });
  it.each([{}, { content: { presentation: "sheet" as const } }])("open from the start: the trigger says so, the surface waits for the browser %o", (props) => {
    const out = render(Host, { props: { ...props, open: true } }).body;
    expect(out).toContain('aria-expanded="true"');
    expect(out).not.toContain("data-popover-content");
  });
});
