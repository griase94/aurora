/**
 * Which rhythm a Fieldset carries. Its own is the scope's attribute; the app's
 * comes from the context as a default, so it holds in a popover too, where the
 * fieldset stands outside the app's root element, and never beats an attribute
 * nearer by. Dialog and Sheet carry the app's beside their density.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import Harness from "./FieldsetRhythm.test.svelte";
import type { FormRhythm } from "../field-group/form-rhythm.js";

afterEach(cleanup);

const fieldset = (props: { app?: FormRhythm; own?: FormRhythm }) =>
  render(Harness, { props }).container.querySelector<HTMLElement>("fieldset")!;

describe("Fieldset: the form rhythm", () => {
  it("names nothing where nobody does: the density decides", () => {
    const el = fieldset({});
    expect(el.hasAttribute("data-aurora-form-rhythm")).toBe(false);
    expect(el.hasAttribute("data-app-form-rhythm")).toBe(false);
  });

  it("carries the app's as a default, not as a choice of its own", () => {
    const el = fieldset({ app: "roomy" });
    expect(el.dataset.appFormRhythm).toBe("roomy");
    expect(el.hasAttribute("data-aurora-form-rhythm")).toBe(false);
  });

  it("carries its own beside it", () => {
    const el = fieldset({ app: "roomy", own: "tight" });
    expect(el.dataset.auroraFormRhythm).toBe("tight");
    expect(el.dataset.appFormRhythm).toBe("roomy");
  });

  it.each(["dialog", "sheet"] as const)("a %s carries the app's, or none", async (over) => {
    const surface = () =>
      vi.waitFor(() => {
        const el = document.querySelector<HTMLElement>(`[data-slot="${over}-content"]`);
        expect(el).not.toBeNull();
        return el!;
      });
    render(Harness, { props: { app: "snug", over } });
    const el = await surface();
    expect(el.dataset.auroraFormRhythm).toBe("snug");
    expect(el.querySelector("fieldset")).not.toBeNull();
    cleanup();
    render(Harness, { props: { over } });
    expect((await surface()).hasAttribute("data-aurora-form-rhythm")).toBe(false);
  });
});
