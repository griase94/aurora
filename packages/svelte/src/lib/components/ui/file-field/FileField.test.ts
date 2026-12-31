import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { smartSubmitGuard } from "../smart-field/submit-guard.js";
import type { FileFieldProps, FileFieldVariant } from "./index.js";
import Bound from "./FileFieldBound.test.svelte";
import Harness from "./FileField.test.svelte";
import SavingPage from "./FileFieldPage.test.svelte";

const announce = vi.hoisted(() => vi.fn());
vi.mock("../../../a11y/announce", () => ({ announce }));

const pdf = (name = "receipt-march.pdf", bytes = 5) => new File(["x".repeat(bytes)], name, { type: "application/pdf" });
const text = () => new File(["hello"], "notes.txt", { type: "text/plain" });
const STORED = { name: "ferry-ticket.pdf", size: 184_320 };

type Props = FileFieldProps & { around?: "group" | "field" | "none"; error?: string; app?: FileFieldVariant; words?: string };
function setup(props: Props = {}) {
  const onValueChange = vi.fn();
  const view = render(Harness, { props: { accept: "application/pdf", onValueChange, ...props } });
  const form = view.container.querySelector("form")!;
  const input = view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  const root = view.container.querySelector<HTMLElement>('[data-slot="file-field"]')!;
  const frame = view.container.querySelector<HTMLElement>('[data-slot="file-field-frame"]')!;
  return { ...view, form, input, root, frame, onValueChange, state: () => root.dataset["state"] };
}

