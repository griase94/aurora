/**
 * The review queue's rules about going on: one decision at a time, the next
 * record read from its top, a note that never reaches the wrong person, and
 * the end said aloud only when the reader got there.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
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
/** Takes the posts over, as an app that enhances them does, and says which came. */
function takesOver() {
  const kinds: string[] = [];
  const ondecide: Props["ondecide"] = (kind, event) => {
    event.preventDefault();
    kinds.push(kind);
  };
  return { kinds, ondecide };
}
const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => fireEvent.click(button(name));

afterEach(() => {
  cleanup();
  spoken.length = 0;
});

describe("review queue: one decision at a time", () => {
  it("hands each decision to the app under its own name", async () => {
    const { kinds, ondecide } = takesOver();
    render(ReviewQueue, { props: { ...sample().default!, ondecide } });
    await press("Approve");
    await press("Later");
    await press("Take back");
    expect(kinds).toEqual(["approve", "later", "undo"]);
  });

  it("names the claim in every post, so a page left open decides on no other", () => {
    const { container, unmount } = render(ReviewQueue, {
      props: sample().returning!,
    });
    const { claim, last } = sample().default!;
    const named = (root: ParentNode) =>
      [...root.querySelectorAll("form")].map((form) => [
        form.getAttribute("action"),
        new FormData(form).get("reference"),
      ]);
    expect(new Set(named(container.ownerDocument).map(String))).toEqual(
      new Set([
        `?/undo,${last!.reference}`,
        `?/later,${claim!.reference}`,
        `?/approve,${claim!.reference}`,
        `?/return,${claim!.reference}`,
      ]),
    );
    unmount();
    const stale = render(ReviewQueue, { props: sample().refused! });
    expect(named(stale.container).map(String)).toContain(
      `?/later,${claim!.reference}`,
    );
  });

  it("approves with Command or Control and Enter, once per press and only where no control has the focus", async () => {
    const { kinds, ondecide } = takesOver();
    render(ReviewQueue, { props: { ...sample().default!, ondecide } });
    const key = (target: Element, more: KeyboardEventInit) =>
      fireEvent.keyDown(target, { key: "Enter", ...more });
    await key(document.body, {});
    await key(document.body, { ctrlKey: true, repeat: true });
    await key(screen.getByRole("link", { name: "History" }), {
      metaKey: true,
    });
    expect(kinds).toEqual([]);
    await key(document.body, { ctrlKey: true });
    await key(document.body, { metaKey: true });
    expect(kinds).toEqual(["approve", "approve"]);
  });

  it("takes no second decision while one is on its way", async () => {
    const { kinds, ondecide } = takesOver();
    render(ReviewQueue, {
      props: { ...sample().default!, ondecide, pending: "approve" },
    });
    await press("Later");
    await press("Take back");
    expect(kinds).toEqual([]);
    expect(button("Return")).toHaveProperty("disabled", true);
  });

  it("offers only the way on when somebody else was faster", () => {
    render(ReviewQueue, { props: sample().refused! });
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Return" })).toBeNull();
    expect(button("Go on to the next")).not.toBeNull();
  });
});

describe("review queue: the next record", () => {
  it("moves the focus to its name after the reader's own decision", async () => {
    const { ondecide } = takesOver();
    const { rerender } = render(ReviewQueue, {
      props: { ...sample().default!, ondecide },
    });
    Element.prototype.scrollIntoView = () => {};
    await press("Approve");
    await rerender({ claim: sample().noticed!.claim, position: 4 });
    await tick();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1 }),
    );
    expect(document.activeElement?.textContent).toContain("Coffee and tea");
    // The decision itself is said as well: the line that shows it stands under the heading.
    expect(spoken).toEqual(["Approved: Toner and paper for the office"]);
  });

  it("leaves the focus alone when the record changes on its own", async () => {
    const { rerender } = render(ReviewQueue, { props: sample().default! });
    await rerender({ claim: sample().noticed!.claim, position: 4 });
    await tick();
    expect(document.activeElement).toBe(document.body);
  });

  it("starts without the note that was meant for the one before", async () => {
    const { rerender } = render(ReviewQueue, { props: sample().returning! });
    const note = () =>
      screen.getByRole<HTMLTextAreaElement>("textbox", {
        name: /What needs to change/,
      });
    await fireEvent.input(note(), { target: { value: "The total is cut." } });
    await rerender({
      claim: sample().noticed!.claim,
      position: 4,
      returning: false,
    });
    await tick();
    expect(screen.queryByRole("textbox")).toBeNull();
    await press("Return");
    await tick();
    expect(note().value).toBe("");
  });
});

