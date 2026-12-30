/**
 * The period close's rules: one main button that is always the next step, a
 * month that is only closed after a question, a reason for every reopening,
 * and a refusal that stands where the reader is. The Atlas swaps whole states
 * and cannot show a sequence of props, so these tests rerender the mounted
 * screen the way a route's load and form action do.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte";
import type { ComponentProps } from "svelte";
import { posted } from "../../packages/svelte/src/lib/test-support/posted.test.helpers";
import PeriodClose from "../../packages/svelte/templates/period-close/PeriodClose.svelte";
import { states } from "../../packages/svelte/templates/period-close/fixtures";

type Props = ComponentProps<typeof PeriodClose>;

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../packages/svelte/src/lib/a11y/announce", async (original) => ({
  ...(await original<object>()),
  announce: (message: string) => spoken.push(message),
}));

const sample = (): Record<string, Props> => states({ go: () => {} });
/** The screen in a state, with its posts taken over: what each one said. */
function open(state: string, more: Partial<Props> = {}) {
  const posts: object[] = [];
  const onact: Props["onact"] = (act, event) => {
    event.preventDefault();
    const post = posted(event.currentTarget as HTMLFormElement);
    posts.push({ act, ...Object.fromEntries(post) });
  };
  const props = { ...sample()[state]!, onact, ...more };
  return { posts, props, ...render(PeriodClose, { props }) };
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const answer = () => screen.getAllByRole("heading", { level: 2 })[0]!;
const dialog = () =>
  screen.queryByRole("alertdialog") ?? screen.queryByRole("dialog");
const inDialog = () => within(dialog()!);

/** jsdom has no layout and no scrolling. */
const seen = vi.fn();
Element.prototype.scrollIntoView = seen;

afterEach(() => {
  cleanup();
  seen.mockClear();
  spoken.length = 0;
});

describe("period close: the answer", () => {
  it.each([
    ["default", "2 things keep August open"],
    ["refused", "One thing keeps August open"],
    ["ready", "August can be closed"],
    ["closed", "August is closed"],
    ["before", "July is closed"],
    ["reopened", "August is open again"],
    ["running", "September is still running"],
    // Another year says so.
    ["empty", "January 2024 can be closed"],
  ])("says how the month stands: %s", (state, words) => {
    open(state);
    expect(answer().textContent).toBe(words);
  });

  it("puts what is missing first, whatever the order it came in", () => {
    const { container } = open("default");
    const rows = [
      ...container.querySelectorAll(
        '[data-slot="checklist"] li, [data-testid="checklist"] li',
      ),
    ];
    expect(rows[0]!.textContent).toContain("3 claims wait for a decision");
    expect(rows[1]!.textContent).toContain("One payment came back");
    expect(rows[2]!.textContent).toContain("July is closed");
  });
});

describe("period close: the next step", () => {
  it("is the first thing that is missing; the others keep a link of their own", () => {
    open("default");
    expect(
      screen.getAllByRole("link", { name: /Decide on 3 claims/ }),
    ).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: /Send it again/ })).toHaveLength(
      1,
    );
    expect(screen.queryByRole("button", { name: /^Close/ })).toBeNull();
  });

  it("goes on to what can be put right when the first thing cannot", () => {
    const { props } = open("default");
    cleanup();
    const [first, ...rest] = props.month!.checks.filter((c) => !c.ok);
    open("default", {
      month: {
        ...props.month!,
        checks: [{ ...first!, fixHref: undefined }, ...rest],
      },
    });
    expect(screen.getAllByRole("link", { name: /Send it again/ })).toHaveLength(
      1,
    );
    expect(screen.queryByRole("link", { name: /Decide/ })).toBeNull();
  });

  it("offers nothing to somebody who may not close, and names who can", () => {
    for (const state of ["default", "ready", "closed"]) {
      open(state, { closers: ["Imani Rookwood"] });
      expect(
        screen.queryByRole("button", { name: /^(Close|Reopen)/ }),
      ).toBeNull();
      expect(
        screen.queryByRole("link", { name: /Decide|Send it again/ }),
      ).toBeNull();
      if (state !== "closed")
        expect(
          screen.queryByText(
            state === "ready"
              ? "Imani Rookwood can close it."
              : "Imani Rookwood can close it once that is settled.",
          ),
        ).not.toBeNull();
      cleanup();
    }
  });

  it("tells somebody who may not close a reopened month who does, not to do it", () => {
    open("reopened", { closers: ["Imani Rookwood"] });
    expect(
      screen.queryByText("It is closed again once this is put right."),
    ).not.toBeNull();
    expect(
      screen.queryByText("Imani Rookwood can close it then."),
    ).not.toBeNull();
    expect(
      screen.queryByRole("link", { name: "Go to the bookings" }),
    ).toBeNull();
  });

  it("does not close a month that still runs, even with everything settled", () => {
    const { props } = open("running");
    cleanup();
    open("running", { month: { ...props.month!, checks: [] } });
    expect(screen.queryByRole("button", { name: /^Close/ })).toBeNull();
  });
});

