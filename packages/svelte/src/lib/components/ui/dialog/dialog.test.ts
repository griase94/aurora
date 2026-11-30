/**
 * ui/dialog — our wrapper must not take bits-ui's contract away.
 *
 * The four behaviours below are bits-ui's work, not ours: it derives
 * `aria-labelledby` from a mounted Dialog.Title, closes on Escape and hands
 * focus back to whatever held it when the content mounted. This file therefore
 * does not claim "we implement focus return"; it claims "our wrapper does not
 * switch it off". Each inversion in the PR body is exactly the line that would
 * switch one off — `escapeKeydownBehavior="ignore"`, an `onCloseAutoFocus`
 * that calls preventDefault(), a Title that is no longer a Title.
 *
 * Every dialog in the app inherits all of it silently, and until now no test in
 * this repo asserted `aria-labelledby` anywhere, fired Escape at a dialog, or
 * looked at where focus went afterwards.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import {
  render,
  cleanup,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/svelte";
import { describe, it, expect, afterEach, beforeAll, afterAll } from "vitest";
import Harness from "./dialog.test.svelte";
import { DOCKED_CANCEL } from "./dialog-footer.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(() => cleanup());

/** Every caller in Aurora's package src/ (an application's callers: kit-canon-over-app-code.app.test.ts). */
const REPO = resolve(__dirname, "../../../../../../..");
const SRCS = [join(REPO, "packages/svelte/src")];

/** Open the harness through a real, focused button, and return that button. */
async function open(
  props: { footer?: boolean; placement?: "center" | "top" } = {},
): Promise<HTMLElement> {
  render(Harness, { props });
  const opener = screen.getByTestId("dialog-opener");
  opener.focus();
  await fireEvent.click(opener);
  await waitFor(() =>
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeTruthy(),
  );
  return opener;
}

function content(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="dialog-content"]');
}

describe("ui/dialog — placement", () => {
  it("centres from sm and docks below it by default", async () => {
    await open();
    const c = content()!;
    expect(c.dataset.placement).toBe("center");
    expect(c.className).toContain("sm:top-1/2");
    expect(c.className).toContain("bottom-0");
  });

  it("top floats at every width, hung from 12vh, and never docks", async () => {
    await open({ placement: "top" });
    const c = content()!;
    expect(c.dataset.placement).toBe("top");
    expect(c.className).toContain("top-[max(1rem,12vh)]");
    expect(c.className).toContain("mx-auto");
    expect(c.className).toContain("max-w-[32.5rem]");
    // None of the docked sheet's or the centred card's placement classes.
    expect(c.className).not.toMatch(/(^|\s)bottom-0(\s|$)/);
    expect(c.className).not.toContain("rounded-t-");
    // Assembled, not written: this file is in the app's Tailwind scan, and the
    // literal would put the class into the app's CSS by itself.
    expect(c.className).not.toContain("translate-y-" + "1/2");
  });
});

describe("ui/dialog — the wrapper keeps bits-ui's contract", () => {
  it("names the dialog through the title it renders", async () => {
    await open();
    const title = document.querySelector<HTMLElement>(
      '[data-slot="dialog-title"]',
    )!;
    expect(title.id, "bits-ui registers the title id").toBeTruthy();
    expect(content()!.getAttribute("aria-labelledby")).toBe(title.id);
  });

  it("closes on Escape", async () => {
    await open();
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
  });

  it("hands focus back to the element that opened it", async () => {
    const opener = await open();
    // Without this, "focus came back" cannot be told apart from "focus never
    // left" and the assertion below would be green on an empty world.
    await waitFor(() =>
      expect(
        content()!.contains(document.activeElement),
        "focus has to move into the dialog first",
      ).toBe(true),
    );
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(content()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it("mounts a labelled close button by default, and it closes", async () => {
    await open();
    const close = screen.getByRole("button", { name: "Schließen" });
    await fireEvent.click(close);
    await waitFor(() => expect(content()).toBeNull());
  });
});

describe("ui/dialog — an Abbrechen wrapped in Dialog.Close gets the footer rules", () => {
  // The selector inside DOCKED_CANCEL's arbitrary variant, read from the
  // constant itself so the test follows any change to it.
  const target = /\[&>(.+)\]:bg-muted$/.exec(DOCKED_CANCEL)?.[1];

  it("is what the docked ground and the footer rules target, whatever its data-slot", async () => {
    await open({ footer: true });
    const cancel = screen.getByRole("button", { name: "Abbrechen" });
    const footer = document.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    expect(target, "DOCKED_CANCEL still names a child selector").toBeTruthy();
    // bits-ui's child props rename the slot; the size marker stays.
    expect(cancel.getAttribute("data-slot")).toBe("dialog-close");
    expect(cancel.getAttribute("data-button-size")).toBe("cta");
    expect(cancel.parentElement).toBe(footer);
    expect(cancel.matches(target!), `Abbrechen matches ${target}`).toBe(true);
  });

  it("still closes the dialog: bits-ui's close hook survives the slot", async () => {
    await open({ footer: true });
    await fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    await waitFor(() => expect(content()).toBeNull());
  });
});

// ── Guard: the nine callers, not the wrapper ────────────────────────────────

function svelteFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const abs = join(dir, entry);
    if (statSync(abs).isDirectory()) out.push(...svelteFiles(abs));
    else if (entry.endsWith(".svelte")) out.push(abs);
  }
  return out;
}

/**
 * A Dialog.Content without a Dialog.Title is a dialog with no accessible name:
 * bits-ui only sets `aria-labelledby` when a Title has registered its id. The
 * ratified rule is in docs/design/briefs/DESIGN-GUIDELINES.md — "Dialog (Kit,
 * Title Pflicht)".
 */
export function rendersContentWithoutTitle(src: string): boolean {
  return /<Dialog\.Content/.test(src) && !/<Dialog\.Title/.test(src);
}

describe("ui/dialog — every caller renders a title", () => {
  it("no .svelte file mounts Dialog.Content without Dialog.Title", () => {
    const offenders = SRCS.flatMap((d) => svelteFiles(d))
      .filter((abs) => rendersContentWithoutTitle(readFileSync(abs, "utf-8")))
      .map((abs) => relative(REPO, abs));
    expect(
      offenders,
      "a Dialog.Content without a Dialog.Title has no accessible name at all",
    ).toEqual([]);
  });

  it("the detector fires (self-test)", () => {
    expect(
      rendersContentWithoutTitle("<Dialog.Content><p>hi</p></Dialog.Content>"),
    ).toBe(true);
    expect(
      rendersContentWithoutTitle(
        "<Dialog.Content><Dialog.Title>Hi</Dialog.Title></Dialog.Content>",
      ),
    ).toBe(false);
  });
});
