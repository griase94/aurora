/**
 * The portal order: the nearest scope, then the Aurora context's portal
 * slot, then `document.body`.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import Probe from "./portal-probe.test.svelte";
import Harness from "./overlay-scope.test.svelte";
import {
  AURORA_CONTEXT_KEY,
  createAuroraContext,
  type AuroraPortal,
} from "../_shared/aurora-context.js";

type Found = { portal: () => HTMLElement | null; framed: boolean; menuForm: string };

function withPortal(portal: AuroraPortal) {
  return new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ portal })]]);
}

function slotElement(): HTMLElement {
  const el = document.createElement("div");
  document.body.append(el);
  return el;
}

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe("useOverlayPortal", () => {
  it("falls back to body without a scope or a context slot", () => {
    let found: Found | undefined;
    render(Probe, { found: (r: Found) => (found = r) });
    expect(found!.portal()).toBe(document.body);
  });

  it("uses the context's portal slot when no scope is near", () => {
    const slot = slotElement();
    let found: Found | undefined;
    render(Probe, { props: { found: (r: Found) => (found = r) }, context: withPortal(slot) });
    expect(found!.portal()).toBe(slot);
  });

  it("reads a slot given as a function when the surface mounts", () => {
    let slot: HTMLElement | null = null;
    let found: Found | undefined;
    render(Probe, { props: { found: (r: Found) => (found = r) }, context: withPortal(() => slot) });
    expect(found!.portal()).toBe(document.body);
    slot = slotElement();
    expect(found!.portal()).toBe(slot);
  });

  it("prefers the nearest scope over the context slot", () => {
    const slot = slotElement();
    let inside: Found | undefined;
    let outside: Found | undefined;
    render(Harness, {
      props: { inside: (r: Found) => (inside = r), outside: (r: Found) => (outside = r) },
      context: withPortal(slot),
    });
    flushSync();
    expect(inside!.portal()).toBe(screen.getByTestId("scope"));
    expect(outside!.portal()).toBe(slot);
  });
});
