/**
 * The review queue's rules about going on: one decision at a time and only on
 * the claim it was meant for, the next claim read from its top, a refusal at
 * the claim it is about, and the end and a failure said only when the reader
 * got there. The Atlas swaps whole states and cannot show a sequence of
 * props, so these tests rerender the mounted screen the way a route's load
 * and form actions do.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick, type ComponentProps } from "svelte";
import ReviewQueue from "../../packages/svelte/templates/review-queue/ReviewQueue.svelte";
import { states } from "../../packages/svelte/templates/review-queue/fixtures";

type Props = ComponentProps<typeof ReviewQueue>;

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../packages/svelte/src/lib/a11y/announce", async (original) => ({
  ...(await original<object>()),
  announce: (message: string) => spoken.push(message),
}));

const sample = (): Record<string, Props> => states({ go: () => {} });
/** The props a route answers with: everything a decision changes, and nothing the test holds itself. */
function answer(state: string): Partial<Props> {
  const { claim, position, next, last, tally } = sample()[state]!;
  return { claim, position, next, last, tally, form: null };
}
/** Takes the posts over, as an app that enhances them does, and says which came. */
function takesOver() {
  const kinds: string[] = [];
  const ondecide: Props["ondecide"] = (kind, event) => {
    event.preventDefault();
    kinds.push(kind);
  };
  return { kinds, ondecide };
}
/** The screen in a state, with its posts taken over. */
function open(state: string, more: Partial<Props> = {}) {
  const { kinds, ondecide } = takesOver();
  const props = { ...sample()[state]!, ondecide, ...more };
  return { kinds, ...render(ReviewQueue, { props }) };
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const head = () => screen.getByRole("heading", { level: 1 });
const note = () =>
  screen.getByRole<HTMLTextAreaElement>("textbox", {
    name: /What needs to change/,
  });

/** The clock the screen reads, moved by hand. */
function clock() {
  let now = performance.now();
  vi.spyOn(performance, "now").mockImplementation(() => now);
  return { forward: (ms: number) => (now += ms) };
}

const seen = vi.fn();
beforeEach(() => {
  Element.prototype.scrollIntoView = seen;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  seen.mockClear();
  spoken.length = 0;
});

describe("review queue: one decision at a time", () => {
  it("hands each decision to the app under its own name", async () => {
    const { kinds } = open("default");
    await press("Approve");
    await press("Later");
    await press(/^Take back/);
    expect(kinds).toEqual(["approve", "later", "undo"]);
  });

  it("names the claim in every post, so a page left open decides on no other", () => {
    const named = () =>
      [...document.querySelectorAll("form")].map(
        (form) =>
          `${form.getAttribute("action")} ${new FormData(form).get("reference")}`,
      );
    const { claim, last } = sample().default!;
    const { unmount } = open("returning");
    expect(new Set(named())).toEqual(
      new Set([
        `?/undo ${last!.reference}`,
        `?/later ${claim!.reference}`,
        `?/approve ${claim!.reference}`,
        `?/return ${claim!.reference}`,
      ]),
    );
    unmount();
    open("refused");
    expect(named()).toContain(`?/later ${sample().refused!.claim!.reference}`);
  });

  it("approves with Command or Control and Enter, once per press and only where nothing else answers to it", async () => {
    const { kinds } = open("default");
    const key = (target: Element, more: KeyboardEventInit) =>
      fireEvent.keyDown(target, { key: "Enter", ...more });
    await key(document.body, {});
    await key(document.body, { ctrlKey: true, repeat: true });
    await key(document.body, { ctrlKey: true, shiftKey: true });
    await key(screen.getByRole("link", { name: "History" }), { metaKey: true });
    await key(button("Later"), { ctrlKey: true });
    expect(kinds).toEqual([]);
    await key(document.body, { ctrlKey: true });
    await key(document.body, { metaKey: true });
    await key(button("Approve"), { ctrlKey: true });
    expect(kinds).toEqual(["approve", "approve", "approve"]);
  });

  it("does not approve by key behind the open dialog, nor where only going on is left", async () => {
    const enter = { key: "Enter", ctrlKey: true };
    const dialog = open("returning");
    await fireEvent.keyDown(document.body, enter);
    expect(dialog.kinds).toEqual([]);
    dialog.unmount();
    const stale = open("refused");
    await fireEvent.keyDown(document.body, enter);
    expect(stale.kinds).toEqual([]);
  });

  it("takes no second decision while one is on its way", async () => {
    const { kinds } = open("default", { pending: "approve" });
    await press("Later");
    await press(/^Take back/);
    await fireEvent.keyDown(document.body, { key: "Enter", ctrlKey: true });
    expect(kinds).toEqual([]);
    expect(button("Return")).toHaveProperty("disabled", true);
  });

  it("does not let a hasty second press decide on the claim that has just come", async () => {
    const time = clock();
    const { kinds, rerender } = open("default");
    await press("Approve");
    await rerender(answer("noticed"));
    time.forward(200);
    await press("Approve");
    expect(kinds).toEqual(["approve"]);
    time.forward(400);
    await press("Approve");
    expect(kinds).toEqual(["approve", "approve"]);
  });

  it("posts once where the page itself is on its way out, and again after the way back", async () => {
    render(ReviewQueue, {
      props: { ...sample().default!, ondecide: undefined },
    });
    const form = button("Approve").closest("form")!;
    // A dispatched event asks every listener and loads nothing.
    const goes = () =>
      form.dispatchEvent(
        new SubmitEvent("submit", { bubbles: true, cancelable: true }),
      );
    expect(goes()).toBe(true);
    await new Promise((done) => setTimeout(done));
    expect(goes()).toBe(false);
    window.dispatchEvent(new Event("pageshow"));
    expect(goes()).toBe(true);
  });
});

describe("review queue: the next claim", () => {
  it("moves the focus to its name after the reader's own decision, and says what became of the last", async () => {
    const { rerender } = open("default");
    await press("Approve");
    await rerender(answer("noticed"));
    await tick();
    expect(document.activeElement).toBe(head());
    expect(head().textContent).toContain("Sound desk repair");
    expect(spoken).toEqual(["Approved: Moss trays and potting soil."]);
  });

  it("leaves the focus alone when the claim changes on its own", async () => {
    const { rerender } = open("default");
    await rerender(answer("noticed"));
    await tick();
    expect(document.activeElement).toBe(document.body);
    expect(spoken).toEqual([]);
  });

  it("does not take a later change for the answer to a save that ended without one", async () => {
    const { rerender } = open("default");
    await press("Approve");
    await rerender({ pending: "approve" });
    await rerender({ pending: null });
    await tick();
    await rerender(answer("noticed"));
    await tick();
    expect(document.activeElement).not.toBe(head());
  });

  it("puts a decision taken back in front again and says nothing went through", async () => {
    const { rerender } = open("noticed");
    await press(/^Take back/);
    await rerender(answer("default"));
    await tick();
    expect(document.activeElement).toBe(head());
    expect(head().textContent).toContain("Moss trays and potting soil");
    expect(spoken).toEqual([]);
  });

  it("starts without the note that was meant for the one before", async () => {
    const { rerender } = open("returning");
    await fireEvent.input(note(), { target: { value: "The total is cut." } });
    await rerender({ ...answer("noticed"), returning: false });
    await vi.waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    await press("Return");
    await tick();
    expect(note().value).toBe("");
  });
});

describe("review queue: a refusal", () => {
  const closed = (reference: string) => ({
    ok: false as const,
    reference,
    message: "The payout is closed.",
  });

  it("brings the refusal of the reader's own decision into sight, and nobody else's", async () => {
    const { rerender } = open("default");
    const { reference } = sample().default!.claim!;
    await rerender({ form: closed(reference) });
    await tick();
    expect(seen).not.toHaveBeenCalled();
    await press("Approve");
    await rerender({ form: closed(reference) });
    await tick();
    expect(seen).toHaveBeenCalledOnce();
    expect(screen.queryByText("The payout is closed.")).not.toBeNull();
  });

  it("puts the focus on the claim's name when somebody else was faster and the buttons went", async () => {
    const { rerender } = open("default");
    await press("Approve");
    await rerender({
      form: { ...closed(sample().default!.claim!.reference), stale: true },
    });
    await tick();
    expect(document.activeElement).toBe(head());
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Return" })).toBeNull();
    expect(button("Go on to the next")).not.toBeNull();
  });

  it("does not hang on the next claim when it was about the one before", async () => {
    const time = clock();
    const { kinds, rerender } = open("default");
    const { reference } = sample().default!.claim!;
    await press("Approve");
    // The answer brings the next claim and the no to the last one at once.
    await rerender({
      ...answer("noticed"),
      last: sample().default!.last,
      form: { ...closed(reference), stale: true, reason: "The total is cut." },
    });
    await tick();
    expect(screen.queryByText("The payout is closed.")).not.toBeNull();
    expect(screen.queryByText("This claim already has an answer")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    // Nothing went through, so nothing says it did.
    expect(spoken).toEqual([]);
    time.forward(1_000);
    await press("Approve");
    expect(kinds).toEqual(["approve", "approve"]);
  });

  it("says that taking back failed, in the middle of a round and at its end", async () => {
    for (const state of ["default", "done"]) {
      const { rerender, unmount } = open(state);
      await press(/^Take back/);
      await rerender({ form: closed(sample()[state]!.last!.reference) });
      await tick();
      expect(screen.queryByText("The payout is closed.")).not.toBeNull();
      expect(seen).toHaveBeenCalledOnce();
      seen.mockClear();
      unmount();
    }
  });

  it("closes the dialog that asks for a note when there is nothing left to return", async () => {
    const { rerender } = open("returning");
    expect(screen.queryByRole("textbox")).not.toBeNull();
    await rerender({
      returning: false,
      form: { ...closed(sample().default!.claim!.reference), stale: true },
    });
    await vi.waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    expect(
      screen.queryByText("This claim already has an answer"),
    ).not.toBeNull();
  });
});

describe("review queue: returning", () => {
  it("opens with the page where the state asks for it", () => {
    open("returning");
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });

  it("sends the note with the same keys", async () => {
    const { kinds } = open("returning");
    await fireEvent.input(note(), { target: { value: "The total is cut." } });
    await fireEvent.keyDown(note(), { key: "Enter", ctrlKey: true });
    expect(kinds).toEqual(["return"]);
  });

  it("does not post without a reason, and says so at the field", async () => {
    const { kinds } = open("returning");
    await press("Return and go on");
    expect(kinds).toEqual([]);
    expect(screen.queryByText("Say what needs to change.")).not.toBeNull();
  });

  it("lands on the next claim's name once the dialog is gone, and says what became of the last", async () => {
    const { kinds, rerender } = open("default");
    button("Return").focus();
    await press("Return");
    await tick();
    await fireEvent.input(note(), { target: { value: "The total is cut." } });
    await press("Return and go on");
    expect(kinds).toEqual(["return"]);
    await rerender({
      ...answer("noticed"),
      last: { ...sample().noticed!.last!, kind: "returned", to: "Zeynep" },
    });
    await vi.waitFor(() => expect(document.activeElement).toBe(head()));
    expect(head().textContent).toContain("Sound desk repair");
    expect(spoken).toEqual(["Returned: Moss trays and potting soil."]);
  });
});

describe("review queue: the end and a failure", () => {
  it("takes the focus after the reader's own last decision and says what the round came to", async () => {
    const { rerender } = open("noticed");
    await press("Approve");
    const { claim } = sample().noticed!;
    await rerender({
      ...answer("done"),
      last: {
        reference: claim!.reference,
        what: claim!.what,
        kind: "approved",
        href: claim!.href,
      },
    });
    await tick();
    expect(document.activeElement).toBe(head());
    expect(head().textContent).toContain("Every claim has an answer");
    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toMatch(
      /^Approved: Sound desk repair\. 14\u00a0claims approved \(.+\), 3\u00a0claims returned\.$/,
    );
  });

  it("is quiet on a page that opens there", () => {
    open("done");
    expect(spoken).toEqual([]);
    expect(document.activeElement).toBe(document.body);
  });

  it("offers what was left for later as a round of its own", () => {
    open("done-later");
    expect(head().textContent).toContain("2 claims left for later");
    expect(
      screen
        .getByRole("link", { name: "Decide on them now" })
        .getAttribute("href"),
    ).toBe("#review?round=later");
  });

  it("tells a queue without any claim from one that was worked through", () => {
    open("empty");
    expect(head().textContent).toContain("No claim waits for a decision");
  });

  it("speaks a failure that follows the reader's own act, each time it happens", async () => {
    const problem = () => ({ ...sample().error!.problem! });
    const { rerender } = open("default", { onretry: () => {} });
    await press("Approve");
    await rerender({ claim: null, problem: problem() });
    await tick();
    expect(document.activeElement).toBe(head());
    expect(spoken).toEqual([problem().description]);
    const again = problem();
    await press("Try again");
    expect(spoken).toHaveLength(1);
    await rerender({ loading: true });
    await rerender({ loading: false, problem: again });
    await tick();
    expect(document.activeElement).toBe(head());
    expect(spoken).toHaveLength(2);
    // It works: the claim is read from its top.
    await press("Try again");
    await rerender({ ...answer("noticed"), problem: null });
    await tick();
    expect(document.activeElement).toBe(head());
    expect(head().textContent).toContain("Sound desk repair");
  });

  it("is quiet about a failure the page opens with", () => {
    open("error");
    expect(spoken).toEqual([]);
    expect(document.activeElement).toBe(document.body);
  });
});