describe("period close: what the page may claim", () => {
  const figures = () =>
    screen.getAllByRole("heading", { level: 2 })[1]!.textContent;
  const compared = () => screen.queryByText(/vs July/) !== null;

  it.each([
    ["default", "August so far", false],
    ["refused", "August so far", false],
    ["reopened", "August so far", false],
    ["ready", "What August came to", true],
    ["closed", "What August came to", true],
  ])(
    "calls the figure final, and compares it, only once nothing is missing: %s",
    (state, words, compares) => {
      open(state);
      expect(figures()).toBe(words);
      expect(compared()).toBe(compares);
    },
  );

  it("adds up what came in and what went out", () => {
    const { props } = open("default");
    const [came, went] = screen
      .getAllByRole("definition")
      .map((dd) => dd.textContent);
    expect(came).toBe("€7,495.00");
    expect(went).toMatch(/^[-−]€5,960\.60$/);
    expect(props.month!.leftCents).toBe(749_500 - 596_060);
  });

  it("keeps both sums right with an Other for each direction", () => {
    const { month } = sample().default!;
    const flows = [
      ...month!.flows,
      { id: "other-in", label: "Other", cents: 50_000 },
      { id: "other-out", label: "Other", cents: -30_000 },
    ];
    open("default", {
      month: { ...month!, flows, leftCents: month!.leftCents + 20_000 },
    });
    const [came, went] = screen
      .getAllByRole("definition")
      .map((dd) => dd.textContent);
    expect(came).toBe("€7,995.00");
    expect(went).toMatch(/^[-−]€6,260\.60$/);
    expect(screen.getAllByText("Other")).toHaveLength(2);
  });

  it("leads from a reopened month to its bookings, with closing it as the second choice", () => {
    open("reopened");
    const go = screen.getByRole("link", { name: "Go to the bookings" });
    expect(go.dataset.variant).toBe("primary");
    expect(button(/^Close August/).dataset.variant).toBe("secondary");
  });

  it("reopens only the last closed month, and says which one that is", () => {
    open("closed", { closedMonths: ["2026-08", "2026-09"] });
    expect(screen.queryByRole("button", { name: /^Reopen/ })).toBeNull();
    expect(screen.queryByText(/September comes first/)).not.toBeNull();
  });
});

