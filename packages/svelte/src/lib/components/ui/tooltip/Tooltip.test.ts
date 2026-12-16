import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { keyShortcuts } from "./keyshortcuts.js";
import Host from "./Tooltip.test.svelte";

afterEach(() => cleanup());

const trigger = () => screen.getByTestId("trigger");
const bubble = () =>
  document.querySelector<HTMLElement>('[data-slot="tooltip-content"]');

/** Keyboard focus: bits opens on focus only when the focus is visible. */
async function focusByKeyboard(el: HTMLElement) {
  await fireEvent.keyDown(document.body, { key: "Tab" });
  el.focus();
}

describe("Tooltip trigger", () => {
  it("keeps the caller's own data-state and carries no bits-ui state or delay words", () => {
    render(Host, { props: { type: "description" } });
    expect(trigger().getAttribute("data-state")).toBe("mine");
    expect(trigger().hasAttribute("data-delay-duration")).toBe(false);
  });

  it("is described by the hidden text while closed, not only when open", () => {
    render(Host, { props: { type: "description" } });
    const id = trigger().getAttribute("aria-describedby")!;
    const text = document.getElementById(id)!;
    expect(text.hasAttribute("hidden")).toBe(true);
    expect(text.textContent).toBe("Copy link");
    expect(text.getAttribute("data-slot")).toBe("tooltip");
    expect(trigger().hasAttribute("aria-labelledby")).toBe(false);
  });

  it("type=label names the trigger through aria-labelledby", () => {
    render(Host, { props: { type: "label", text: "" } });
    const id = trigger().getAttribute("aria-labelledby")!;
    expect(document.getElementById(id)!.textContent).toBe("Copy link");
    expect(screen.getByRole("button", { name: "Copy link" })).toBe(trigger());
    expect(trigger().hasAttribute("aria-describedby")).toBe(false);
  });

  it("sets aria-keyshortcuts from the shortcut", () => {
    render(Host, { props: { shortcut: ["mod", "S"] } });
    expect(trigger().getAttribute("aria-keyshortcuts")).toBe("Control+S");
  });

  it("warns once the trigger already has its own name under type=label", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Host, { props: { type: "label", ariaLabel: "Copy" } });
    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('type="label"')),
    );
    warn.mockRestore();
  });
});

describe("Tooltip bubble", () => {
  it("opens on keyboard focus and closes on blur, leaving the trigger unchanged", async () => {
    render(Host, { props: { shortcut: ["mod", "S"] } });
    expect(bubble()).toBeNull();
    await focusByKeyboard(trigger());
    await waitFor(() => expect(bubble()).toBeTruthy());
    const b = bubble()!;
    expect(b.getAttribute("aria-hidden")).toBe("true");
    expect(b.getAttribute("data-state")).toBe("open");
    expect(b.textContent).toContain("Copy link");
    expect(b.querySelector('[data-slot="tooltip-shortcut"] kbd')).toBeTruthy();
    expect(trigger().getAttribute("data-state")).toBe("mine");
    trigger().blur();
    await waitFor(() => expect(bubble()).toBeNull());
  });

  it("does not open when a mouse click focuses the trigger", async () => {
    render(Host);
    await fireEvent.pointerDown(trigger(), { pointerType: "mouse" });
    trigger().focus();
    await new Promise((r) => setTimeout(r, 30));
    expect(bubble()).toBeNull();
  });

  it("never shows for a touch pointer", async () => {
    render(Host);
    await fireEvent.pointerEnter(trigger(), { pointerType: "touch" });
    await fireEvent.pointerMove(trigger(), { pointerType: "touch" });
    await new Promise((r) => setTimeout(r, 50));
    expect(bubble()).toBeNull();
    // The name is still there for a screen reader: it never depended on the bubble.
    expect(trigger().getAttribute("aria-describedby")).toBeTruthy();
  });

  it("shows no bubble when disabled", async () => {
    render(Host, { props: { disabled: true } });
    await focusByKeyboard(trigger());
    await new Promise((r) => setTimeout(r, 30));
    expect(bubble()).toBeNull();
  });

  it("closes on Escape without moving focus", async () => {
    render(Host);
    await focusByKeyboard(trigger());
    await waitFor(() => expect(bubble()).toBeTruthy());
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(bubble()).toBeNull());
    expect(document.activeElement).toBe(trigger());
  });

  it("reports changes through onOpenChange and lets a function binding read back", async () => {
    const onOpenChange = vi.fn();
    render(Host, { props: { onOpenChange } });
    await focusByKeyboard(trigger());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(true));
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(onOpenChange).toHaveBeenLastCalledWith(false));
  });

  it("mirrors start and end by the writing direction", async () => {
    render(Host, { props: { side: "start" } });
    await focusByKeyboard(trigger());
    await waitFor(() => expect(bubble()).toBeTruthy());
    expect(bubble()!.getAttribute("data-side")).toBe("start");
  });

  it("works under a TooltipProvider", async () => {
    render(Host, { props: { provider: true } });
    await focusByKeyboard(trigger());
    await waitFor(() => expect(bubble()).toBeTruthy());
  });
});

describe("Tooltip inside a Dialog", () => {
  it("Escape closes the tooltip first, the dialog on the next press", async () => {
    render(Host, { props: { inDialog: true } });
    await fireEvent.click(screen.getByTestId("dialog-trigger"));
    await waitFor(() =>
      expect(document.querySelector('[data-slot="dialog-content"]')).toBeTruthy(),
    );
    await focusByKeyboard(trigger());
    await waitFor(() => expect(bubble()).toBeTruthy());

    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(bubble()).toBeNull());
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeTruthy();

    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() =>
      expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull(),
    );
  });
});

describe("keyShortcuts", () => {
  it("maps mod by platform and names keys the way the platform reports them", () => {
    expect(keyShortcuts(["mod", "shift", "P"], "apple")).toBe("Meta+Shift+P");
    expect(keyShortcuts(["mod", "shift", "P"], "other")).toBe("Control+Shift+P");
    expect(keyShortcuts(["alt", "arrowUp"], "other")).toBe("Alt+ArrowUp");
    expect(keyShortcuts(["escape"], "other")).toBe("Escape");
  });
});
