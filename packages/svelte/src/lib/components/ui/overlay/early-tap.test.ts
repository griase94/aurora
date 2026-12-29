/**
 * A press beside a surface that bits-ui does not hear: down and up again
 * within one task, before it listens for the click, or so soon after the
 * opening that it does not listen at all.
 */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DialogHost from "../dialog/dialog.test.svelte";
import PopoverHost from "../popover/popover.test.svelte";
import PopoverInDialogHost from "../popover/popover-in-dialog.test.svelte";
import SheetHost from "../sheet/sheet.test.svelte";
import { resetPresentationQueries } from "./presentation.svelte.js";

vi.mock("../../../a11y/announce.js", () => ({ announce: () => {} }));

beforeEach(() => resetPresentationQueries());
afterEach(cleanup);

const settle = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const find = (selector: string) => document.querySelector<HTMLElement>(selector);

/** Each tap at a place of its own: at once at the same place is a double tap. */
let y = 500;
function press(el: Element, pointerType = "touch") {
  const at = { bubbles: true, cancelable: true, clientX: 600, clientY: (y += 100) };
  el.dispatchEvent(new PointerEvent("pointerdown", { ...at, pointerType }));
  return () => {
    el.dispatchEvent(new PointerEvent("pointerup", { ...at, pointerType }));
    return el.dispatchEvent(clickOn(el, at));
  };
}
/** A click with the path it set out on: the DOM of these tests walks it anew at each question. */
function clickOn(el: Element, at: MouseEventInit): MouseEvent {
  const click = new MouseEvent("click", { ...at, detail: 1 });
  const path: EventTarget[] = [];
  for (let node: Node | null = el; node; node = node.parentNode) path.push(node);
  click.composedPath = () => [...path, window];
  return click;
}
const tap = (el: Element, pointerType?: string) => press(el, pointerType)();

const SURFACES = [
  {
    name: "Dialog",
    host: DialogHost,
    opener: '[data-testid="dialog-opener"]',
    surface: '[data-slot="dialog-content"]',
    beside: () => find('[data-slot="dialog-overlay"]')!,
  },
  {
    name: "Sheet",
    host: SheetHost,
    opener: '[data-testid="sheet-opener"]',
    surface: '[data-slot="sheet-content"]',
    beside: () => find('[data-slot="sheet-overlay"]')!,
  },
  {
    name: "Popover",
    host: PopoverHost,
    opener: '[data-slot="popover-trigger"]',
    surface: "[data-popover-content]",
    beside: () => document.body,
  },
];

/** Mouse and finger, once the upper surface stands and while bits-ui does not know it yet. */
const MOMENTS = [
  { pointerType: "touch", wait: 40 },
  { pointerType: "touch", wait: 0 },
  { pointerType: "mouse", wait: 40 },
  { pointerType: "mouse", wait: 0 },
];