describe("review queue: a refusal", () => {
  it("brings the refusal of the reader's own decision into sight, and nobody else's", async () => {
    const seen = vi.fn();
    Element.prototype.scrollIntoView = seen;
    const { ondecide } = takesOver();
    const { rerender } = render(ReviewQueue, {
      props: { ...sample().default!, ondecide },
    });
    const form = { ok: false as const, message: "The payout is closed." };
    await rerender({ form });
    await tick();
    expect(seen).not.toHaveBeenCalled();
    await press("Approve");
    await rerender({ form: { ...form } });
    await tick();
    expect(seen).toHaveBeenCalledOnce();
    expect(screen.queryByText("The payout is closed.")).not.toBeNull();
  });

  it("puts the focus on the claim's name when somebody else was faster and the buttons went", async () => {
    Element.prototype.scrollIntoView = () => {};
    const { ondecide } = takesOver();
    const { rerender } = render(ReviewQueue, {
      props: { ...sample().default!, ondecide },
    });
    await press("Approve");
    await rerender({ form: sample().refused!.form });
    await tick();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1 }),
    );
  });

  it("closes the dialog that asks for a note when there is nothing left to return", async () => {
    Element.prototype.scrollIntoView = () => {};
    const { rerender } = render(ReviewQueue, { props: sample().returning! });
    expect(screen.queryByRole("textbox")).not.toBeNull();
    await rerender({ form: sample().refused!.form, returning: false });
    await tick();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("review queue: returning", () => {
  it("sends the note with the same keys", async () => {
    const { kinds, ondecide } = takesOver();
    render(ReviewQueue, { props: { ...sample().returning!, ondecide } });
    const note = screen.getByRole("textbox", { name: /What needs to change/ });
    await fireEvent.input(note, { target: { value: "The total is cut." } });
    await fireEvent.keyDown(note, { key: "Enter", ctrlKey: true });
    expect(kinds).toEqual(["return"]);
  });

  it("does not post without a reason, and says so at the field", async () => {
    const { kinds, ondecide } = takesOver();
    render(ReviewQueue, { props: { ...sample().returning!, ondecide } });
    await press("Return and go on");
    expect(kinds).toEqual([]);
    expect(screen.queryByText("Say what needs to change.")).not.toBeNull();
  });
});

describe("review queue: the end", () => {
  it("says what the round came to, and says it aloud after the reader's own last decision", async () => {
    const { ondecide } = takesOver();
    const { rerender } = render(ReviewQueue, {
      props: { ...sample().default!, ondecide },
    });
    await press("Approve");
    await rerender(sample().done!);
    await tick();
    expect(
      screen.queryByRole("heading", { name: "Every claim has an answer" }),
    ).not.toBeNull();
    expect(spoken.join()).toContain("Every claim has an answer");
  });

  it("is quiet about it on a page that opens there", () => {
    render(ReviewQueue, { props: sample().done! });
    expect(spoken.join()).not.toContain("Every claim has an answer");
  });

  it("offers what was left for later as a round of its own", () => {
    render(ReviewQueue, { props: sample()["done-later"]! });
    expect(
      screen
        .getByRole("link", { name: "Decide on 2 claims" })
        .getAttribute("href"),
    ).toBe("#review?round=later");
  });

  it("tells a queue without any claim from one that was worked through", () => {
    render(ReviewQueue, { props: sample().empty! });
    expect(
      screen.queryByRole("heading", { name: "No claim waits for a decision" }),
    ).not.toBeNull();
  });
});
