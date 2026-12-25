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

/** An approval the server refused, about a claim or the decision before it. */
const closed = ({ reference, what, href }: About) => ({
  ok: false as const,
  decision: "approve" as const,
  reference,
  what,
  href,
  message: "The payout is closed.",
});
type About = { reference: string; what: string; href: string };
const notTakenBack = (about: About) => ({
  ...closed(about),
  decision: "undo" as const,
});

describe("review queue: one decision at a time", () => {
  it("hands each decision to the app under its own name", async () => {
    for (const [name, kind] of [
      ["Approve", "approve"],
      ["Later", "later"],
      [/^Take back/, "undo"],
    ] as const) {
      const { kinds, unmount } = open("default");
      await press(name);
      expect(kinds).toEqual([kind]);
      unmount();
    }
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
    const time = clock();
    const { kinds } = open("default");
    const key = (target: Element, more: KeyboardEventInit) => {
      time.forward(5_000);
      return fireEvent.keyDown(target, { key: "Enter", ...more });
    };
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

  it("takes a double press for one where the app does not say that a decision is on its way", async () => {
    const time = clock();
    const { kinds } = open("default");
    await press("Approve");
    time.forward(300);
    await press("Approve");
    expect(kinds).toEqual(["approve"]);
    // No answer ever came: whoever presses again means it.
    time.forward(5_000);
    await press("Approve");
    expect(kinds).toEqual(["approve", "approve"]);
  });

  it("decides again on a page the browser brings back from its store", async () => {
    clock();
    const { kinds } = open("default");
    await press("Approve");
    window.dispatchEvent(new Event("pageshow"));
    await press("Approve");
    expect(kinds).toEqual(["approve", "approve"]);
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
  it("brings the refusal of the reader's own decision into sight, and nobody else's", async () => {
    const { rerender } = open("default");
    const claim = sample().default!.claim!;
    await rerender({ form: closed(claim) });
    await tick();
    expect(seen).not.toHaveBeenCalled();
    await press("Approve");
    await rerender({ form: closed(claim) });
    await tick();
    expect(seen).toHaveBeenCalledOnce();
    expect(screen.queryByText("Not approved")).not.toBeNull();
    expect(screen.queryByText("The payout is closed.")).not.toBeNull();
  });

  it("puts the focus on the claim's name when somebody else was faster and the buttons went", async () => {
    const { rerender } = open("default");
    await press("Approve");
    await rerender({
      form: { ...closed(sample().default!.claim!), stale: true },
    });
    await tick();
    expect(document.activeElement).toBe(head());
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Return" })).toBeNull();
    expect(button("Next claim")).not.toBeNull();
  });

  it("does not hang on the next claim when it was about the one before", async () => {
    const time = clock();
    const { kinds, rerender } = open("default");
    const claim = sample().default!.claim!;
    const line = /Just\sapproved:/;
    expect(document.body.textContent).toMatch(line);
    await press("Approve");
    // The answer brings the next claim and the no to the last one at once.
    await rerender({
      ...answer("noticed"),
      last: sample().default!.last,
      form: { ...closed(claim), stale: true, reason: "The total is cut." },
    });
    await tick();
    expect(screen.queryByText(`Not approved: ${claim.what}.`)).not.toBeNull();
    // One line about the claim before: what failed, and not the success before that.
    expect(document.body.textContent).not.toMatch(line);
    expect(screen.queryByText("This claim already has an answer")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    // Nothing went through, so nothing says it did.
    expect(spoken).toEqual([]);
    time.forward(1_000);
    await press("Approve");
    expect(kinds).toEqual(["approve", "approve"]);
  });

  it("is over once the reader has gone on, although the app still holds it", async () => {
    const time = clock();
    const { rerender } = open("default");
    const form = closed(sample().default!.claim!);
    await press("Approve");
    await rerender({ form });
    expect(screen.queryByText(form.message)).not.toBeNull();
    time.forward(1_000);
    await press("Approve");
    await rerender({ ...answer("noticed"), form });
    expect(screen.queryByText(form.message)).toBeNull();
  });

  it("that comes late does not swallow the answer to the next decision", async () => {
    const time = clock();
    const { rerender } = open("default");
    await press("Approve");
    await rerender(answer("noticed"));
    time.forward(1_000);
    await press("Approve");
    await rerender({ form: closed(sample().default!.claim!) });
    await rerender(answer("no-receipt"));
    await tick();
    expect(document.activeElement).toBe(head());
  });

  it("says that taking back failed, in the middle of a round and at its end", async () => {
    for (const state of ["default", "done"]) {
      const { rerender, unmount } = open(state);
      button(/^Take back/).focus();
      await press(/^Take back/);
      await rerender({ form: notTakenBack(sample()[state]!.last!) });
      await tick();
      expect(screen.queryByText("The payout is closed.")).not.toBeNull();
      expect(seen).toHaveBeenCalledOnce();
      // The pressed button went with its line: the one that tries again has the focus.
      expect(document.activeElement).toBe(button(/^Take back/));
      seen.mockClear();
      unmount();
    }
  });

  it("lets taking back be tried again until it works, or until somebody else was faster", async () => {
    const time = clock();
    const { kinds, rerender } = open("noticed");
    const last = sample().noticed!.last!;
    const again = async (form: Props["form"]) => {
      time.forward(5_000);
      await press(/^Take back/);
      await rerender({ form });
      await tick();
    };
    await again(notTakenBack(last));
    await again(notTakenBack(last));
    expect(kinds).toEqual(["undo", "undo"]);
    expect(document.activeElement).toBe(button(/^Take back/));
    await again({ ...notTakenBack(last), stale: true });
    expect(screen.queryByRole("button", { name: /^Take back/ })).toBeNull();
    expect(document.activeElement).toBe(head());
  });

  it("keeps the button that takes back on the page while it is sent, and forgets the refusal once it worked", async () => {
    const time = clock();
    const { rerender } = open("noticed");
    const form = notTakenBack(sample().noticed!.last!);
    await press(/^Take back/);
    await rerender({ form });
    time.forward(5_000);
    const pressed = button(/^Take back/);
    await fireEvent.click(pressed);
    await tick();
    expect(pressed.isConnected).toBe(true);
    await rerender({ ...answer("default"), form });
    await tick();
    expect(document.activeElement).toBe(head());
    expect(screen.queryByText(form.message)).toBeNull();
  });

  it("comes into sight when it is only heard after the next claim stands, and leaves the focus there", async () => {
    const { rerender } = open("default");
    await press("Approve");
    await rerender(answer("noticed"));
    await tick();
    seen.mockClear();
    await rerender({ form: closed(sample().default!.claim!) });
    await tick();
    expect(seen).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(head());
  });

  it("closes the dialog that asks for a note when there is nothing left to return", async () => {
    const { rerender } = open("returning");
    expect(screen.queryByRole("textbox")).not.toBeNull();
    await rerender({
      returning: false,
      form: { ...closed(sample().default!.claim!), stale: true },
    });
    await vi.waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    expect(
      screen.queryByText("This claim already has an answer"),
    ).not.toBeNull();
  });
});

describe("review queue: returning", () => {
  it("opens with the page where the state asks for it, also after a load", async () => {
    const { unmount } = open("returning");
    expect(screen.queryByRole("dialog")).not.toBeNull();
    unmount();
    const { claim } = sample().returning!;
    const { rerender } = open("returning", { loading: true, claim: null });
    expect(screen.queryByRole("dialog")).toBeNull();
    await rerender({ loading: false, claim });
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });

  it("opens with the first claim that stands, also when the load failed before", async () => {
    const { claim, problem } = {
      ...sample().returning!,
      problem: sample().error!.problem,
    };
    const { rerender } = open("returning", {
      claim: null,
      problem,
      onretry: () => {},
    });
    await press("Try again");
    await rerender({ problem: null, claim });
    await tick();
    expect(screen.queryByRole("dialog")).not.toBeNull();
    await press("Cancel");
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(button("Return")),
    );
    await vi.waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    // Read once: the next claim does not open it again.
    await rerender(answer("noticed"));
    await tick();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("lands on the next claim's name also when that one has no receipt either", async () => {
    const { rerender } = open("no-receipt");
    const ask = button("Ask for the receipt");
    ask.focus();
    await fireEvent.click(ask);
    await tick();
    expect(note().value).toMatch(/receipt/);
    await press("Return and go on");
    await rerender({
      claim: { ...sample().default!.claim!, receipt: null },
      last: { ...sample()["no-receipt"]!.claim!, kind: "returned" },
    });
    await vi.waitFor(() => expect(document.activeElement).toBe(head()));
    expect(spoken.join()).toContain("Returned:");
  });

  it("keeps the refusal of another decision out of the dialog, and says a refused return once", async () => {
    const claim = sample().default!.claim!;
    const { rerender } = open("default", { form: closed(claim) });
    await press("Return");
    await tick();
    expect(
      screen.getByRole("dialog").textContent!.includes("The payout is closed."),
    ).toBe(false);
    await rerender({ form: { ...closed(claim), decision: "return" } });
    await tick();
    expect(
      screen.getByRole("dialog").textContent!.includes("The payout is closed."),
    ).toBe(true);
    await press("Cancel");
    await vi.waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    expect(screen.queryByText("The payout is closed.")).not.toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("goes back to its button when it is given up, and leaves the page where it is", async () => {
    open("default");
    // Without the focus on the button: a press does not bring it there in every browser.
    await press("Return");
    await tick();
    await press("Cancel");
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(button("Return")),
    );
    expect(seen).not.toHaveBeenCalled();
  });

  it("has a note that was given up there again", async () => {
    open("default");
    await press("Return");
    await fireEvent.input(note(), { target: { value: "The total is cut." } });
    await press("Cancel");
    await vi.waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    await press("Return");
    await tick();
    expect(note().value).toBe("The total is cut.");
  });

  it("keeps it through a load that failed, for the same claim", async () => {
    const { claim } = sample().default!;
    const { rerender } = open("default");
    await press("Return");
    await fireEvent.input(note(), { target: { value: "The total is cut." } });
    await press("Cancel");
    await vi.waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    await rerender({ claim: null, problem: sample().error!.problem });
    await rerender({ claim, problem: null });
    await press("Return");
    await tick();
    expect(note().value).toBe("The total is cut.");
  });

  it("does not carry a request for the receipt into a return for another reason", async () => {
    open("no-receipt");
    await press("Ask for the receipt");
    await tick();
    expect(note().value).toMatch(/receipt/);
    await press("Cancel");
    await vi.waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    await press("Return");
    await tick();
    expect(note().value).toBe("");
  });

  it("says in the dialog why the return was refused, and keeps the note", async () => {
    const { rerender } = open("returning");
    await fireEvent.input(note(), { target: { value: "The total is cut." } });
    await press("Return and go on");
    await rerender({
      form: {
        ...closed(sample().returning!.claim!),
        decision: "return",
        reason: "The total is cut.",
        message: "The email did not go out.",
      },
    });
    const said = screen.getByText("The email did not go out.");
    expect(screen.getByRole("dialog").contains(said)).toBe(true);
    expect(note().value).toBe("The total is cut.");
  });

  it("lands on the claim's name when somebody else was faster, or another claim came", async () => {
    const { claim } = sample().returning!;
    const swapped: Partial<Props>[] = [
      {
        form: { ...closed(claim!), stale: true },
      },
      answer("noticed"),
    ];
    for (const props of swapped) {
      const { rerender, unmount } = open("returning");
      await fireEvent.input(note(), { target: { value: "The total is cut." } });
      if (props.form) await press("Return and go on");
      spoken.length = 0;
      await rerender(props);
      await vi.waitFor(() => expect(document.activeElement).toBe(head()));
      // Why the dialog went is said once it is gone; a claim that only came is read by its name.
      expect(spoken).toEqual(
        props.form
          ? [`Not approved: ${claim!.what}. The payout is closed.`]
          : [],
      );
      unmount();
    }
  });

  it("says a refusal on the page when the dialog was given up before it came", async () => {
    const claim = sample().returning!.claim!;
    const { rerender } = open("returning");
    await fireEvent.input(note(), { target: { value: "The total is cut." } });
    await press("Return and go on");
    await press("Cancel");
    await vi.waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    await rerender({ form: { ...closed(claim), decision: "return" } });
    await tick();
    expect(screen.getByRole("alert").textContent).toContain(
      "The payout is closed.",
    );
  });

  it("does not take the focus out of the dialog for a refusal of the decision before", async () => {
    const { rerender } = open("noticed");
    await press(/^Take back/);
    await press("Return");
    await tick();
    note().focus();
    const last = sample().noticed!.last!;
    await rerender({ form: notTakenBack(last) });
    await tick();
    expect(document.activeElement).toBe(note());
    // The notice stands behind the dialog, where a screen reader does not hear it.
    expect(spoken).toEqual([
      `Not taken back: ${last.what}. The payout is closed.`,
    ]);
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
    await press("Return and go on");
    await fireEvent.input(note(), { target: { value: "The total is cut." } });
    await press("Return and go on");
    expect(kinds).toEqual(["return"]);
    await rerender({
      ...answer("noticed"),
      last: { ...sample().noticed!.last!, kind: "returned" },
    });
    // The dialog is still there on its way out, with nothing to complain about.
    expect(screen.queryByText("Say what needs to change.")).toBeNull();
    await vi.waitFor(() => expect(document.activeElement).toBe(head()));
    expect(head().textContent).toContain("Sound desk repair");
    expect(spoken).toEqual(["Returned: Moss trays and potting soil."]);
  });
});

describe("review queue: what the app noticed", () => {
  it("asks for a missing receipt in the return dialog, with the note already written", async () => {
    const { kinds } = open("no-receipt");
    await press("Ask for the receipt");
    expect(note().value).toMatch(/receipt/);
    await press("Return and go on");
    expect(kinds).toEqual(["return"]);
  });

  it("may say the same thing twice, about two places", () => {
    const { claim } = sample().noticed!;
    const twice = ["#a", "#b"].map((href) => ({ title: "Seen before", href }));
    open("noticed", { claim: { ...claim!, notices: twice } });
    expect(screen.getAllByRole("link", { name: "Have a look" })).toHaveLength(
      2,
    );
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

  it("fetches the address afresh without a handler of the app's, never the post again", async () => {
    const before = location.href;
    history.replaceState(null, "", "/review?round=later&/approve");
    const assign = vi.spyOn(location, "assign").mockImplementation(() => {});
    open("error", { onretry: undefined });
    await press("Try again");
    expect(assign).toHaveBeenCalledExactlyOnceWith(
      `${location.origin}/review?round=later`,
    );
    history.replaceState(null, "", before);
  });

  it("is quiet about a failure the page opens with", () => {
    open("error");
    expect(spoken).toEqual([]);
    expect(document.activeElement).toBe(document.body);
  });
});