describe.each(SURFACES)("$name", ({ host, opener, surface, beside }) => {
  async function open(content: Record<string, unknown> = {}, wait = 40) {
    const onOpenChange = vi.fn();
    const onDismiss = vi.fn();
    render(host as typeof DialogHost, { props: { onOpenChange, content: { onDismiss, ...content } } });
    await fireEvent.click(find(opener)!);
    await waitFor(() => expect(find(surface)).toBeTruthy());
    // bits-ui listens for a press outside a moment after it opens.
    if (wait) await settle(wait);
    onOpenChange.mockClear();
    return { onOpenChange, onDismiss };
  }

  it("closes once, for the reason a tap outside has", async () => {
    const { onOpenChange, onDismiss } = await open();
    tap(beside());
    await waitFor(() => expect(find(surface)).toBeNull());
    await settle();
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(onDismiss.mock.calls).toEqual([[{ reason: "outside" }]]);
  });

  // Until some 25 ms after the opening bits-ui loses every press but a lucky one.
  describe.each([0, 1, 5, 10, 15, 20, 25])("%i ms after it opened", (wait) => {
    it.each(["mouse", "touch"])("closes once on a press beside it (%s)", async (pointerType) => {
      const { onOpenChange, onDismiss } = await open({}, wait);
      tap(beside(), pointerType);
      await waitFor(() => expect(find(surface)).toBeNull());
      await settle();
      expect(onOpenChange.mock.calls).toEqual([[false]]);
      expect(onDismiss.mock.calls).toEqual([[{ reason: "outside" }]]);
    });
  });

  it.each([0, 30])("asks once per mouse press, too (released after %i ms)", async (held) => {
    const onInteractOutside = vi.fn((e: Event) => e.preventDefault());
    const { onDismiss } = await open({ onInteractOutside });
    const lift = press(beside(), "mouse");
    if (held) await settle(held);
    lift();
    await settle();
    expect(onInteractOutside).toHaveBeenCalledTimes(1);
    expect(find(surface)).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("stays on the right button of a mouse", async () => {
    const { onDismiss } = await open();
    const at = { bubbles: true, clientX: 600, clientY: (y += 100), button: 2, pointerType: "mouse" };
    beside().dispatchEvent(new PointerEvent("pointerdown", at));
    beside().dispatchEvent(new PointerEvent("pointerup", at));
    await settle();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(find(surface)).toBeTruthy();
  });

  it("closes once where bits-ui was in time", async () => {
    const { onOpenChange, onDismiss } = await open();
    const lift = press(beside());
    await settle(30);
    lift();
    await waitFor(() => expect(find(surface)).toBeNull());
    await settle();
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(onDismiss.mock.calls).toEqual([[{ reason: "outside" }]]);
  });

  it("asks once per tap, and stays when the answer is no", async () => {
    const onInteractOutside = vi.fn((e: Event) => e.preventDefault());
    const { onDismiss } = await open({ onInteractOutside });
    tap(beside());
    expect(onInteractOutside).toHaveBeenCalledTimes(1);
    await settle();
    expect(find(surface)).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("takes the next tap, in the surface, for what it is after one that did not close it", async () => {
    const onInteractOutside = vi.fn((e: Event) => e.preventDefault());
    const { onOpenChange } = await open({ onInteractOutside });
    tap(beside());
    // Now bits-ui listens for a click, and hears the one in the surface.
    await settle();
    onInteractOutside.mockReset();
    const control = document.createElement("button");
    find(surface)!.append(control);
    // It is gone by the time the document hears of its click.
    control.addEventListener("click", () => control.remove());
    tap(control);
    await settle();
    expect(control.isConnected).toBe(false);
    expect(onInteractOutside).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(find(surface)).toBeTruthy();
  });

  it.each(["touch", "mouse"])("asks once when it opens a question: the answer to it is no second press beside (%s)", async (pointerType) => {
    let asked: { unmount: () => void } | undefined;
    const onInteractOutside = vi.fn((e: Event) => {
      e.preventDefault();
      if (onInteractOutside.mock.calls.length === 1) asked = render(DialogHost, { props: { open: true } });
    });
    await open({ onInteractOutside });
    const below = find(surface)!;
    tap(beside());
    const question = () => [...document.querySelectorAll('[data-slot="dialog-content"]')].find((node) => node !== below);
    await waitFor(() => expect(question()).toBeTruthy());
    // bits-ui came too late for that click, and waits for the next one.
    await settle();
    tap(question()!, pointerType);
    await settle();
    expect(onInteractOutside).toHaveBeenCalledTimes(1);
    expect(below.isConnected).toBe(true);
    // With the question gone, a new press beside asks again.
    asked!.unmount();
    await waitFor(() => expect(question()).toBeUndefined());
    await settle();
    tap(beside());
    await waitFor(() => expect(onInteractOutside).toHaveBeenCalledTimes(2));
    expect(below.isConnected).toBe(true);
  });

  it.each([0, 30])("stays on a tap on a toast, whose act is not cancelled (the finger lifts after %i ms)", async (held) => {
    const { onOpenChange } = await open();
    const toaster = document.createElement("section");
    toaster.dataset["slot"] = "toaster";
    const undo = toaster.appendChild(document.createElement("button"));
    document.body.append(toaster);
    const lift = press(undo);
    if (held) await settle(held);
    // False for a click somebody has cancelled: a link would lead nowhere then.
    expect(lift()).toBe(true);
    await settle();
    toaster.remove();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(find(surface)).toBeTruthy();
  });

  it("stays on a tap in it, on a scroll that began beside it, and on a click without a finger", async () => {
    const { onDismiss } = await open();
    tap(find(surface)!);
    press(beside());
    document.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true }));
    beside().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX: 600, clientY: 90 }));
    press(beside());
    beside().click();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(find(surface)).toBeTruthy();
  });
});

it.each([{ content: { dismissible: false } }, { content: { pending: true } }, { alert: true }, { keep: true }])(
  "a dialog that does not close on a press outside stays: %j",
  async (props) => {
    render(DialogHost, { props });
    await fireEvent.click(find('[data-testid="dialog-opener"]')!);
    await waitFor(() => expect(find('[data-slot="dialog-content"]')).toBeTruthy());
    await settle();
    tap(find('[data-slot="dialog-overlay"]')!);
    await settle();
    expect(find('[data-slot="dialog-content"]')!.dataset["state"]).toBe("open");
  },
);

it.each([0, 30])("a tap beside a dialog that stays keeps its own effect (the finger lifts after %i ms)", async (held) => {
  render(DialogHost, { props: { content: { interactOutsideBehavior: "ignore" } } });
  await fireEvent.click(find('[data-testid="dialog-opener"]')!);
  await waitFor(() => expect(find('[data-slot="dialog-content"]')).toBeTruthy());
  await settle();
  const link = document.body.appendChild(document.createElement("a"));
  const lift = press(link);
  if (held) await settle(held);
  expect(lift()).toBe(true);
  await settle();
  link.remove();
  expect(find('[data-slot="dialog-content"]')).toBeTruthy();
});