describe("period close: closing", () => {
  it("asks first, posts the month, and lands on the heading that says it is closed", async () => {
    const { posts, props, rerender } = open("ready");
    await press(/^Close August/);
    expect(posts).toEqual([]);
    await fireEvent.click(
      inDialog().getByRole("button", { name: "Close August" }),
    );
    expect(posts).toEqual([{ act: "close", period: "2026-08" }]);
    await rerender({ pending: "close" });
    expect(dialog()?.dataset.state).toBe("open");
    await rerender({ ...props, pending: null, month: sample().closed!.month });
    await waitFor(() => expect(dialog()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(answer()));
    expect(answer().textContent).toBe("August is closed");
    expect(seen.mock.contexts).toContain(answer());
  });

  it("keeps the question open when it is refused and could be asked again", async () => {
    const { posts, rerender } = open("ready");
    await press(/^Close August/);
    const yes = () => inDialog().getByRole("button", { name: "Close August" });
    await fireEvent.click(yes());
    await rerender({ pending: "close" });
    const refusal = {
      ok: false,
      act: "close",
      period: "2026-08",
      message: "The books are being saved. Try again in a minute.",
    } as const;
    await rerender({ pending: null, refusal });
    expect(inDialog().queryByText(refusal.message)).not.toBeNull();
    await fireEvent.click(yes());
    expect(posts).toHaveLength(2);
  });

  it("goes back to the page when something came in between, and says what", async () => {
    const { rerender } = open("ready");
    await press(/^Close August/);
    await fireEvent.click(
      inDialog().getByRole("button", { name: "Close August" }),
    );
    await rerender({ pending: "close" });
    const { month, refusal } = sample().refused!;
    await rerender({ pending: null, month, refusal });
    await waitFor(() => expect(dialog()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(answer()));
    expect(answer().textContent).toBe("One thing keeps August open");
    expect(screen.queryByText("August was not closed")).not.toBeNull();
    // The button says "Working…" by itself. The notice on the page is quiet, so the refusal is said once.
    expect(screen.queryByRole("alert")).toBeNull();
    expect(spoken.filter((words) => words === refusal!.message)).toHaveLength(
      1,
    );
  });

  it("leaves a refusal behind with the month it was about", async () => {
    const { rerender } = open("refused");
    expect(screen.queryByText("August was not closed")).not.toBeNull();
    const { period, month } = sample().running!;
    await rerender({ period, month });
    expect(screen.queryByText(/was not closed/)).toBeNull();
  });
});

describe("period close: reopening", () => {
  it("needs a reason, and posts it with the month", async () => {
    const { posts, rerender, props } = open("closed");
    await press(/^Reopen August/);
    const go = () => inDialog().getByRole("button", { name: "Reopen August" });
    const why = () => inDialog().getByRole<HTMLTextAreaElement>("textbox");
    await fireEvent.click(go());
    expect(posts).toEqual([]);
    expect(
      inDialog().queryByText("Say why it has to be open again."),
    ).not.toBeNull();
    expect(document.activeElement).toBe(why());
    await fireEvent.input(why(), { target: { value: "Booked twice." } });
    await fireEvent.click(go());
    expect(posts).toEqual([
      { act: "reopen", period: "2026-08", reason: "Booked twice." },
    ]);
    await rerender({ pending: "reopen" });
    await rerender({
      ...props,
      pending: null,
      month: sample().reopened!.month,
    });
    await waitFor(() => expect(dialog()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(answer()));
  });

  it("keeps the reason through a refusal, and forgets it with the month", async () => {
    const { rerender, posts } = open("closed");
    await press(/^Reopen August/);
    const why = () => inDialog().getByRole<HTMLTextAreaElement>("textbox");
    await fireEvent.input(why(), { target: { value: "Booked twice." } });
    await fireEvent.click(
      inDialog().getByRole("button", { name: "Reopen August" }),
    );
    await rerender({ pending: "reopen" });
    await rerender({
      pending: null,
      refusal: {
        ok: false,
        act: "reopen",
        period: "2026-08",
        message: "The year is closed.",
      },
    });
    expect(posts).toHaveLength(1);
    expect(inDialog().queryByText("The year is closed.")).not.toBeNull();
    expect(why().value).toBe("Booked twice.");
    const july = { ...sample().closed!.month!, period: "2026-07" };
    await fireEvent.click(inDialog().getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(dialog()).toBeNull());
    await rerender({
      period: "2026-07",
      month: july,
      closedMonths: ["2026-07"],
      refusal: null,
    });
    await press(/^Reopen July/);
    expect(why().value).toBe("");
  });
});

/** Another month in the state of a sample. */
const other = (state: string, period: string) => ({
  period,
  closedMonths: [period],
  month: { ...sample()[state]!.month!, period },
});
const gone = () => waitFor(() => expect(dialog()).toBeNull());

describe("period close: what a dialog is about", () => {
  it.each([
    ["ready", /^Close August/],
    ["closed", /^Reopen August/],
  ])(
    "a question asked in one month does not reach the next: %s",
    async (state, opener) => {
      const { rerender, posts } = open(state);
      await press(opener);
      await rerender(other(state, "2026-07"));
      await gone();
      expect(posts).toEqual([]);
    },
  );

  it("types nothing into the next month", async () => {
    const { rerender } = open("closed");
    await press(/^Reopen August/);
    const why = () => inDialog().getByRole<HTMLTextAreaElement>("textbox");
    await fireEvent.input(why(), { target: { value: "Booked twice." } });
    await rerender(other("closed", "2026-07"));
    await gone();
    await press(/^Reopen July/);
    expect(why().value).toBe("");
  });

  it("stays, with its reason, while the month is loaded again after a post", async () => {
    const { rerender, props } = open("closed");
    await press(/^Reopen August/);
    const why = () => inDialog().getByRole<HTMLTextAreaElement>("textbox");
    await fireEvent.input(why(), { target: { value: "Booked twice." } });
    await rerender({ pending: "reopen", month: undefined });
    await rerender({ pending: null, month: props.month });
    expect(dialog()?.dataset.state).toBe("open");
    expect(why().value).toBe("Booked twice.");
  });

  it("goes when the right to do it is gone", async () => {
    for (const [state, opener] of [
      ["ready", /^Close August/],
      ["closed", /^Reopen August/],
    ] as const) {
      const { rerender } = open(state);
      await press(opener);
      await rerender({ closers: ["Imani Rookwood"] });
      await gone();
      cleanup();
    }
  });

  it("goes when a later month was closed meanwhile, and says why it was refused", async () => {
    const { rerender } = open("closed");
    await press(/^Reopen August/);
    const refusal = {
      ok: false,
      act: "reopen",
      period: "2026-08",
      message: "September was closed a moment ago.",
    } as const;
    await rerender({ refusal, closedMonths: ["2026-08", "2026-09"] });
    await gone();
    expect(screen.queryByText(refusal.message)).not.toBeNull();
    expect(spoken).toEqual([refusal.message]);
    cleanup();
    // The same after a post that loads the page: no dialog that could only be refused again.
    open("closed", { refusal, closedMonths: ["2026-08", "2026-09"] });
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(answer());
  });

  it("does not close the next month with a press while the question leaves", async () => {
    const { rerender, posts } = open("ready");
    await press(/^Close August/);
    const yes = inDialog().getByRole("button", { name: "Close August" });
    await rerender(other("ready", "2026-07"));
    await fireEvent.click(yes);
    expect(posts).toEqual([]);
  });

  it("does not reopen a month with a press while its dialog leaves", async () => {
    const { rerender, posts } = open("closed");
    await press(/^Reopen August/);
    await fireEvent.input(inDialog().getByRole("textbox"), {
      target: { value: "Booked twice." },
    });
    const yes = inDialog().getByRole("button", { name: "Reopen August" });
    await rerender(other("closed", "2026-07"));
    await fireEvent.click(yes);
    expect(posts).toEqual([]);
  });

  it("shows no figures and offers no act while the month in the address is not the one that came", async () => {
    const { rerender } = open("ready");
    await rerender({ period: "2026-07" });
    expect(screen.queryByRole("button", { name: /^Close/ })).toBeNull();
    expect(screen.queryByText("Membership fees")).toBeNull();
  });
});

describe("period close: a post that loads the page", () => {
  it.each([
    [
      "ready",
      /^Close August/,
      "/month-end?month=2026-08",
      "/month-end?month=2026-08&/close",
    ],
    [
      "closed",
      /^Reopen August/,
      "/month-end/2026-08",
      "/month-end/2026-08?/reopen",
    ],
  ] as const)(
    "keeps the month in the address: %s",
    async (state, name, at, action) => {
      open(state, { periodHref: () => at });
      await press(name);
      const forms = [...document.querySelectorAll("form")];
      expect(forms.map((form) => form.getAttribute("action"))).toEqual([
        action,
      ]);
    },
  );

  it("takes a press again when the page it was to load never came", async () => {
    const sent = vi.fn();
    const stay = (event: Event) => event.preventDefault();
    window.addEventListener("submit", stay);
    open("ready", { onact: sent });
    const yes = () => inDialog().getByRole("button", { name: "Close August" });
    await press(/^Close August/);
    await fireEvent.click(yes());
    await fireEvent.click(yes());
    expect(sent).toHaveBeenCalledOnce();
    await fireEvent.click(inDialog().getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(dialog()).toBeNull());
    await press(/^Close August/);
    await fireEvent.click(yes());
    window.removeEventListener("submit", stay);
    expect(sent).toHaveBeenCalledTimes(2);
  });

  it("comes back from a refused reopening with the dialog, the reason typed and why", () => {
    open("closed", {
      refusal: {
        ok: false,
        act: "reopen",
        period: "2026-08",
        message: "The year is closed.",
        reason: "Booked twice.",
      },
    });
    expect(inDialog().getByRole<HTMLTextAreaElement>("textbox").value).toBe(
      "Booked twice.",
    );
    expect(inDialog().queryByText("The year is closed.")).not.toBeNull();
  });

  it("comes back from a refused closing at the heading, and says why", () => {
    open("refused");
    expect(document.activeElement).toBe(answer());
    expect(spoken).toEqual([sample().refused!.refusal!.message]);
  });

  it("goes once, also when the button is pressed twice", async () => {
    const { posts } = open("ready");
    await press(/^Close August/);
    const yes = inDialog().getByRole("button", { name: "Close August" });
    await fireEvent.click(yes);
    await fireEvent.click(yes);
    expect(posts).toHaveLength(1);
  });

  it("does not hold up the next act once the answer is there", async () => {
    const { posts, rerender } = open("ready");
    await press(/^Close August/);
    await fireEvent.click(
      inDialog().getByRole("button", { name: "Close August" }),
    );
    await rerender({ month: sample().closed!.month });
    await gone();
    await press(/^Reopen August/);
    await fireEvent.input(inDialog().getByRole("textbox"), {
      target: { value: "Booked twice." },
    });
    await fireEvent.click(
      inDialog().getByRole("button", { name: "Reopen August" }),
    );
    expect(posts).toHaveLength(2);
  });
});

describe("period close: a refusal after the question was given up", () => {
  const refusal = {
    ok: false,
    act: "close",
    period: "2026-08",
    message: "The books are being saved. Try again in a minute.",
  } as const;
  const alerts = () => screen.queryAllByRole("alert", { hidden: true });

  it("is said once, although no dialog is there to show it", async () => {
    const { rerender } = open("ready");
    await press(/^Close August/);
    await fireEvent.click(
      inDialog().getByRole("button", { name: "Close August" }),
    );
    await fireEvent.click(inDialog().getByRole("button", { name: "Cancel" }));
    await gone();
    await rerender({ refusal });
    expect(screen.queryByText(refusal.message)).not.toBeNull();
    expect(spoken).toEqual([refusal.message]);
  });

  it("is said by the page alone while the dialog is still leaving", async () => {
    const { rerender } = open("ready");
    await press(/^Close August/);
    await fireEvent.click(inDialog().getByRole("button", { name: "Cancel" }));
    expect(dialog()).not.toBeNull();
    await rerender({ refusal });
    expect(alerts()).toHaveLength(0);
    await gone();
    expect(spoken).toEqual([refusal.message]);
  });

  it("is said when the act goes and the focus had come from elsewhere", async () => {
    const { month, closedMonths } = sample().closed!;
    const { rerender } = open("closed", { month: undefined });
    // The dialog opens by itself, over something that is still there when it leaves.
    const elsewhere = screen
      .getAllByRole("button")
      .find((at) => !at.hasAttribute("disabled"))!;
    elsewhere.focus();
    const first = {
      ok: false,
      act: "reopen",
      period: "2026-08",
      message: "The books are being saved.",
    } as const;
    await rerender({ month, refusal: first });
    expect(dialog()).not.toBeNull();
    const second = { ...first, message: "September was closed just now." };
    await rerender({
      refusal: second,
      closedMonths: [...closedMonths, "2026-09"],
    });
    await gone();
    await waitFor(() => expect(spoken).toEqual([second.message]));
  });

  it("is not said again on the way back to the month when the dialog has shown it", async () => {
    const { props, rerender } = open("ready");
    await press(/^Close August/);
    await rerender({ refusal });
    expect(inDialog().queryByText(refusal.message)).not.toBeNull();
    await fireEvent.click(inDialog().getByRole("button", { name: "Cancel" }));
    await gone();
    const july = sample().before!;
    await rerender({ period: july.period, month: july.month });
    await rerender({ period: props.period, month: props.month });
    expect(screen.queryByText(refusal.message)).not.toBeNull();
    expect(spoken).toEqual([]);
  });

  it("is said when it comes with its month while a question about another one is open", async () => {
    const { period, month } = sample().ready!;
    const july = { ...month!, period: "2026-07" };
    const { rerender } = open("ready", { period: "2026-07", month: july });
    const kept = button(/^Close July/);
    await fireEvent.click(kept);
    await rerender({ period, month, refusal });
    await gone();
    // The same button stands for August now, so the focus goes back to it and not to the heading.
    expect(kept.isConnected).toBe(true);
    expect(spoken).toEqual([refusal.message]);
  });
});

describe("period close: loading again", () => {
  it("reads the page from its heading, and says a second failure", async () => {
    const problem = sample().error!.problem!;
    const { rerender } = open("error", { onretry: () => {} });
    await press("Try again");
    await rerender({ problem: null });
    await rerender({ problem: { ...problem } });
    expect(spoken).toEqual([problem.description]);
    expect(document.activeElement?.tagName).toBe("H1");
  });

  it("reads the page from its heading once the month is there, and leaves a later failure alone", async () => {
    const { month } = sample().default!;
    const { rerender } = open("error", { onretry: () => {} });
    await press("Try again");
    await rerender({ problem: null });
    await rerender({ month });
    const head = document.activeElement as HTMLElement;
    expect(head.tagName).toBe("H1");
    head.blur();
    await rerender({ month: undefined });
    await rerender({ problem: sample().error!.problem! });
    expect(document.activeElement).toBe(document.body);
    expect(spoken).toEqual([]);
  });
});
