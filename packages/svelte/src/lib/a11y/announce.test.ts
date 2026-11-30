/**
 * announce(): the region follows the caller into an open modal (VoiceOver
 * ignores live regions outside an aria-modal dialog), the body region can be
 * created ahead of time, and a just-created region waits longer before its
 * first fill.
 */
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import {
  announce,
  ensureAnnouncer,
  resetAnnouncer,
  FRESH_DELAY_MS,
  SET_DELAY_MS,
} from "./announce";

const regions = () => [
  ...document.querySelectorAll<HTMLElement>('[data-slot="announcer"]'),
];

beforeEach(() => {
  vi.useFakeTimers();
  resetAnnouncer();
});
afterEach(() => {
  resetAnnouncer();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

function modalWithButton(): { modal: HTMLElement; button: HTMLButtonElement } {
  const modal = document.createElement("div");
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  const button = document.createElement("button");
  button.textContent = "Stornieren";
  modal.append(button);
  document.body.append(modal);
  return { modal, button };
}

describe("announce", () => {
  it("speaks from a button inside an aria-modal container into a region inside it", () => {
    const { modal, button } = modalWithButton();
    announce("Wirklich stornieren?", { from: button });
    vi.advanceTimersByTime(FRESH_DELAY_MS);
    const [region] = regions();
    expect(region).toBeDefined();
    expect(modal.contains(region!)).toBe(true);
    expect(button.contains(region!)).toBe(false);
    expect(region!.textContent).toBe("Wirklich stornieren?");
  });

  it("speaks a message in another language with its lang, and the next one without (WCAG 3.1.2)", () => {
    ensureAnnouncer();
    announce("Did you mean max@gmail.com?", { lang: "en" });
    vi.advanceTimersByTime(SET_DELAY_MS);
    const [region] = regions();
    expect(region!.getAttribute("lang")).toBe("en");
    announce("Passt.");
    vi.advanceTimersByTime(SET_DELAY_MS);
    expect(region!.hasAttribute("lang")).toBe(false);
  });

  it("finds the modal from the focused element when no `from` is passed", () => {
    const { modal, button } = modalWithButton();
    button.focus();
    announce("Gespeichert");
    vi.advanceTimersByTime(FRESH_DELAY_MS);
    expect(modal.querySelector('[data-slot="announcer"]')?.textContent).toBe(
      "Gespeichert",
    );
  });

  it("reuses the modal's region and clears the body region when speaking there", () => {
    ensureAnnouncer();
    const [body] = regions();
    announce("Offline");
    vi.advanceTimersByTime(SET_DELAY_MS);
    expect(body!.textContent).toBe("Offline");

    const { modal, button } = modalWithButton();
    announce("eins", { from: button });
    expect(body!.textContent).toBe("");
    vi.advanceTimersByTime(FRESH_DELAY_MS);
    announce("zwei", { from: button });
    vi.advanceTimersByTime(SET_DELAY_MS);
    expect(modal.querySelectorAll('[data-slot="announcer"]')).toHaveLength(1);
    expect(modal.querySelector('[data-slot="announcer"]')!.textContent).toBe(
      "zwei",
    );
  });

  it("ignores a non-modal dialog and speaks at the end of <body>", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "false");
    const button = document.createElement("button");
    dialog.append(button);
    document.body.append(dialog);
    announce("Kopiert", { from: button });
    vi.advanceTimersByTime(FRESH_DELAY_MS);
    const [region] = regions();
    expect(region!.parentElement).toBe(document.body);
    expect(dialog.contains(region!)).toBe(false);
  });

  it("a region made ahead of time fills after the short delay; a fresh one waits longer", () => {
    ensureAnnouncer();
    ensureAnnouncer(); // idempotent
    expect(regions()).toHaveLength(1);
    announce("Gespeichert");
    vi.advanceTimersByTime(SET_DELAY_MS);
    expect(regions()[0]!.textContent).toBe("Gespeichert");

    resetAnnouncer();
    announce("Gespeichert");
    vi.advanceTimersByTime(SET_DELAY_MS);
    expect(regions()[0]!.textContent).toBe("");
    vi.advanceTimersByTime(FRESH_DELAY_MS - SET_DELAY_MS);
    expect(regions()[0]!.textContent).toBe("Gespeichert");
  });

  it("recreates the modal region when the sheet was closed and opened again", () => {
    const first = modalWithButton();
    announce("eins", { from: first.button });
    vi.advanceTimersByTime(FRESH_DELAY_MS);
    first.modal.remove();
    const second = modalWithButton();
    announce("zwei", { from: second.button });
    vi.advanceTimersByTime(FRESH_DELAY_MS);
    expect(
      second.modal.querySelector('[data-slot="announcer"]')!.textContent,
    ).toBe("zwei");
  });
});
