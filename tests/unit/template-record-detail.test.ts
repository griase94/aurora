/**
 * The record page's rules that only show over time: what a retry says aloud,
 * when a refusal that is out of date goes, where the focus is after the
 * reader's own act, and what the return dialog starts with. The Atlas's
 * fixtures swap whole states and cannot show a sequence of props, so these
 * tests rerender the mounted screen the way a route's load and form action do.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import type { ComponentProps } from "svelte";
import RecordDetail from "../../packages/svelte/templates/record-detail/RecordDetail.svelte";
import { states } from "../../packages/svelte/templates/record-detail/fixtures";

type Props = ComponentProps<typeof RecordDetail>;

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../packages/svelte/src/lib/a11y/announce", async (original) => ({
  ...(await original<object>()),
  announce: (message: string) => spoken.push(message),
}));

const sample = () => states({ go: () => {} });
const stays = (event: SubmitEvent) => event.preventDefault();
const failure = "The claim did not load. The connection dropped.";
/** What was said about the failure; other parts of the screen may speak too. */
const said = () => spoken.filter((line) => line === failure);
const head = () => screen.getByRole("heading", { level: 1 });
const button = (name: string) => screen.getByRole("button", { name });

afterEach(() => {
  cleanup();
  spoken.length = 0;
});

describe("record-detail: what a retry says aloud", () => {
  const failed = (): Props => ({ ...sample().error, onretry: () => {} });

  it("is silent for a failure the page arrives with, and at the press on the retry", async () => {
    const onretry = vi.fn();
    render(RecordDetail, { props: { ...failed(), onretry } });
    expect(said()).toEqual([]);
    await fireEvent.click(button("Try again"));
    expect(onretry).toHaveBeenCalledOnce();
    expect(said()).toEqual([]);
  });

  it("speaks the failure of the reader's own try, every time it fails", async () => {
    const props = failed();
    const { rerender } = render(RecordDetail, { props });
    await fireEvent.click(button("Try again"));
    await rerender({ problem: { ...props.problem! } });
    expect(said()).toEqual([failure]);
    await fireEvent.click(button("Try again"));
    expect(said()).toEqual([failure]);
    await rerender({ problem: { ...props.problem! } });
    expect(said()).toEqual([failure, failure]);
  });

  it("speaks it when the app shows a load in between and hands the same failure back", async () => {
    const { rerender } = render(RecordDetail, { props: failed() });
    await fireEvent.click(button("Try again"));
    await rerender({ loading: true });
    expect(said()).toEqual([]);
    await rerender({ loading: false });
    expect(said()).toEqual([failure]);
  });

  it("starts over once a claim has arrived: its next first failure is silent", async () => {
    const props = failed();
    const { rerender } = render(RecordDetail, { props });
    await fireEvent.click(button("Try again"));
    await rerender({ problem: null, claim: sample().default.claim });
    await rerender({ claim: null, problem: { ...props.problem! } });
    expect(said()).toEqual([]);
  });
});

describe("record-detail: a decision refused because the claim moved on", () => {
  it("takes the decision away, and gives it back with the next record that arrives", async () => {
    const props: Props = { ...sample().refused, onretry: () => {} };
    const { rerender } = render(RecordDetail, { props });
    expect(screen.getByText("This claim has changed")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    // The app still holds `form`; the record is a new object, as a load that ran again returns it.
    await rerender({ claim: { ...props.claim! } });
    expect(screen.queryByText("This claim has changed")).toBeNull();
    expect(button("Approve")).toBeTruthy();
  });
});

describe("record-detail: where the focus is after the page changed in place", () => {
  it("is on the head after the reader's own decision, whose button went", async () => {
    const { rerender } = render(RecordDetail, {
      props: { ...sample().default, onapprove: stays },
    });
    await fireEvent.submit(button("Approve").closest("form")!);
    await rerender({ claim: sample().approved.claim });
    expect(document.activeElement).toBe(head());
  });

  it("is on the head when the decision's answer passed through a load", async () => {
    const { rerender } = render(RecordDetail, {
      props: { ...sample().default, onapprove: stays },
    });
    await fireEvent.submit(button("Approve").closest("form")!);
    await rerender({ loading: true });
    await rerender({ loading: false, claim: sample().approved.claim });
    expect(document.activeElement).toBe(head());
  });

  it("stays where the reader has it when the claim changes without their doing", async () => {
    const approved = sample().approved.claim!;
    const { rerender } = render(RecordDetail, {
      props: { ...sample().approved },
    });
    await rerender({ claim: { ...approved, status: "paid" } });
    expect(document.activeElement).toBe(document.body);
  });

  it("is on the head after the claim was loaded again and its state is the same", async () => {
    const props: Props = { ...sample().refused, onretry: () => {} };
    const { rerender } = render(RecordDetail, { props });
    await fireEvent.click(button("Load it again"));
    await rerender({ claim: { ...props.claim! } });
    expect(document.activeElement).toBe(head());
  });

  it("is on the head of the claim a retry brought", async () => {
    const { rerender } = render(RecordDetail, {
      props: { ...sample().error, onretry: () => {} },
    });
    await fireEvent.click(button("Try again"));
    await rerender({ problem: null, claim: sample().default.claim });
    expect(document.activeElement).toBe(head());
  });

  it("stays on what the reader focused, also after their own decision", async () => {
    const { rerender } = render(RecordDetail, {
      props: { ...sample().default, onapprove: stays },
    });
    const back = screen.getByRole("link", { name: /Claims/ });
    back.focus();
    await fireEvent.submit(button("Approve").closest("form")!);
    await rerender({ claim: sample().approved.claim });
    expect(document.activeElement).toBe(back);
  });

  it("is on the head after a return whose answer passed through a load", async () => {
    const { rerender } = render(RecordDetail, {
      props: { ...sample().default, onreturn: stays },
    });
    await fireEvent.click(button("Return claim"));
    const dialog = await screen.findByRole("dialog");
    const note = dialog.querySelector("textarea") as HTMLTextAreaElement;
    await fireEvent.input(note, { target: { value: "The total is cut off." } });
    await fireEvent.submit(document.querySelector('form[id$="-return"]')!);
    // The dialog goes with the page while it loads and cannot hand its focus back.
    await rerender({ loading: true });
    await rerender({ loading: false, claim: sample().returned.claim });
    expect(document.activeElement).toBe(head());
  });

  it("is left alone on a claim the page simply arrives with", () => {
    render(RecordDetail, { props: { ...sample().default } });
    expect(document.activeElement).toBe(document.body);
  });
});

describe("record-detail: a claim that is not there", () => {
  it("offers one way back to the list, not two", () => {
    render(RecordDetail, { props: { ...sample().missing } });
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });
});

describe("record-detail: what the return dialog starts with", () => {
  it("opens with the note and the refusal when only `form` says a return was refused", async () => {
    const props: Props = { ...sample()["return-refused"], returning: false };
    render(RecordDetail, { props });
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("That did not go through");
    expect(
      (dialog.querySelector("textarea") as HTMLTextAreaElement).value,
    ).toBe(props.form!.reason);
  });

  it("stays shut over a claim that has moved on", async () => {
    render(RecordDetail, { props: { ...sample().refused, returning: true } });
    await Promise.resolve();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("This claim has changed")).toBeTruthy();
  });
});
