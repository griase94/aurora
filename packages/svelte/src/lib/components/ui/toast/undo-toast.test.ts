/**
 * The undo toast, drawn by the real Toaster: Undo and expiry exclude each
 * other and fire once; the outcome turns the same toast into "Undone" or a
 * failure that stays; every word comes from the Toaster at render time, so a
 * locale switch relabels a toast already shown.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { toast as sonner } from "svelte-sonner";
import Toaster from "./Toaster.svelte";
import { undoToast, UNDO_DURATION, UNDO_METER_CLASS } from "./undo-toast.js";
import { toastMessagesDe } from "../../../locales/de/index.js";

/** A matchMedia that answers no to every query (jsdom has none). */
function stubMatchMedia() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

afterEach(async () => {
  sonner.dismiss();
  await tick();
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const settle = async () => {
  for (let i = 0; i < 4; i++) {
    await tick();
    await new Promise((r) => setTimeout(r, 0));
  }
};

const undoButton = () => document.querySelector<HTMLButtonElement>('[data-slot="toast-action"]');
const titles = () => [...document.querySelectorAll("[data-sonner-toast] [data-title]")].map((t) => t.textContent?.trim());

describe("undoToast", () => {
  it("shows the Toaster's Undo, for 8 s by default", async () => {
    stubMatchMedia();
    render(Toaster);
    undoToast("Entry archived", { onUndo: () => {} });
    await settle();
    expect(undoButton()?.textContent).toBe("Undo");
    // It presses like every other button.
    expect(undoButton()?.classList.contains("press-scale")).toBe(true);
    expect(UNDO_DURATION).toBe(8000);
  });

  it("runs onUndo, never onExpire, and says Undone on success", async () => {
    stubMatchMedia();
    render(Toaster);
    const onUndo = vi.fn(() => ({ ok: true as const }));
    const onExpire = vi.fn();
    undoToast("Entry archived", { onUndo, onExpire });
    await settle();
    undoButton()!.click();
    await settle();
    expect(onUndo).toHaveBeenCalledOnce();
    expect(onExpire).not.toHaveBeenCalled();
    expect(titles()).toContain("Undone");
    expect(document.querySelector('[data-sonner-toast][data-type="success"]')).not.toBeNull();
  });

  it("reports the server's reason as a critical toast", async () => {
    stubMatchMedia();
    render(Toaster);
    undoToast("Entry archived", { onUndo: async () => ({ ok: false, error: "The entry was booked meanwhile." }) });
    await settle();
    undoButton()!.click();
    await settle();
    expect(titles()).toContain("The entry was booked meanwhile.");
    expect(document.querySelector('[data-sonner-toast][data-type="error"]')).not.toBeNull();
  });

  it("a thrown revert is a failure in the Toaster's words", async () => {
    stubMatchMedia();
    render(Toaster);
    undoToast("Entry archived", {
      onUndo: () => {
        throw new Error("x");
      },
    });
    await settle();
    undoButton()!.click();
    await settle();
    expect(titles()).toContain("Couldn’t undo that. Reload the page and check the entry.");
  });

  it("an onUndo that returns nothing closes the toast and leaves the report to the caller", async () => {
    stubMatchMedia();
    render(Toaster);
    undoToast("Entry archived", { onUndo: () => {} });
    await settle();
    undoButton()!.click();
    await settle();
    expect(titles()).not.toContain("Undone");
  });

  it("onExpire runs once when the toast is closed without an undo", async () => {
    stubMatchMedia();
    render(Toaster);
    const onUndo = vi.fn();
    const onExpire = vi.fn();
    undoToast("Entry archived", { onUndo, onExpire });
    await settle();
    document.querySelector<HTMLButtonElement>("[data-close-button]")!.click();
    await settle();
    expect(onExpire).toHaveBeenCalledOnce();
    expect(onUndo).not.toHaveBeenCalled();
  });

  it("relabels a shown toast when the Toaster's words change", async () => {
    stubMatchMedia();
    const view = render(Toaster);
    undoToast("Entry archived", { onUndo: () => {} });
    await settle();
    expect(undoButton()?.textContent).toBe("Undo");
    // It presses like every other button.
    expect(undoButton()?.classList.contains("press-scale")).toBe(true);
    await view.rerender({ messages: toastMessagesDe });
    await settle();
    expect(undoButton()?.textContent).toBe(toastMessagesDe.undo);
  });

  it("per-call words win over the Toaster's", async () => {
    stubMatchMedia();
    render(Toaster);
    undoToast("Entry archived", { onUndo: () => {}, messages: { undo: "Restore" } });
    await settle();
    expect(undoButton()?.textContent).toBe("Restore");
  });

  it("the meter rides on the toast's own class and duration", async () => {
    stubMatchMedia();
    render(Toaster);
    undoToast("Entry archived", { onUndo: () => {}, countdown: "meter", duration: 6000 });
    await settle();
    const li = document.querySelector<HTMLElement>(`[data-sonner-toast].${UNDO_METER_CLASS}`);
    expect(li).not.toBeNull();
    expect(li!.getAttribute("style")).toContain("--undo-ms: 6000ms");
  });
});

describe("undoToast's deprecated word options", () => {
  it("warn once each in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const old = { onUndo: () => {}, actionLabel: "Back", undoneMessage: "Back again", undoFailedMessage: "No luck" };
    undoToast("Archived", old);
    undoToast("Archived", old);
    const texts = warn.mock.calls.map((c) => String(c[0]));
    expect(texts.filter((t) => t.includes("`actionLabel`") && t.includes("messages.undo`"))).toHaveLength(1);
    expect(texts.filter((t) => t.includes("`undoneMessage`") && t.includes("messages.undone`"))).toHaveLength(1);
    expect(texts.filter((t) => t.includes("`undoFailedMessage`") && t.includes("messages.undoFailed`"))).toHaveLength(1);
    warn.mockRestore();
  });
});
