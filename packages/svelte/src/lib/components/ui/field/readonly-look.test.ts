/**
 * The one read-only look, in every field kind: a lock while the field is
 * read-only, none otherwise, and the alert in its place while it is invalid.
 *
 * A field that draws a status slot renders the lock (`data-slot="field-lock"`).
 * A raw input in FIELD_CLASS paints it as a background, by a class that asks
 * for `readonly`, `enabled` and not `aria-invalid`. What the two looks draw is
 * the cascade's part: apps/docs/tests/kit/readonly-look.spec.ts.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import Harness, { KINDS, type Kind } from "./ReadonlyLook.test.svelte";

afterEach(cleanup);

const PAINTS =
  "[&:not(select)[readonly]]:enabled:not-aria-invalid:bg-(image:--field-readonly-icon)";

/** The fields that show the lock: rendered, or painted by FIELD_CLASS. */
function locks(root: HTMLElement): number {
  const painted = [...root.querySelectorAll("input")].filter(
    (el) =>
      el.classList.contains(PAINTS) &&
      el.hasAttribute("readonly") &&
      !el.disabled &&
      el.getAttribute("aria-invalid") !== "true",
  );
  return (
    root.querySelectorAll('[data-slot="field-lock"]').length + painted.length
  );
}

/** The fields that show the alert, each by its own hook. */
function alerts(root: HTMLElement): number {
  return root.querySelectorAll(
    [
      '[data-slot="input-status"][data-status="invalid"]',
      '[data-slot="textarea-status"]:not(:has([data-slot="field-lock"]))',
      '[data-slot="smart-status"][data-s="alert"]',
      '[data-slot="hero-invalid-icon"]',
      // FIELD_CLASS paints it on whatever carries the attribute.
      '[class*="--field-invalid-icon"][aria-invalid="true"]',
    ].join(),
  ).length;
}

async function show(kind: Kind, props: Record<string, boolean> = {}) {
  const { container } = render(Harness, { props: { kind, ...props } });
  await tick();
  flushSync();
  return container;
}

/** PostcodeCity is two fields. */
const fields = (kind: Kind) => (kind === "postcode" ? 2 : 1);

describe.each(KINDS)("read-only %s", (kind) => {
  it("shows one lock and no alert", async () => {
    const root = await show(kind);
    expect(locks(root)).toBe(fields(kind));
    expect(alerts(root)).toBe(0);
  });

  it("shows no lock while it can be edited, or while it is disabled", async () => {
    expect(locks(await show(kind, { readonly: false }))).toBe(0);
    cleanup();
    expect(locks(await show(kind, { disabled: true }))).toBe(0);
  });

  it("shows the alert in the lock's place while it is invalid", async () => {
    const root = await show(kind, { invalid: true });
    expect(locks(root)).toBe(0);
    expect(alerts(root)).toBe(fields(kind));
  });
});

/** The controls without a native `readonly` draw the look themselves. */
describe.each([
  [
    "combobox" as const,
    '[data-slot="combobox-trigger"]',
    ["data-[state=open]:not-aria-invalid:border-field-edge-hover"],
  ],
  ["select" as const, '[data-slot="select"]', []],
])("read-only %s", (kind, slot, hovers) => {
  it("drops the classes of an editable one, whose order in the sheet would decide", async () => {
    const own = [...(await show(kind)).querySelector(slot)!.classList];
    for (const gone of ["border-field-edge", "bg-(--au-field-ground)"])
      expect(own).not.toContain(gone);
    expect(own.filter((c) => c.endsWith("border-field-edge-hover"))).toEqual(
      hovers,
    );
  });
});