type Page = ReturnType<typeof setup>;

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
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("FileField: how it asks for a file", () => {
  const look = (root: HTMLElement) => [root.dataset["variant"], root.dataset["layout"]];

  it("is a drop zone with its words over its buttons, unless the field or the app says quiet", () => {
    expect(look(setup().root)).toEqual(["dropzone", "stack"]);
    cleanup();
    expect(look(setup({ variant: "quiet" }).root)).toEqual(["quiet", "auto"]);
    cleanup();
    expect(look(setup({ app: "quiet" }).root)).toEqual(["quiet", "auto"]);
    cleanup();
    expect(look(setup({ app: "quiet", variant: "dropzone" }).root)).toEqual(["dropzone", "stack"]);
  });

  it("a layout goes with either variant", () => {
    expect(look(setup({ layout: "stage" }).root)).toEqual(["dropzone", "stage"]);
    cleanup();
    expect(look(setup({ layout: "stack", variant: "quiet" }).root)).toEqual(["quiet", "stack"]);
  });
});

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

  it.each(["group", "field"] as const)("asks for a required file in the words of the %s around it", async (around) => {
    const { form, input } = setup({ required: true, around, words: "Add the receipt." });
    await tick();
    expect(input.validationMessage).toBe("Add the receipt.");
    smartSubmitGuard(form);
    await fireEvent.submit(form);
    expect(described(input)).toContain("Add the receipt.");
    expect(described(input)).not.toContain("Choose a file.");
  });

  it.each(["group", "field"] as const)("follows new words of the %s while it is empty", async (around) => {
    const { input, rerender } = setup({ required: true, around, words: "Add the receipt." });
    await tick();
    await rerender({ words: "Ajoutez le reçu." });
    await waitFor(() => expect(input.validationMessage).toBe("Ajoutez le reçu."));
    await rerender({ words: undefined });
    await waitFor(() => expect(input.validationMessage).toBe("Choose a file."));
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

describe("FileField: a group around a file", () => {
  it.each(["group", "field", "none"] as const)("in %s: the buttons stand in a group with the field's name", (around) => {
    const { frame } = setup({ around, stored: STORED });
    expect(screen.getByRole("group", { name: "Receipt" })).toBe(frame);
    expect(frame.hasAttribute("aria-describedby")).toBe(false);
  });

  it.each(["group", "field"] as const)("in %s: the error describes it, and only the error", async (around) => {
    const { frame } = setup({ around, stored: STORED, error: "Not readable." });
    await waitFor(() => expect(described(frame)).toBe("Not readable."));
  });

  it("an empty field is its input alone", () => {
    const { frame } = setup();
    expect(frame.hasAttribute("role")).toBe(false);
    expect(frame.hasAttribute("aria-label")).toBe(false);
  });
});

describe("FileField: a file that does not fit", () => {
  it("a type without a short name is not written out", async () => {
    const { input } = setup({ accept: "application/pdf,application/vnd.example.drawing" });
    await pick(input, text());
    expect(described(input)).toContain("notes.txt is of a type this field does not take.");
    expect(described(input)).not.toContain("vnd.example");
  });

  it.each(["group", "field"] as const)("in %s: the refusal goes before an older error, a newer one before it", async (around) => {
    const { input, frame, form, rerender } = setup({ around, error: "Not readable." });
    expect(described(input)).toContain("Not readable.");
    await drop(frame, text());
    expect(described(input)).toContain("notes.txt is of another type.");
    expect(described(input)).not.toContain("Not readable.");
    expect(form.textContent).not.toContain("Not readable.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    await rerender({ error: "The server is busy." });
    expect(described(input)).toContain("The server is busy.");
    expect(described(input)).not.toContain("another type");
  });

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
    form.addEventListener("input", heard);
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

  it("a file it takes is told once as `input` and once as `change`, with the field in order by then", async () => {
    const { input, form } = setup({ required: true });
    await tick();
    const heard: string[] = [];
    for (const type of ["input", "change"])
      form.addEventListener(type, () => heard.push(`${type}: ${input.validationMessage}`));
    await pick(input, pdf());
    expect(heard).toEqual(["input: ", "change: "]);
    await fireEvent.click(screen.getByRole("button", { name: "Remove receipt-march.pdf" }));
    expect(heard.slice(2)).toEqual(["input: Choose a file.", "change: Choose a file."]);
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

  it("turns a folder away", async () => {
    const { frame, input, state } = setup();
    const dataTransfer = {
      types: ["Files"],
      files: [pdf("holiday")],
      items: [{ webkitGetAsEntry: () => ({ isDirectory: true }) }],
      dropEffect: "none",
    };
    await fireEvent.drop(frame, { dataTransfer });
    expect(state()).toBe("refused");
    expect(described(input)).toContain("holiday is empty or cannot be read.");
  });

  it("goes dark on its own sentence, not between its parts, and after a drag that just ends", async () => {
    const { frame, input, root, state } = setup({ around: "none" });
    await pick(input, text());
    frame.getBoundingClientRect = () => new DOMRect(0, 0, 300, 64);
    const enter = () => fireEvent.dragEnter(frame, { dataTransfer: { types: ["Files"] } });
    const leave = async (init: MouseEventInit) => {
      frame.dispatchEvent(new MouseEvent("dragleave", { bubbles: true, ...init }));
      await tick();
    };
    await enter();
    await leave({ relatedTarget: root.querySelector('[data-slot="file-field-problem"]') });
    expect(state()).toBe("refused");

    vi.useFakeTimers();
    await enter();
    await leave({ relatedTarget: input });
    expect(state()).toBe("over");
    // A browser that names no target: inside, the drag goes on or it does not.
    await leave({ clientX: 100, clientY: 30 });
    await fireEvent.dragOver(frame, { dataTransfer: { types: ["Files"] } });
    vi.runAllTimers();
    await tick();
    expect(state()).toBe("over");
    await leave({ clientX: 100, clientY: 30 });
    expect(state()).toBe("over");
    vi.runAllTimers();
    await tick();
    expect(state()).toBe("refused");
    await enter();
    await leave({ clientX: 400, clientY: 30 });
    expect(state()).toBe("refused");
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

describe("FileField: an `onchange` of the page", () => {
  it("hears a file that was taken and a removal, never a refused one", async () => {
    const heard: string[][] = [];
    const { input } = setup({ onchange: (e) => void heard.push(held(e.currentTarget)) });
    await pick(input, text());
    expect(heard).toEqual([]);
    await pick(input, pdf());
    expect(heard).toEqual([["receipt-march.pdf"]]);
    await fireEvent.click(screen.getByRole("button", { name: "Remove receipt-march.pdf" }));
    expect(heard).toEqual([["receipt-march.pdf"], []]);
  });

  it("hears the prepared file once, not the raw one", async () => {
    const heard: string[][] = [];
    const { input } = setup({ onchange: (e) => void heard.push(held(e.currentTarget)), prepare: async () => pdf("small.pdf") });
    await pick(input, pdf("big.pdf"));
    await waitFor(() => expect(heard).toEqual([["small.pdf"]]));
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

  it("ending it leaves no refusal without its sentence", async () => {
    const { prepare } = gate();
    const { input, frame, state } = setup({ prepare });
    await pick(input, pdf("big.pdf"));
    await drop(frame, pdf("one.pdf"), pdf("two.pdf"));
    await fireEvent.click(screen.getByRole("button", { name: /big\.pdf/ }));
    expect(state()).toBe("empty");
  });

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
    await waitFor(() => expect(heard).toHaveBeenCalledOnce());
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

  it.each(["done", "fail"] as const)("an answer after the field is gone changes nothing: %s", async (end) => {
    const { calls, prepare } = gate();
    const onStoredChange = vi.fn();
    const { input, unmount, onValueChange } = setup({ prepare, onStoredChange });
    await pick(input, pdf());
    announce.mockClear();
    unmount();
    if (end === "done") calls[0]!.done(pdf());
    else calls[0]!.fail(new DOMException("Aborted", "AbortError"));
    await new Promise((r) => setTimeout(r));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(announce).not.toHaveBeenCalled();
  });

  it("what the page writes meanwhile stays: a value, a stored file", async () => {
    const { calls, prepare } = gate();
    const { input, state, rerender, onValueChange } = setup({ prepare, stored: STORED });
    await pick(input, pdf());
    await rerender({ stored: { ...STORED } }); // the same file, built anew
    expect(state()).toBe("busy");
    await rerender({ value: pdf("page.pdf") });
    expect(calls[0]!.o.signal.aborted).toBe(true);
    calls[0]!.done(pdf());
    await new Promise((r) => setTimeout(r));
    expect(held(input)).toEqual(["page.pdf"]);
    expect(onValueChange).not.toHaveBeenCalled();

    await pick(input, pdf("two.pdf"));
    expect(state()).toBe("busy");
    await rerender({ stored: { name: "new.pdf" } });
    expect(calls[1]!.o.signal.aborted).toBe(true);
    expect(state()).toBe("filled");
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

describe("FileField: an older error of the form", () => {
  it.each(["group", "field"] as const)("in a %s it gives way to a refusal, and to the good file after it", async (around) => {
    const { input, rerender } = setup({ around, error: "Not readable." });
    expect(described(input)).toContain("Not readable.");
    await pick(input, text());
    expect(described(input)).not.toContain("Not readable.");
    await pick(input, pdf());
    expect(described(input)).not.toContain("Not readable.");
    expect(input.getAttribute("aria-invalid")).toBeNull();
    // The next word of the server is news.
    await rerender({ error: "Too old." });
    expect(described(input)).toContain("Too old.");
  });
});

describe("FileField: what the page writes after a refusal", () => {
  it.each([
    ["value", { value: pdf("page.pdf") }],
    ["stored", { stored: STORED }],
  ])("%s: the old sentence goes", async (_name, props) => {
    const { input, state, rerender } = setup();
    await pick(input, text());
    expect(state()).toBe("refused");
    await rerender(props);
    await waitFor(() => expect(state()).toBe("filled"));
    expect(described(input)).not.toContain("another type");
    expect(input.getAttribute("aria-invalid")).toBeNull();
  });
});

describe("FileField: a removed stored file", () => {
  it("posts `removedName` until a new file is chosen or a reset brings it back", async () => {
    const onStoredChange = vi.fn();
    const { form, input } = setup({ stored: STORED, removedName: "receiptRemoved", onStoredChange });
    const mark = () => form.querySelector<HTMLInputElement>('input[name="receiptRemoved"]')?.value;
    const seen: (string | undefined)[] = [];
    form.addEventListener("change", () => seen.push(mark()));
    expect(mark()).toBeUndefined();
    await fireEvent.click(screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    expect(mark()).toBe("true");
    await pick(input, pdf());
    expect(mark()).toBeUndefined();
    await fireEvent.click(screen.getByRole("button", { name: "Remove receipt-march.pdf" }));
    expect(seen).toEqual(["true", undefined, "true"]);
    form.reset();
    await waitFor(() => screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    expect(mark()).toBeUndefined();
    expect(onStoredChange).toHaveBeenLastCalledWith(STORED);
    expect(onStoredChange).toHaveBeenCalledTimes(2);
  });

  it("is off with a disabled field, and absent without the prop", async () => {
    const { form, container, rerender } = setup({ stored: STORED });
    await fireEvent.click(screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    expect(container.querySelector('input[type="hidden"]')).toBeNull();
    // `rerender` hands every prop over anew: `stored` too, as the page has it by now.
    await rerender({ stored: null, removedName: "receiptRemoved", disabled: true });
    expect(form.querySelector<HTMLInputElement>('input[name="receiptRemoved"]')!.disabled).toBe(true);
  });

  it("stays removed when the page loads the same data again; the removed object itself takes it back", async () => {
    const { form, state, rerender } = setup({ stored: STORED, removedName: "receiptRemoved" });
    const mark = () => form.querySelector<HTMLInputElement>('input[name="receiptRemoved"]')?.value;
    await fireEvent.click(screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    for (let load = 0; load < 2; load++) {
      await rerender({ stored: { ...STORED } });
      expect(state()).toBe("empty");
      expect(mark()).toBe("true");
    }
    await rerender({ stored: STORED });
    expect(state()).toBe("filled");
    expect(mark()).toBeUndefined();
  });

  it.each([
    ["at once", async (page: Page) => page.rerender({ value: null, stored: { ...STORED } })],
    [
      "one after the other",
      async (page: Page) => {
        await page.rerender({ value: null });
        await page.rerender({ stored: { ...STORED } });
      },
    ],
  ])("the same file, chosen again and saved, is there: the page writes both %s", async (_name, saved) => {
    const page = setup({ stored: STORED, removedName: "receiptRemoved" });
    const mark = () => page.form.querySelector<HTMLInputElement>('input[name="receiptRemoved"]')?.value;
    await fireEvent.click(screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    await pick(page.input, pdf(STORED.name));
    // The same data once more before the save: the new file is still the one shown.
    await page.rerender({ stored: { ...STORED } });
    expect(held(page.input)).toEqual([STORED.name]);
    await saved(page);
    await waitFor(() => expect(page.state()).toBe("filled"));
    expect(held(page.input)).toEqual([]);
    expect(mark()).toBeUndefined();
    // Removed once more, it stays removed as the first time.
    await fireEvent.click(screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    await page.rerender({ stored: { ...STORED } });
    expect([page.state(), mark()]).toEqual(["empty", "true"]);
  });

  it.each([
    ["stored, then value", ["load", "clear"]],
    ["value, then stored", ["clear", "load"]],
    ["stored twice, then value", ["load", "load", "clear"]],
  ] as const)("the same for a page with states of its own: %s", async (_name, steps) => {
    const { container, component } = render(SavingPage, { props: { from: STORED } });
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const root = container.querySelector<HTMLElement>('[data-slot="file-field"]')!;
    await fireEvent.click(screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    await pick(input, pdf(STORED.name));
    for (const step of steps) {
      component[step]();
      await tick();
    }
    expect(root.dataset["state"]).toBe("filled");
    expect(held(input)).toEqual([]);
    expect(container.querySelector('input[name="receiptRemoved"]')).toBeNull();
  });

  it("stays removed when the new file goes again by hand, whatever the page loaded meanwhile", async () => {
    const { form, input, state, rerender } = setup({ stored: STORED, removedName: "receiptRemoved" });
    await fireEvent.click(screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    await pick(input, pdf());
    await rerender({ stored: { ...STORED } });
    await fireEvent.click(screen.getByRole("button", { name: "Remove receipt-march.pdf" }));
    await tick();
    expect(state()).toBe("empty");
    expect(form.querySelector<HTMLInputElement>('input[name="receiptRemoved"]')?.value).toBe("true");
  });

  it("does not come back once the page has written `stored`", async () => {
    const { form, state, rerender } = setup({ stored: STORED });
    await fireEvent.click(screen.getByRole("button", { name: "Remove ferry-ticket.pdf" }));
    await rerender({ stored: { name: "new.pdf" } });
    await rerender({ stored: null });
    expect(state()).toBe("empty");
    form.reset();
    await new Promise((r) => setTimeout(r, 5));
    await tick();
    expect(state()).toBe("empty");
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
    expect(input.tabIndex).toBe(0); // no button and no link: the input is the way in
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
  });

  it("a press on the picker right after it does not open the camera again", async () => {
    vi.useFakeTimers();
    const heard = vi.fn();
    const { input } = setup({
      capture: true,
      accept: "image/*,application/pdf",
      onclickcapture: heard,
    });
    const asked: (string | null)[] = [];
    input.addEventListener("click", (e) => {
      e.preventDefault();
      asked.push(input.getAttribute("capture"), input.accept);
    });
    const camera = screen.getAllByRole("button", { name: "Take a photo" })[0]!;
    // No timer runs in between: a quick tap overtakes it.
    await fireEvent.click(camera);
    await fireEvent.click(input);
    await fireEvent.click(camera);
    expect(asked).toEqual([
      "environment",
      "image/*",
      null,
      "image/*,application/pdf",
      "environment",
      "image/*",
    ]);
    expect(heard).toHaveBeenCalledTimes(3);
  });
});
