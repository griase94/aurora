/**
 * The overview's rules about blocks that answer on their own: what a page
 * without anything yet leaves out, what is asked for again, and what is said
 * aloud after the reader's own try.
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

  it("keeps the work's place on a day when nothing waits", () => {
    render(Overview, { props: sample().quiet! });
    expect(heads()[0]).toBe("Waiting for you");
    expect(screen.queryByText("Nothing waits for you")).not.toBeNull();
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

  it("speaks a failure only after the reader's own try", async () => {
    const props = { ...sample().partial!, onretry: () => {} };
    const { rerender } = render(Overview, { props });
    expect(spoken.join()).not.toContain("did not load");
    await fireEvent.click(again());
    await rerender({ figures: "loading" });
    await rerender({ figures: "failed" });
    expect(spoken.join()).toContain("The figures did not load");
  });
});
