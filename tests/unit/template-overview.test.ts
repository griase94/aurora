/**
 * The overview's rules about blocks that answer on their own: what a page
 * without anything yet leaves out, what is asked for again, what is said
 * aloud after the reader's own try, and where the focus goes.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import type { ComponentProps } from "svelte";
import Overview from "../../packages/svelte/templates/overview/Overview.svelte";
import { states } from "../../packages/svelte/templates/overview/fixtures";

type Props = ComponentProps<typeof Overview>;

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../packages/svelte/src/lib/a11y/announce", async (original) => ({
  ...(await original<object>()),
  announce: (message: string) => spoken.push(message),
}));

const sample = (): Record<string, Props> => states({ go: () => {} });
const heads = () =>
  screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const again = () => screen.getByRole("button", { name: "Try again" });

afterEach(() => {
  cleanup();
  spoken.length = 0;
});

describe("overview: blocks that have nothing", () => {
  it("shows no figures and no payout on the first day, and calls the work a start", () => {
    render(Overview, { props: sample().first! });
    expect(heads()).toEqual(["Start here", "Latest claims"]);
    expect(screen.queryByRole("link", { name: "All claims" })).toBeNull();
  });

  it("does not announce figures that are on their way while there is no claim to count", () => {
    render(Overview, {
      props: { ...sample().first!, figures: "loading", payout: "loading" },
    });
    expect(heads()).toEqual(["Start here", "Latest claims"]);
  });

  it("does not call a day without work and without claims a start", () => {
    render(Overview, { props: { ...sample().first!, tasks: [] } });
    expect(heads()[0]).toBe("Waiting for you");
    expect(screen.queryByText("No claim waits for you")).not.toBeNull();
  });

  it("keeps the work's place on a day when nothing waits", () => {
    render(Overview, { props: sample().quiet! });
    expect(heads()[0]).toBe("Waiting for you");
    expect(screen.queryByText("No claim waits for you")).not.toBeNull();
  });
});

describe("overview: what leads", () => {
  const link = (name: string) => screen.getByRole("link", { name });

  it("gives the first task the page's one main button", () => {
    render(Overview, { props: sample().default! });
    expect(link("Start with the oldest").getAttribute("href")).toBe(
      "#claims?status=waiting",
    );
    expect(link("Start with the oldest").dataset.variant).toBe("primary");
    expect(link("Add the IBAN").dataset.variant).toBe("secondary");
    // The others are rows; the leading task is not there a second time.
    expect(
      screen.queryByRole("link", { name: "Ask for 4 receipts" }),
    ).not.toBeNull();
    expect(screen.getAllByText("Decide on 17 claims")).toHaveLength(1);
  });

  it("hands the main button to the payout on a day without work", () => {
    render(Overview, { props: sample().quiet! });
    expect(link("Check the payout").dataset.variant).toBe("primary");
  });

  it("does not light the way to a payout that nobody here can put right", () => {
    const props = sample().quiet!;
    const payout = props.payout as Extract<Props["payout"], { on: string }>;
    render(Overview, {
      props: {
        ...props,
        payout: {
          ...payout,
          checks: [{ ok: false, label: "The bank is closed that day" }],
        },
      },
    });
    expect(link("Check the payout").dataset.variant).toBe("secondary");
  });

  it("offers what puts a blocked payout right, once, and the payout itself as a way in", () => {
    render(Overview, { props: sample().default! });
    expect(link("Add the IBAN").getAttribute("href")).toBe(
      "#people/leopold-ashgrove",
    );
    expect(link("Check the payout").dataset.variant).toBeUndefined();
  });

  it("keeps the second thing to put right beside its own line", () => {
    render(Overview, { props: sample().long! });
    expect(link("Ask for the IBANs").dataset.variant).toBe("secondary");
    expect(link("Split the payout").dataset.variant).toBeUndefined();
  });

  it("says no amount twice", () => {
    render(Overview, { props: sample().default! });
    // Without a context the amounts are plain numbers.
    for (const amount of ["4,468.60", "1,611.00"])
      expect(document.body.textContent!.split(amount), amount).toHaveLength(2);
  });
});

describe("overview: how amounts and days are written", () => {
  it("sets the cents of the one large amount a step quieter, and keeps the amount whole", () => {
    const { container } = render(Overview, { props: sample().default! });
    const cents = [...container.querySelectorAll(".text-figure-cents")].find(
      (run) => run.parentElement!.textContent!.includes("4,468"),
    );
    expect(cents?.textContent).toBe(".60");
    // Written as text, an amount takes euros where the app names no currency.
    expect(cents?.parentElement?.textContent).toBe("€4,468.60");
  });

  it("leaves the year out of this year's days, and only of those", () => {
    const props = sample().default!;
    const latest = props.latest as Extract<Props["latest"], unknown[]>;
    render(Overview, {
      props: {
        ...props,
        latest: [latest[0]!, { ...latest[1]!, submittedAt: "2025-12-30" }],
      },
    });
    const meta = (what: string) =>
      screen.getByText(what).closest('[role="listitem"]')!.textContent;
    expect(meta(latest[0]!.what)).not.toContain("2026");
    expect(meta(latest[1]!.what)).toContain("2025");
  });
});

describe("overview: what did not load", () => {
  it("asks again for the one block that failed", async () => {
    const onretry = vi.fn();
    render(Overview, { props: { ...sample().partial!, onretry } });
    await fireEvent.click(again());
    expect(onretry).toHaveBeenCalledExactlyOnceWith(["figures"]);
  });

  it("says it once and asks for everything when nothing came", async () => {
    const onretry = vi.fn();
    render(Overview, { props: { ...sample().error!, onretry } });
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    await fireEvent.click(again());
    expect(onretry).toHaveBeenCalledExactlyOnceWith([
      "tasks",
      "figures",
      "payout",
      "latest",
    ]);
  });

  it("speaks the failure that follows the reader's own try, and no other", async () => {
    const props = { ...sample().partial!, onretry: () => {} };
    const { rerender } = render(Overview, { props });
    expect(spoken.join()).not.toContain("did not load");
    // Not at the press: that failure is the one just read.
    await fireEvent.click(again());
    expect(spoken.join()).not.toContain("did not load");
    await rerender({ figures: "loading" });
    await rerender({ figures: "failed" });
    expect(spoken.join()).toContain("The figures did not load");
    // Answered since: a later failure is nobody's try.
    await rerender({ figures: "loading" });
    await rerender({ figures: sample().default!.figures });
    spoken.length = 0;
    await rerender({ figures: "failed" });
    expect(spoken.join()).not.toContain("did not load");
  });

  it("gives the focus to the block's heading when the pressed button goes", async () => {
    const { rerender } = render(Overview, {
      props: { ...sample().partial!, onretry: () => {} },
    });
    again().focus();
    await fireEvent.click(again());
    expect(document.activeElement).toBe(again());
    await rerender({ figures: "loading" });
    expect(document.activeElement?.textContent).toBe("How things stand");
  });

  it("gives the focus to the page's heading when nothing had come", async () => {
    const { rerender } = render(Overview, {
      props: { ...sample().error!, onretry: () => {} },
    });
    again().focus();
    await fireEvent.click(again());
    await rerender(sample().loading!);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1, name: "Overview" }),
    );
    // Still down: that heading is gone, and the one that says so takes its place.
    await rerender(sample().error!);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", {
        level: 1,
        name: "The overview did not load",
      }),
    );
  });

  it("keeps a block the reader asked for on a day without claims, and the focus when it has nothing", async () => {
    const { rerender } = render(Overview, {
      props: { ...sample().first!, payout: "failed", onretry: () => {} },
    });
    again().focus();
    await fireEvent.click(again());
    await rerender({ payout: "loading" });
    expect(document.activeElement?.textContent).toBe("Next payout");
    await rerender({ payout: null });
    expect(heads()).toEqual(["Start here", "Latest claims"]);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1, name: "Overview" }),
    );
  });
});

describe("overview: a figure beside the same amount at another time", () => {
  it("says the change in words, and only where there is one to compare with", () => {
    render(Overview, { props: sample().default! });
    expect(
      screen.getAllByText("8% more than this time last year"),
    ).toHaveLength(1);
    expect(document.querySelectorAll('[data-slot="delta"]')).toHaveLength(1);
  });

  it("draws how much of the budget is gone, and says it when it is overspent", () => {
    render(Overview, { props: sample().default! });
    const used = () => screen.getByRole("meter", { name: "Used" });
    expect(used().getAttribute("aria-valuetext")).toContain("76%");
    expect(
      screen.getByRole("link", { name: /Left in the budget.*76%/ }),
    ).not.toBeNull();
    cleanup();
    render(Overview, { props: sample().long! });
    expect(used().getAttribute("aria-valuetext")).toContain("over the limit");
  });
});
