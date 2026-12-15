/**
 * OverlayScope: a live overlay container. Its subtree portals into it; the
 * rest of the page portals to body. Also the framed marker and the policy
 * override, both read through context.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import Harness from "./overlay-scope.test.svelte";
import { OVERLAY_POLICY } from "./policy.js";

type Found = { portal: () => HTMLElement | null; framed: boolean; menuForm: string };

afterEach(() => cleanup());

describe("OverlayScope", () => {
  it("is the portal target of its subtree; outside it, body is", () => {
    let inside: Found | undefined;
    let outside: Found | undefined;
    render(Harness, { inside: (r: Found) => (inside = r), outside: (r: Found) => (outside = r) });
    flushSync();
    const scope = screen.getByTestId("scope");
    expect(inside!.portal()).toBe(scope);
    expect(outside!.portal()).toBe(document.body);
  });

  it("renders its container: data-slot, data-overlay-scope, containment, the caller's class", () => {
    render(Harness, { inside: () => {}, outside: () => {} });
    const scope = screen.getByTestId("scope");
    expect(scope.dataset.slot).toBe("overlay-scope");
    expect(scope.hasAttribute("data-overlay-scope")).toBe(true);
    expect(scope.className).toContain("[contain:layout_paint]");
    expect(scope.className).toContain("isolate");
    expect(scope.className).toContain("extra");
  });

  it("passes the framed marker and the policy override down", () => {
    let inside: Found | undefined;
    render(Harness, { framed: true, inside: (r: Found) => (inside = r), outside: () => {} });
    expect(inside!.framed).toBe(true);
    expect(inside!.menuForm).toBe("sheet");
    expect(OVERLAY_POLICY.menuForm).toBe("drill");
  });
});
