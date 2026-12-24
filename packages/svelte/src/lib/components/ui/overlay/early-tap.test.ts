/**
 * A tap beside a surface while the page is busy: the finger is down and up
 * again within one task, before bits-ui listens for the click.
 */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DialogHost from "../dialog/dialog.test.svelte";
import PopoverHost from "../popover/popover.test.svelte";
import SheetHost from "../sheet/sheet.test.svelte";
import { resetPresentationQueries } from "./presentation.svelte.js";

vi.mock("../../../a11y/announce.js", () => ({ announce: () => {} }));

beforeEach(() => resetPresentationQueries());
afterEach(cleanup);

const settle = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const find = (selector: string) => document.querySelector<HTMLElement>(selector);

/** Each tap at a place of its own: at once at the same place is a double tap. */
let y = 500;
function press(el: Element) {
  const at = { bubbles: true, cancelable: true, clientX: 600, clientY: (y += 100) };
  el.dispatchEvent(new PointerEvent("pointerdown", { ...at, pointerType: "touch" }));
  return () => {
    el.dispatchEvent(new PointerEvent("pointerup", { ...at, pointerType: "touch" }));
    el.dispatchEvent(new MouseEvent("click", { ...at, detail: 1 }));
  };
}
const tap = (el: Element) => press(el)();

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

describe.each(SURFACES)("$name", ({ host, opener, surface, beside }) => {
  async function open(content: Record<string, unknown> = {}) {
    const onOpenChange = vi.fn();
    const onDismiss = vi.fn();
    render(host as typeof DialogHost, { props: { onOpenChange, content: { onDismiss, ...content } } });
    await fireEvent.click(find(opener)!);
    await waitFor(() => expect(find(surface)).toBeTruthy());
    // bits-ui listens for a press outside a moment after it opens.
    await settle();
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

it("a tap beside two surfaces closes the upper one only", async () => {
  render(DialogHost, { props: { nested: true } });
  await fireEvent.click(find('[data-testid="dialog-opener"]')!);
  await waitFor(() => expect(find('[data-slot="dialog-content"]')).toBeTruthy());
  await fireEvent.click(find('[data-testid="open-inner"]')!);
  const dialogs = () => document.querySelectorAll('[data-slot="dialog-content"]');
  await waitFor(() => expect(dialogs()).toHaveLength(2));
  await settle();
  tap(find('[data-slot="dialog-overlay"]')!);
  await waitFor(() => expect(dialogs()).toHaveLength(1));
  await settle();
  expect(dialogs()).toHaveLength(1);
});