it.each(["mouse", "touch"])("a popover that ignores a press outside stays, however early it comes (%s)", async (pointerType) => {
  const onOpenChange = vi.fn();
  render(PopoverHost, { props: { onOpenChange, content: { interactOutsideBehavior: "ignore" } } });
  await fireEvent.click(find('[data-slot="popover-trigger"]')!);
  await waitFor(() => expect(find("[data-popover-content]")).toBeTruthy());
  tap(document.body, pointerType);
  await settle();
  tap(document.body, pointerType);
  await settle();
  expect(onOpenChange.mock.calls).toEqual([[true]]);
});

it("a tap on the popover's own trigger is the trigger's: it closes once", async () => {
  const onOpenChange = vi.fn();
  render(PopoverHost, { props: { onOpenChange } });
  const trigger = find('[data-slot="popover-trigger"]')!;
  await fireEvent.click(trigger);
  await waitFor(() => expect(find("[data-popover-content]")).toBeTruthy());
  await settle();
  tap(trigger);
  await waitFor(() => expect(find("[data-popover-content]")).toBeNull());
  await settle();
  expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

it.each(MOMENTS)("a press beside a popover in a dialog closes the popover only: %j", async ({ pointerType, wait }) => {
  const onDialogDismiss = vi.fn();
  render(PopoverInDialogHost, { props: { onDialogDismiss } });
  await waitFor(() => expect(find('[data-slot="popover-trigger"]')).toBeTruthy());
  await settle();
  await fireEvent.click(find('[data-slot="popover-trigger"]')!);
  await waitFor(() => expect(find("[data-popover-content]")).toBeTruthy());
  if (wait) await settle(wait);
  tap(find('[data-slot="dialog-overlay"]')!, pointerType);
  await waitFor(() => expect(find("[data-popover-content]")).toBeNull());
  await settle();
  expect(onDialogDismiss).not.toHaveBeenCalled();
  expect(find('[data-slot="dialog-content"]')).toBeTruthy();
});

it.each(MOMENTS)("a press beside two surfaces closes the upper one only: %j", async ({ pointerType, wait }) => {
  render(DialogHost, { props: { nested: true } });
  await fireEvent.click(find('[data-testid="dialog-opener"]')!);
  await waitFor(() => expect(find('[data-slot="dialog-content"]')).toBeTruthy());
  await settle();
  await fireEvent.click(find('[data-testid="open-inner"]')!);
  const dialogs = () => document.querySelectorAll('[data-slot="dialog-content"]');
  await waitFor(() => expect(dialogs()).toHaveLength(2));
  if (wait) await settle(wait);
  tap(find('[data-slot="dialog-overlay"]')!, pointerType);
  await waitFor(() => expect(dialogs()).toHaveLength(1));
  await settle();
  expect(dialogs()).toHaveLength(1);
});

it("a press made before the surface was there counts for nothing, however late it comes", async () => {
  const onOpenChange = vi.fn();
  const clicked = performance.now();
  render(PopoverHost, { props: { onOpenChange } });
  await fireEvent.click(find('[data-slot="popover-trigger"]')!);
  await waitFor(() => expect(find("[data-popover-content]")).toBeTruthy());
  const at = { bubbles: true, cancelable: true, clientX: 600, clientY: (y += 100), pointerType: "mouse" };
  const down = new PointerEvent("pointerdown", at);
  // The browser's own event, waiting since the page was at work.
  Object.defineProperties(down, { isTrusted: { value: true }, timeStamp: { value: clicked } });
  await settle();
  document.body.dispatchEvent(down);
  document.body.dispatchEvent(clickOn(document.body, at));
  await settle();
  expect(onOpenChange.mock.calls).toEqual([[true]]);
  tap(document.body, "mouse");
  await waitFor(() => expect(find("[data-popover-content]")).toBeNull());
});

it("a press that takes its own target off the page is not one beside", async () => {
  const onOpenChange = vi.fn();
  render(PopoverHost, { props: { onOpenChange } });
  await fireEvent.click(find('[data-slot="popover-trigger"]')!);
  await waitFor(() => expect(find("[data-popover-content]")).toBeTruthy());
  await settle();
  const option = document.body.appendChild(document.createElement("div"));
  option.addEventListener("pointerdown", () => option.remove());
  const at = { bubbles: true, cancelable: true, clientX: 600, clientY: (y += 100), pointerType: "mouse" };
  option.dispatchEvent(new PointerEvent("pointerdown", at));
  document.body.dispatchEvent(clickOn(document.body, at));
  await settle();
  expect(onOpenChange.mock.calls).toEqual([[true]]);
});
