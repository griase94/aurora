/**
 * ConfirmDialog: an act that can fail. A synchronous act closes at once, a
 * promise keeps the dialog open and pending until it settles, and a failure
 * stays in the dialog with its reason.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog, type ConfirmDialogProps } from "./index.js";
import ConfirmBound from "../ConfirmBound.test.svelte";
import { confirmMessagesEn } from "../inline-confirm/messages.js";

const reported = vi.fn();
beforeEach(() => vi.stubGlobal("reportError", reported));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  reported.mockClear();
});

const act = () => screen.getByTestId("confirm-dialog-confirm");
const surface = () => screen.queryByTestId("confirm-dialog");
const reason = () => screen.queryByRole("alert");

/** A promise the test settles by hand. */
function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<T>((res, rej) => ([resolve, reject] = [res, rej]));
  return { promise, resolve, reject };
}

function open(props: Partial<ConfirmDialogProps> & Pick<ConfirmDialogProps, "onConfirm">) {
  return render(ConfirmDialog, {
    props: {
      open: true,
      title: "Delete invoice?",
      consequence: "The invoice and its file are gone for good.",
      confirmLabel: "Delete invoice",
      ...props,
    },
  });
}

describe("ConfirmDialog", () => {
  it("opens on the cancel, never on the act", async () => {
    open({ onConfirm: () => {} });
    const cancel = screen.getByRole("button", { name: "Cancel" });
    await waitFor(() => expect(document.activeElement).toBe(cancel));
  });

  it("with a phrase to type it opens on the field, and Enter there confirms nothing yet", async () => {
    const onConfirm = vi.fn();
    open({ requireTyped: "DELETE", onConfirm });
    const field = screen.getByTestId("confirm-dialog-input");
    await waitFor(() => expect(document.activeElement).toBe(field));
    await fireEvent.keyDown(field, { key: "Enter" });
    await fireEvent.click(act());
    expect(onConfirm).not.toHaveBeenCalled();
    expect(surface()).toBeTruthy();
  });

  it("closes at once when the act is synchronous", async () => {
    const onConfirm = vi.fn();
    open({ onConfirm });
    await fireEvent.click(act());
    expect(onConfirm).toHaveBeenCalledOnce();
    await waitFor(() => expect(surface()).toBeNull());
  });

  it("gives the way back a button's look beside a warning's tinted act, and bare text beside a filled one", () => {
    const look = () => screen.getByRole("button", { name: "Cancel" }).getAttribute("data-variant");
    open({ onConfirm: vi.fn(), severity: "warn" });
    expect(look()).toBe("secondary");
    cleanup();
    open({ onConfirm: vi.fn() });
    expect(look()).toBe("ghost");
    cleanup();
    open({ onConfirm: vi.fn(), severity: "warn", confirmVariant: "success" });
    expect(look()).toBe("ghost");
  });

  it("waits for a promise: pending, refusing every way out and a second press, then closed", async () => {
    const work = deferred();
    const onConfirm = vi.fn(() => work.promise);
    open({ onConfirm });
    await fireEvent.click(act());
    await waitFor(() => expect(act().getAttribute("aria-disabled")).toBe("true"));
    await fireEvent.click(act());
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" }).disabled).toBe(true);
    expect(surface()).toBeTruthy();
    expect(onConfirm).toHaveBeenCalledOnce();
    work.resolve();
    await waitFor(() => expect(surface()).toBeNull());
  });

  it("stays open with the reason the act gives, keeps focus on the act, and clears it on the next press", async () => {
    const second = deferred();
    const onConfirm = vi
      .fn()
      .mockResolvedValueOnce({ error: "The invoice was paid meanwhile." })
      .mockReturnValueOnce(second.promise);
    open({ onConfirm });
    act().focus();
    await fireEvent.click(act());
    await waitFor(() => expect(reason()?.textContent?.trim()).toBe("The invoice was paid meanwhile."));
    expect(document.activeElement).toBe(act());
    expect(act().getAttribute("aria-disabled")).toBeNull();
    const described = document.getElementById(act().getAttribute("aria-describedby")!);
    expect(described?.contains(reason())).toBe(true);
    await fireEvent.click(act());
    await waitFor(() => expect(reason()).toBeNull());
    second.resolve();
    await waitFor(() => expect(surface()).toBeNull());
  });

  it.each([
    ["rejects", () => Promise.reject(new Error("ECONNRESET at 10.0.0.1"))],
    [
      "throws",
      () => {
        throw new Error("ECONNRESET at 10.0.0.1");
      },
    ],
  ])("an act that %s shows the pack's words, never the error's, and reports the error", async (_, onConfirm) => {
    open({ onConfirm });
    await fireEvent.click(act());
    await waitFor(() => expect(reason()?.textContent?.trim()).toBe(confirmMessagesEn.failed));
    expect(surface()).toBeTruthy();
    expect(reported).toHaveBeenCalledOnce();
  });

  it.each([
    ["an empty reason", { error: "" }, 0],
    ["a reason that is no text", { data: null, error: { code: 409 } }, 1],
  ])("%s is still a failure, in the pack's words", async (_, result, reports) => {
    open({ onConfirm: async () => result as { error: string } });
    await fireEvent.click(act());
    await waitFor(() => expect(reason()?.textContent?.trim()).toBe(confirmMessagesEn.failed));
    expect(surface()).toBeTruthy();
    expect(reported).toHaveBeenCalledTimes(reports);
  });

  it("a result whose error is null worked", async () => {
    open({ onConfirm: (async () => ({ data: 1, error: null })) as unknown as () => Promise<void> });
    await fireEvent.click(act());
    await waitFor(() => expect(surface()).toBeNull());
  });

  it("an empty reason from outside does not hide the act's own", async () => {
    open({ error: "", onConfirm: async () => ({ error: "The invoice was paid meanwhile." }) });
    await fireEvent.click(act());
    await waitFor(() => expect(reason()?.textContent?.trim()).toBe("The invoice was paid meanwhile."));
  });

  it("the same reason twice is a new alert, so it is spoken again", async () => {
    open({ onConfirm: (() => ({ error: "Choose a year first." })) as ConfirmDialogProps["onConfirm"] });
    await fireEvent.click(act());
    const first = await waitFor(() => screen.getByRole("alert"));
    await fireEvent.click(act());
    await waitFor(() => expect(first.isConnected).toBe(false));
    expect(reason()?.textContent?.trim()).toBe("Choose a year first.");
  });

  it("a caller that refuses the close gets the dialog back, not a spinner for good", async () => {
    const set = vi.fn();
    render(ConfirmBound, { props: { get: () => true, set, onConfirm: async () => {} } });
    await fireEvent.click(act());
    await waitFor(() => expect(set).toHaveBeenCalledWith(false));
    await waitFor(() => expect(act().getAttribute("aria-disabled")).toBeNull());
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" }).disabled).toBe(false);
  });

  it("an act that already closed the dialog is not closed a second time", async () => {
    let step: string | null = "a";
    const set = vi.fn((v: boolean) => {
      if (!v) step = null;
    });
    render(ConfirmBound, { props: { get: () => step === "a", set, onConfirm: () => void (step = "b") } });
    await fireEvent.click(act());
    expect(set).not.toHaveBeenCalled();
    expect(step).toBe("b");
  });

  it("asks for the phrase again after it was used", async () => {
    const { rerender } = open({ requireTyped: "DELETE", onConfirm: () => {} });
    await fireEvent.input(screen.getByTestId("confirm-dialog-input"), { target: { value: "DELETE" } });
    await fireEvent.click(act());
    await waitFor(() => expect(surface()).toBeNull());
    await rerender({ open: true });
    await waitFor(() => expect(surface()).toBeTruthy());
    expect(screen.getByTestId<HTMLInputElement>("confirm-dialog-input").value).toBe("");
  });

  it("asks for the phrase again when it was closed from outside", async () => {
    const { rerender } = open({ requireTyped: "DELETE", onConfirm: () => {} });
    await fireEvent.input(screen.getByTestId("confirm-dialog-input"), { target: { value: "DELETE" } });
    await rerender({ open: false });
    await waitFor(() => expect(surface()).toBeNull());
    await rerender({ open: true });
    await waitFor(() => expect(surface()).toBeTruthy());
    expect(screen.getByTestId<HTMLInputElement>("confirm-dialog-input").value).toBe("");
  });

  it("stays pending when state changes that the caller's setter reads", async () => {
    const work = deferred<void>();
    const get = () => true;
    const { component, rerender } = render(ConfirmBound, { props: { get, set: () => {}, onConfirm: () => work.promise } });
    // The second opening is the one that clears the phrase.
    await rerender({ get: () => false });
    await waitFor(() => expect(surface()).toBeNull());
    await rerender({ get });
    await waitFor(() => expect(surface()).toBeTruthy());
    await fireEvent.click(act());
    await waitFor(() => expect(act().getAttribute("aria-disabled")).toBe("true"));
    (component as unknown as { touch: () => void }).touch();
    await tick();
    expect(act().getAttribute("aria-disabled")).toBe("true");
    work.resolve();
  });

  it("the act's own reason wins over an older one from outside", async () => {
    open({ error: "The year is already closed.", onConfirm: async () => ({ error: "The invoice was paid meanwhile." }) });
    await fireEvent.click(act());
    await waitFor(() => expect(reason()?.textContent?.trim()).toBe("The invoice was paid meanwhile."));
  });

  it("closeOnConfirm={false} leaves closing to the caller", async () => {
    open({ onConfirm: async () => {}, closeOnConfirm: false });
    await fireEvent.click(act());
    await waitFor(() => expect(act().getAttribute("aria-disabled")).toBeNull());
    expect(surface()).toBeTruthy();
  });

  it("shows a reason from outside, except while an attempt is in flight; loading is the old name of pending", async () => {
    const { rerender } = open({ onConfirm: () => {}, closeOnConfirm: false, error: "The year is already closed." });
    expect(reason()?.textContent?.trim()).toBe("The year is already closed.");
    await rerender({ pending: true });
    expect(reason()).toBeNull();
    await rerender({ pending: undefined, loading: true });
    expect(act().getAttribute("aria-disabled")).toBe("true");
  });

  it("a promise that fails after the caller closed the dialog leaves nothing behind for the next opening", async () => {
    const work = deferred<{ error: string }>();
    const { rerender } = open({ onConfirm: () => work.promise });
    await fireEvent.click(act());
    await rerender({ open: false });
    await waitFor(() => expect(surface()).toBeNull());
    await rerender({ open: true });
    await waitFor(() => expect(surface()).toBeTruthy());
    work.resolve({ error: "Too late." });
    await work.promise;
    await tick();
    expect(reason()).toBeNull();
    expect(act().getAttribute("aria-disabled")).toBeNull();
  });

  it("a promise that succeeds late does not close the next opening", async () => {
    const work = deferred<void>();
    const { rerender } = open({ onConfirm: () => work.promise });
    await fireEvent.click(act());
    await rerender({ open: false });
    await waitFor(() => expect(surface()).toBeNull());
    await rerender({ open: true });
    await waitFor(() => expect(surface()).toBeTruthy());
    work.resolve();
    await work.promise;
    await tick();
    expect(surface()).toBeTruthy();
  });
});
