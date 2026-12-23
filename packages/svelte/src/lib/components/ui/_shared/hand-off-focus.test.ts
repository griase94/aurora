/** Focus moves on when the control that holds it goes away. */
import { cleanup, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import Host from "./hand-off-focus.test.svelte";

afterEach(cleanup);

const settle = async () => {
  await tick();
  await tick();
};
const named = (name: string) =>
  screen.getByRole(name === "Search" ? "textbox" : name.endsWith("row") ? "link" : "button", { name });

describe("handOffFocus", () => {
  it("goes to the first control that now stands at the place", async () => {
    const { rerender } = render(Host);
    named("Try again").focus();
    await rerender({ here: false });
    await settle();
    expect(document.activeElement).toBe(named("First row"));
  });

  it("goes to the last control before the place when nothing took it", async () => {
    const { rerender } = render(Host);
    named("Try again").focus();
    await rerender({ here: false, rows: false });
    await settle();
    expect(document.activeElement).toBe(named("Search"));
  });

  it("takes the caller's target first, and does nothing on false", async () => {
    let answer: () => HTMLElement | null | false = () => named("After");
    const first = render(Host, { props: { prefer: () => answer() } });
    named("Try again").focus();
    await first.rerender({ here: false });
    await settle();
    expect(document.activeElement).toBe(named("After"));
    first.unmount();

    answer = () => false;
    const second = render(Host, { props: { prefer: () => answer() } });
    named("Try again").focus();
    await second.rerender({ here: false });
    await settle();
    expect(document.activeElement).toBe(document.body);
  });

  it("leaves focus alone when the person is elsewhere, or nowhere", async () => {
    const { rerender } = render(Host);
    named("Try again").focus();
    named("After").focus();
    await settle();
    await rerender({ here: false });
    await settle();
    expect(document.activeElement).toBe(named("After"));

    await rerender({ here: true });
    named("Try again").focus();
    named("Try again").blur();
    await settle();
    await rerender({ here: false });
    await settle();
    expect(document.activeElement).toBe(document.body);
  });

  it("does nothing when the whole page goes", async () => {
    const chrome = document.createElement("button");
    document.body.prepend(chrome);
    const { unmount } = render(Host);
    named("Try again").focus();
    unmount();
    await settle();
    expect(document.activeElement).toBe(document.body);
    chrome.remove();
  });
});
