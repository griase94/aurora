import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { smartSubmitGuard } from "../smart-field/submit-guard.js";
import type { FileFieldProps } from "./index.js";
import Bound from "./FileFieldBound.test.svelte";
import Harness from "./FileField.test.svelte";

const announce = vi.hoisted(() => vi.fn());
vi.mock("../../../a11y/announce", () => ({ announce }));

const pdf = (name = "receipt-march.pdf", bytes = 5) => new File(["x".repeat(bytes)], name, { type: "application/pdf" });
const text = () => new File(["hello"], "notes.txt", { type: "text/plain" });
const STORED = { name: "ferry-ticket.pdf", size: 184_320 };

type Props = FileFieldProps & { around?: "group" | "field" | "none"; error?: string };
function setup(props: Props = {}) {
  const onValueChange = vi.fn();
  const view = render(Harness, { props: { accept: "application/pdf", onValueChange, ...props } });
  const form = view.container.querySelector("form")!;
  const input = view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  const root = view.container.querySelector<HTMLElement>('[data-slot="file-field"]')!;
  const frame = view.container.querySelector<HTMLElement>('[data-slot="file-field-frame"]')!;
  return { ...view, form, input, root, frame, onValueChange, state: () => root.dataset["state"] };
}

/** The native picker's answer: the browser fills the input, then says so. */
async function pick(input: HTMLInputElement, ...files: File[]) {
  const list = new DataTransfer();
  for (const f of files) list.items.add(f);
  input.files = list.files;
  await fireEvent.input(input);
  await fireEvent.change(input);
}
async function drop(frame: HTMLElement, ...files: File[]) {
  const dataTransfer = { types: ["Files"], files, items: [], dropEffect: "none" };
  await fireEvent.dragEnter(frame, { dataTransfer });
  return fireEvent.drop(frame, { dataTransfer });
}
/** What the field's description says, as a screen reader joins it. */
const described = (el: Element) =>
  (el.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
    .join(" ");
const held = (input: HTMLInputElement) => [...(input.files ?? [])].map((f) => f.name);

beforeAll(() => {
  URL.createObjectURL ??= () => "blob:x";
  URL.revokeObjectURL ??= () => {};
});
beforeEach(() => announce.mockClear());
afterEach(() => cleanup());

describe("FileField: one native input", () => {
  it("takes the native attributes, the label and what fits as its description", () => {
    const { input } = setup({ required: true, maxBytes: 10 * 1024 * 1024 });
    expect(screen.getByLabelText("Receipt")).toBe(input);
    expect(input.name).toBe("receipt");
    expect(input.required).toBe(true);
    expect(input.accept).toBe("application/pdf");
    expect(described(input)).toContain("A PDF");
    expect(described(input)).toContain("PDF, up to 10 MB");
  });

  it("joins a Field: its name, required and error", () => {
    const { input, root } = setup({ around: "field", error: "Not readable." });
    expect(screen.getByLabelText("Receipt")).toBe(input);
    expect(input.name).toBe("receipt");
    expect(input.required).toBe(true);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(root.dataset["invalid"]).toBe("");
    expect(described(input)).toContain("Not readable.");
  });

  it("keeps the same input from empty to filled, and offers its two acts by name", async () => {
    const { input, container, onValueChange, state } = setup();
    expect(state()).toBe("empty");
    const file = pdf();
    await pick(input, file);
    expect(state()).toBe("filled");
    expect(container.querySelector('input[type="file"]')).toBe(input);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(file);
    screen.getByRole("button", { name: "Replace receipt-march.pdf" });
    screen.getByRole("button", { name: "Remove receipt-march.pdf" });
    expect(announce).toHaveBeenCalledExactlyOnceWith("receipt-march.pdf chosen", expect.anything());
  });

  it("says why a form waits for a required file, and stops asking once there is one", async () => {
    const { input } = setup({ required: true });
    await tick();
    expect(input.validationMessage).toBe("Choose a file.");
    await pick(input, pdf());
    expect(input.validationMessage).toBe("");
  });

  it("the submit guard says its sentence in the group and focuses the input", async () => {
    const { form, input } = setup({ required: true });
    smartSubmitGuard(form);
    await fireEvent.submit(form);
    expect(document.activeElement).toBe(input);
    expect(described(input)).toContain("Choose a file.");
  });

  it("shows a file the caller sets, puts it into the input, and calls nobody", async () => {
    const { input, rerender, onValueChange, state } = setup();
    await rerender({ value: pdf("set.pdf") });
    expect(state()).toBe("filled");
    expect(held(input)).toEqual(["set.pdf"]);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("FileField: a file that does not fit", () => {
  it("wrong type, too large and empty have a sentence each, in the field's error place", async () => {
    const { input, onValueChange, state } = setup({ maxBytes: 1024 });
    await pick(input, text());
    expect(state()).toBe("refused");
    expect(described(input)).toContain("notes.txt is of another type. This field takes: PDF.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    await pick(input, pdf("big.pdf", 2000));
    expect(described(input)).toContain("big.pdf is too large. Choose a file up to 1 kB.");
    await pick(input, pdf("none.pdf", 0));
    expect(described(input)).toContain("none.pdf is empty or cannot be read.");
    expect(held(input)).toEqual([]);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(announce).toHaveBeenCalledTimes(3);
  });

  it("never replaces the accepted file, tells the form nothing, and says the file stays", async () => {
    const { input, form, state } = setup();
    await pick(input, pdf());
    const heard = vi.fn();
    form.addEventListener("change", heard);
    await pick(input, text());
    expect(state()).toBe("refused");
    expect(held(input)).toEqual(["receipt-march.pdf"]);
    expect(described(input)).toContain("receipt-march.pdf stays.");
    expect(heard).not.toHaveBeenCalled();
    await pick(input, pdf("april.pdf"));
    expect(state()).toBe("filled");
    expect(described(input)).not.toContain("stays");
    expect(input.getAttribute("aria-invalid")).toBeNull();
  });

  it("keeps the file when a browser empties the input on a cancelled picker", async () => {
    const { input, onValueChange } = setup();
    await pick(input, pdf());
    await pick(input);
    expect(held(input)).toEqual(["receipt-march.pdf"]);
    expect(onValueChange).toHaveBeenCalledOnce();
  });

  it("alone, without a field around it, says it itself", async () => {
    const { input } = setup({ around: "none" });
    await pick(input, text());
    expect(described(input)).toContain("notes.txt is of another type");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("a caller's binding may refuse the file", async () => {
    const { container } = render(Bound);
    const field = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    await pick(field, pdf());
    expect(held(field)).toEqual([]);
    expect(container.querySelector('[data-slot="file-field"]')!.getAttribute("data-state")).toBe("empty");
  });
});

describe("FileField: a drop", () => {
  it("takes one file, for the form too", async () => {
    const { frame, form, input, state } = setup();
    const heard = vi.fn();
    form.addEventListener("change", heard);
    await drop(frame, pdf());
    await waitFor(() => expect(heard).toHaveBeenCalledOnce());
    expect(state()).toBe("filled");
    expect(held(input)).toEqual(["receipt-march.pdf"]);
  });

  it("says so when there are more", async () => {
    const { frame, input, state } = setup();
    await drop(frame, pdf(), pdf("april.pdf"));
    expect(state()).toBe("refused");
    expect(held(input)).toEqual([]);
    expect(described(input)).toContain("You dropped 2 files. This field takes one.");
  });

  it("lights up only for files, and not while disabled or read-only", async () => {
    const { frame, state, rerender } = setup();
    await fireEvent.dragEnter(frame, { dataTransfer: { types: ["text/plain"] } });
    expect(state()).toBe("empty");
    await fireEvent.dragEnter(frame, { dataTransfer: { types: ["Files"] } });
    expect(state()).toBe("over");
    await fireEvent.dragLeave(frame);
    expect(state()).toBe("empty");
    for (const off of [{ disabled: true }, { disabled: false, readonly: true }]) {
      await rerender(off);
      await drop(frame, pdf());
      expect(state()).toBe("empty");
    }
  });
});

describe("FileField: prepare", () => {
  /** A `prepare` the test finishes. */
  function gate() {
    const calls: { file: File; o: Parameters<NonNullable<FileFieldProps["prepare"]>>[1]; done: (f: File) => void; fail: (e: unknown) => void }[] = [];
    const prepare: FileFieldProps["prepare"] = (file, o) =>
      new Promise((done, fail) => calls.push({ file, o, done, fail }));
    return { calls, prepare };
  }

  it("shows the share, holds the form, and posts the prepared file", async () => {
    const { calls, prepare } = gate();
    const { input, form, state, onValueChange } = setup({ prepare, maxBytes: 1024 });
    const heard = vi.fn();
    form.addEventListener("change", heard);
    await pick(input, pdf("big.pdf", 2000)); // the limit is the prepared file's
    expect(state()).toBe("busy");
    expect(held(input)).toEqual([]);
    expect(input.validationMessage).toBe("Wait until the file is ready, or cancel it.");
    calls[0]!.o.progress(0.4);
    await tick();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("40");
    screen.getByText("Preparing… 40%");
    const small = pdf("big.pdf", 10);
    calls[0]!.done(small);
    await waitFor(() => expect(state()).toBe("filled"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(small);
    expect(input.files![0]!.size).toBe(10);
    expect(input.validationMessage).toBe("");
    expect(heard).toHaveBeenCalledOnce();
  });

  it("cancel aborts it, keeps the earlier file, and a late answer changes nothing", async () => {
    const { calls, prepare } = gate();
    const { input, state, onValueChange } = setup({ prepare, value: pdf("before.pdf") });
    await pick(input, pdf());
    const cancel = screen.getByRole("button", { name: "Cancel receipt-march.pdf" });
    cancel.focus();
    await fireEvent.click(cancel);
    expect(calls[0]!.o.signal.aborted).toBe(true);
    expect(state()).toBe("filled");
    await waitFor(() => expect(document.activeElement).toBe(input));
    calls[0]!.done(pdf());
    await new Promise((r) => setTimeout(r));
    expect(held(input)).toEqual(["before.pdf"]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("another file aborts the first one; leaving the page aborts too", async () => {
    const { calls, prepare } = gate();
    const { input, unmount } = setup({ prepare });
    await pick(input, pdf("one.pdf"));
    await pick(input, pdf("two.pdf"));
    expect(calls[0]!.o.signal.aborted).toBe(true);
    expect(calls[1]!.o.signal.aborted).toBe(false);
    unmount();
    expect(calls[1]!.o.signal.aborted).toBe(true);
  });

  it("a failure is a refusal: the caller words it by what was thrown", async () => {
    const { calls, prepare } = gate();
    const { input, state } = setup({
      prepare,
      messages: { failed: ({ name, error }) => `${name}: ${(error as Error).message}` },
    });
    await pick(input, pdf());
    calls[0]!.fail(new Error("four pages"));
    await waitFor(() => expect(state()).toBe("refused"));
    expect(described(input)).toContain("receipt-march.pdf: four pages");
  });
});

describe("FileField: a stored file", () => {
  it("answers a required field, is described, and links to itself", async () => {
    const { input, state } = setup({ required: true, stored: { ...STORED, href: "/files/1" } });
    await tick();
    expect(state()).toBe("filled");
    expect(input.required).toBe(false);
    expect(input.validationMessage).toBe("");
    expect(described(input)).toContain("ferry-ticket.pdf, 180 kB · PDF");
    const link = screen.getByRole("link", { name: "Open ferry-ticket.pdf in a new tab" });
    expect(link.getAttribute("href")).toBe("/files/1");
  });

  it("comes back when the file that replaced it is removed; removing it says so once", async () => {
    const onStoredChange = vi.fn();
    const { input, state, onValueChange } = setup({ stored: STORED, onStoredChange });
    await pick(input, pdf());
    await fireEvent.click(screen.getByRole("button", { name: "Remove receipt-march.pdf" }));
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    expect(onStoredChange).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    expect(onStoredChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(state()).toBe("empty");
    expect(document.activeElement).toBe(input);
  });
});

describe("FileField: letting go", () => {
  it("remove empties the input, tells the form, and gives the focus back", async () => {
    const { input, form, onValueChange, state } = setup();
    await pick(input, pdf());
    const heard = vi.fn();
    form.addEventListener("change", heard);
    await fireEvent.click(screen.getByRole("button", { name: "Remove receipt-march.pdf" }));
    expect(state()).toBe("empty");
    expect(input.files).toHaveLength(0);
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    expect(heard).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(input);
  });

  it("a reset brings the first state back: the stored file, no sentence, no work", async () => {
    let signal: AbortSignal | undefined;
    const { input, form, state } = setup({
      stored: STORED,
      prepare: (_f, o) => {
        signal = o.signal;
        return new Promise(() => {});
      },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    await pick(input, text());
    expect(state()).toBe("refused");
    await pick(input, pdf());
    expect(state()).toBe("busy");
    form.reset();
    await waitFor(() => expect(state()).toBe("filled"));
    expect(signal!.aborted).toBe(true);
    screen.getByRole("button", { name: "Remove ferry-ticket.pdf" });
    expect(described(input)).not.toContain("another type");
  });

  it("a reset empties a field that was empty", async () => {
    const { input, form, state } = setup();
    await pick(input, pdf());
    form.reset();
    await waitFor(() => expect(state()).toBe("empty"));
    expect(input.files).toHaveLength(0);
  });
});

describe("FileField: closed", () => {
  it("read-only shows the file and no act, opens no picker, and never stops a form", async () => {
    const { input, container } = setup({ readonly: true, required: true, stored: STORED });
    await tick();
    expect(container.querySelector('[data-slot="file-field-actions"]')).toBeNull();
    expect(container.querySelector('[data-slot="file-field-name"]')!.textContent).toBe("ferry-ticket.pdf");
    expect(described(input)).toContain("Read only");
    expect(input.hasAttribute("readonly")).toBe(false);
    expect(input.required).toBe(false);
    const press = new MouseEvent("click", { bubbles: true, cancelable: true });
    input.dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
  });

  it("disabled disables the input and offers nothing", () => {
    const { input, container } = setup({ disabled: true, stored: STORED });
    expect(input.disabled).toBe(true);
    expect(container.querySelector('[data-slot="file-field-actions"]')).toBeNull();
  });
});

describe("FileField: the camera", () => {
  it("points the one input at the camera for that press only", async () => {
    vi.useFakeTimers();
    const { input } = setup({ capture: true, accept: "image/*,application/pdf" });
    const asked: (string | null)[] = [];
    input.addEventListener("click", (e) => {
      e.preventDefault();
      asked.push(input.getAttribute("capture"), input.accept);
    });
    await fireEvent.click(screen.getAllByRole("button", { name: "Take a photo" })[0]!);
    expect(asked).toEqual(["environment", "image/*"]);
    vi.runAllTimers();
    expect(input.hasAttribute("capture")).toBe(false);
    expect(input.accept).toBe("image/*,application/pdf");
    vi.useRealTimers();
  });
});
