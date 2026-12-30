/**
 * An action whose link is a file (`download`): the browser follows it in all
 * three places an action is drawn. The client router ignores a link with the
 * attribute, and the phone's sheet must not hand it to the router itself.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Download from "@lucide/svelte/icons/download";
import ToolbarActions from "./ToolbarActions.svelte";
import ToolbarOverflow from "./ToolbarOverflow.svelte";
import type { ToolbarAction } from "./tiers.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { historyRouter, type AuroraRouter } from "../_shared/aurora-router.js";

const goto = vi.fn(async () => {});
beforeEach(() => {
  history.replaceState(null, "");
  const router = historyRouter();
  setAuroraFallback({ router: Object.assign(Object.create(router), { goto }) });
});
afterEach(() => {
  cleanup();
  setAuroraFallback();
  goto.mockClear();
});

const file = (download?: boolean | string): ToolbarAction => ({
  id: "export",
  label: "Export",
  icon: Download,
  href: "/export/list.csv",
  inlineFrom: "lg",
  ...(download === undefined ? {} : { download }),
});

/** Clicks and says whether the browser would have followed the link. */
async function follows(el: HTMLElement): Promise<boolean> {
  let kept = true;
  const last = (e: Event) => {
    kept = !e.defaultPrevented;
    e.preventDefault(); // jsdom cannot navigate
  };
  window.addEventListener("click", last, { once: true });
  await fireEvent.click(el);
  return kept;
}

describe("a download action", () => {
  it.each([
    [true, ""],
    ["list.csv", "list.csv"],
    ["", ""],
    [false, null],
    [undefined, null],
  ])("inline: download=%j renders %j", (download, attribute) => {
    render(ToolbarActions, { props: { actions: [file(download)] } });
    const link = screen.getByTestId("export");
    expect(link.getAttribute("href")).toBe("/export/list.csv");
    expect(link.getAttribute("download")).toBe(attribute);
  });

  it("menu: the portalled item carries href and download", async () => {
    render(ToolbarOverflow, {
      props: { actions: [file("list.csv")], label: "More", placement: "row" },
    });
    const trigger = screen.getByTestId("toolbar-overflow");
    trigger.focus();
    await fireEvent.keyDown(trigger, { key: "Enter" });
    const item = await screen.findByTestId("export-menu");
    expect(item.getAttribute("href")).toBe("/export/list.csv");
    expect(item.getAttribute("download")).toBe("list.csv");
  });

  it("sheet: the browser follows it, the router does not, and the sheet closes", async () => {
    render(ToolbarOverflow, {
      props: { actions: [file(true)], label: "More", placement: "bar" },
    });
    await fireEvent.click(screen.getByTestId("list-head-overflow"));
    const item = await screen.findByTestId("export-menu");
    expect(item.getAttribute("download")).toBe("");
    expect(await follows(item)).toBe(true);
    expect(goto).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByTestId("export-menu")).toBeNull());
  });

  it("sheet: a file of another origin is followed and the sheet stays, so Back cannot cancel it", async () => {
    render(ToolbarOverflow, {
      props: {
        actions: [{ ...file(true), href: "https://files.example/list.csv" }],
        label: "More",
        placement: "bar",
      },
    });
    const back = vi.spyOn(history, "back");
    await fireEvent.click(screen.getByTestId("list-head-overflow"));
    const item = await screen.findByTestId("export-menu");
    expect(await follows(item)).toBe(true);
    await new Promise((r) => setTimeout(r, 20));
    expect(back).not.toHaveBeenCalled();
    expect(screen.queryByTestId("export-menu")).not.toBeNull();
    back.mockRestore();
  });

  it("sheet: an action goes Back over the sheet's entry, and never without one on top", async () => {
    const onclick = vi.fn();
    const back = vi.spyOn(history, "back");
    const run = async (router: Partial<AuroraRouter>) => {
      setAuroraFallback({ router: Object.assign(Object.create(historyRouter()), router) });
      render(ToolbarOverflow, {
        props: {
          actions: [{ id: "archive", label: "Archive", icon: Download, inlineFrom: "lg", onclick }],
          label: "More",
          placement: "bar",
        },
      });
      await fireEvent.click(screen.getByTestId("list-head-overflow"));
      await fireEvent.click(await screen.findByTestId("archive-menu"));
      await waitFor(() => expect(screen.queryByTestId("archive-menu")).toBeNull());
    };
    // The router has not added the entry yet: Back would leave the page.
    await run({ hasShallowEntry: () => false });
    expect(back).not.toHaveBeenCalled();
    cleanup();
    await run({});
    expect(back).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(onclick).toHaveBeenCalledTimes(2));
    back.mockRestore();
  });

  it("sheet: a page still goes through the router, once the sheet's entry has gone", async () => {
    render(ToolbarOverflow, {
      props: { actions: [file()], label: "More", placement: "bar" },
    });
    await fireEvent.click(screen.getByTestId("list-head-overflow"));
    const item = await screen.findByTestId("export-menu");
    const elsewhere = new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true });
    // happy-dom would follow it: only the component's own word counts.
    let left = true;
    window.addEventListener("click", (e) => ((left = !e.defaultPrevented), e.preventDefault()), { once: true });
    item.dispatchEvent(elsewhere);
    expect(left).toBe(true);
    expect(goto).not.toHaveBeenCalled();
    expect(await follows(item)).toBe(false);
    await waitFor(() => expect(goto).toHaveBeenCalledExactlyOnceWith("/export/list.csv"));
    await waitFor(() => expect(screen.queryByTestId("export-menu")).toBeNull());
  });
});
