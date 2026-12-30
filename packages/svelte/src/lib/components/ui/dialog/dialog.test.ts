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
import { createRawSnippet } from "svelte";
import Building from "@lucide/svelte/icons/building-2";
import Harness from "./dialog.test.svelte";
import {
  AURORA_CONTEXT_KEY,
  createAuroraContext,
  setAuroraFallback,
  type AuroraContextInput,
} from "../_shared/aurora-context.js";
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
  const { placement, ...rest } = props;
  render(Harness, { props: { ...rest, content: placement ? { placement } : {} } });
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
  it("stamps the resolved presentation instead of viewport classes", async () => {
    await open();
    const c = content()!;
    expect(c.dataset.placement).toBe("center");
    // jsdom's viewport is wide: auto resolves to centred.
    expect(c.dataset.presentation).toBe("centered");
    expect(c.className).not.toMatch(/(^|\s)(max-)?sm:/);
  });

  it("top never docks", async () => {
    await open({ placement: "top" });
    const c = content()!;
    expect(c.dataset.placement).toBe("top");
    expect(c.dataset.presentation).toBe("centered");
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

describe("ui/dialog — a Cancel wrapped in Dialog.Close gets the footer rules", () => {
  it("is a direct child of the footer with the ghost markers dialog.css targets", async () => {
    await open({ footer: true });
    const cancel = screen.getByRole("button", { name: "Cancel" });
    const footer = document.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    // bits-ui's child props rename the slot; the size marker stays.
    expect(cancel.getAttribute("data-slot")).toBe("dialog-close");
    expect(cancel.getAttribute("data-button-size")).toBe("md");
    expect(cancel.parentElement).toBe(footer);
    expect(cancel.matches("[data-button-size][data-variant=ghost]")).toBe(true);
  });

  it("still closes the dialog: bits-ui's close hook survives the slot", async () => {
    await open({ footer: true });
    await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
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

describe("ui/dialog — the header's leading part", () => {
  const header = () => document.querySelector<HTMLElement>('[data-slot="dialog-header"]')!;
  const lead = () => header().querySelector<HTMLElement>('[data-slot="overlay-head-lead"]');

  it("without an icon the title and the description are the header's own children", async () => {
    render(Harness, { props: { open: true } });
    await waitFor(() => expect(header()).toBeTruthy());
    expect(lead()).toBeNull();
    expect([...header().children].map((c) => c.getAttribute("data-slot"))).toEqual([
      "dialog-title",
      "dialog-description",
    ]);
    expect(header().className).toBe("dialog-header flex flex-col gap-1.5");
  });

  it("an icon stands in a toned tile hidden from assistive technology, before the text", async () => {
    render(Harness, { props: { open: true, header: { icon: Building, tone: "success" } } });
    await waitFor(() => expect(lead()).toBeTruthy());
    const tile = lead()!.querySelector<HTMLElement>('[data-slot="overlay-head-tile"]')!;
    expect(tile.getAttribute("aria-hidden")).toBe("true");
    expect(tile.getAttribute("style")).toContain("--sev-success-on-tint");
    expect(tile.querySelector("svg")).toBeTruthy();
    expect(header().firstElementChild).toBe(lead());
    expect(lead()!.nextElementSibling!.contains(screen.getByText("Delete project"))).toBe(true);
    // The name is still the title's alone.
    expect(screen.getByRole("dialog", { name: "Delete project" })).toBeTruthy();
  });

  it("the tile is the brand's by default, and a part of your own takes its place", async () => {
    render(Harness, { props: { open: true, header: { icon: Building } } });
    await waitFor(() => expect(lead()).toBeTruthy());
    expect(lead()!.innerHTML).toContain("--brand-on-tint");
    cleanup();
    const leading = createRawSnippet(() => ({ render: () => "<b data-testid='own'>MK</b>" }));
    render(Harness, { props: { open: true, header: { icon: Building, leading } } });
    await waitFor(() => expect(lead()).toBeTruthy());
    expect(lead()!.contains(screen.getByTestId("own"))).toBe(true);
    expect(lead()!.querySelector("svg")).toBeNull();
  });
});

describe("ui/dialog — density", () => {
  it("stamps data-aurora-density on the surface and the scrim, never data-density", async () => {
    render(Harness, { props: { content: { density: "touch" } } });
    await fireEvent.click(screen.getByTestId("dialog-opener"));
    await waitFor(() => expect(content()).toBeTruthy());
    expect(content()!.getAttribute("data-aurora-density")).toBe("touch");
    expect(content()!.hasAttribute("data-density")).toBe(false);
    expect(
      document.querySelector("[data-overlay-scrim]")!.getAttribute("data-aurora-density"),
    ).toBe("touch");
  });

  it("takes the footer's layout and the scroll edge from the app, and a dialog's own wins", async () => {
    const looks = async (
      app: AuroraContextInput,
      content_: Record<string, unknown> = {},
    ) => {
      render(Harness, {
        props: { footer: true, content: content_ },
        context: new Map([[AURORA_CONTEXT_KEY, createAuroraContext(app)]]),
      });
      await fireEvent.click(screen.getByTestId("dialog-opener"));
      await waitFor(() => expect(content()).toBeTruthy());
      const footer = content()!.querySelector('[data-slot="dialog-footer"]')!;
      const found = [
        footer.getAttribute("data-layout"),
        content()!.getAttribute("data-scroll-edge"),
      ];
      cleanup();
      return found;
    };
    expect(await looks({})).toEqual(["inline", "fade"]);
    const app = { overlayActions: "stacked", overlayScrollEdge: "line" } as const;
    expect(await looks(app)).toEqual(["stacked", "line"]);
    expect(await looks(app, { scrollEdge: "both" })).toEqual(["stacked", "both"]);
  });

  it("never docks under kiosk density", async () => {
    render(Harness, { props: { content: { density: "kiosk", presentation: "docked" } } });
    await fireEvent.click(screen.getByTestId("dialog-opener"));
    await waitFor(() => expect(content()).toBeTruthy());
    expect(content()!.getAttribute("data-presentation")).toBe("centered");
  });

  it("loads the overlay foundation's CSS itself, so the dialog entry alone gets it", () => {
    const source = readFileSync(join(__dirname, "dialog-content.svelte"), "utf8");
    expect(source).toMatch(/import "\.\.\/overlay\/overlay\.css";/);
  });

  it("blurs no scrim under kiosk density", () => {
    const css = readFileSync(
      join(__dirname, "../overlay/overlay.css"),
      "utf8",
    );
    expect(css).toMatch(
      /\[data-aurora-density="kiosk"\] \[data-overlay-scrim\][^{]*\{\s*backdrop-filter: none;/,
    );
  });

  it("flashes a refusal under reduced motion with a shadow, which the pinned outline cannot hide", () => {
    const css = readFileSync(join(__dirname, "../overlay/overlay.css"), "utf8");
    const flash = css.match(/@keyframes au-overlay-refuse-flash \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(flash).toMatch(/box-shadow: inset 0 0 0 1px var\(--au-focus-ring\)/);
    // Content pins `outline` with !important; an animated outline never shows.
    expect(flash).not.toMatch(/outline/);
    const source = readFileSync(join(__dirname, "dialog-content.svelte"), "utf8");
    expect(source).toContain("outline-transparent!");
  });
});
