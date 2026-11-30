/**
 * The Handbuch's story router (app#663): what a story sees where it saw
 * SvelteKit's `$app` mocks under @storybook/sveltekit, and the link clicks
 * `.storybook/RouterProvider.svelte` holds back, as MockProvider did.
 */
import { cleanup, render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import RouterProvider from "../../../../.storybook/RouterProvider.svelte";
import {
  beginStory,
  mockHistoryBack,
  pageAt,
  statefulPushState,
  storybookRouter,
  storyRouterParameters,
} from "./router.svelte.js";

afterEach(() => {
  cleanup();
  beginStory(undefined);
});

describe("storybookRouter", () => {
  it("starts a story at the preview's origin with no state", () => {
    beginStory(undefined);
    expect(storybookRouter.url.href).toBe(new URL(location.origin).href);
    expect(storybookRouter.state).toEqual({});
    expect(storyRouterParameters()).toEqual({});
  });

  it("starts where the story's parameters put its page", () => {
    beginStory({
      page: { ...pageAt("/app/mitglieder?q=a"), state: { sheet: "x" } },
    });
    expect(storybookRouter.url.pathname).toBe("/app/mitglieder");
    expect(storybookRouter.url.searchParams.get("q")).toBe("a");
    expect(storybookRouter.state).toEqual({ sheet: "x" });
  });

  it("hands goto, pushState and replaceState to the story's own functions and changes nothing itself", async () => {
    const goto = vi.fn();
    const pushState = vi.fn();
    const replaceState = vi.fn();
    beginStory({ page: pageAt("/a"), goto, pushState, replaceState });
    await storybookRouter.goto("/b", { replaceState: true });
    storybookRouter.pushState("", { sheet: "open" });
    storybookRouter.replaceState("", { sheet: "closed" });
    expect(goto).toHaveBeenCalledWith("/b", { replaceState: true });
    expect(pushState).toHaveBeenCalledWith("", { sheet: "open" });
    expect(replaceState).toHaveBeenCalledWith("", { sheet: "closed" });
    expect(storybookRouter.url.pathname).toBe("/a");
    expect(storybookRouter.state).toEqual({});
  });

  it("keeps no history of its own, so an overlay closes without going Back", () => {
    expect(storybookRouter.historyIndex()).toBeNull();
    expect(storybookRouter.hasShallowEntry()).toBe(false);
  });

  it("statefulPushState writes the state, and mockHistoryBack clears it until undone", () => {
    beginStory({ pushState: statefulPushState });
    storybookRouter.pushState("", { sheet: "open" });
    expect(storybookRouter.state).toEqual({ sheet: "open" });
    const back = history.back;
    const undo = mockHistoryBack();
    history.back();
    expect(storybookRouter.state).toEqual({});
    undo();
    expect(history.back).toBe(back);
  });

  it("pageAt seeds a URL on the fixture origin", () => {
    expect(pageAt("/app/x").url.href).toBe("https://app.example.test/app/x");
  });
});

describe("RouterProvider", () => {
  const links = createRawSnippet(() => ({
    render: () =>
      '<nav><a href="/app/rechnungen">R</a> <a href="/app/mitglieder/7">M</a> <a href="/elsewhere">E</a></nav>',
  }));

  it("holds every link click in the story and runs the handler for its href, exact or by pattern", () => {
    const exact = vi.fn();
    const pattern = vi.fn();
    const { getByText } = render(RouterProvider, {
      props: {
        hrefs: {
          "/app/rechnungen": exact,
          "^/app/mitglieder/\\d+$": { callback: pattern, asRegex: true },
        },
        children: links,
      },
    });
    const r = new MouseEvent("click", { bubbles: true, cancelable: true });
    getByText("R").dispatchEvent(r);
    const m = new MouseEvent("click", { bubbles: true, cancelable: true });
    getByText("M").dispatchEvent(m);
    expect(r.defaultPrevented).toBe(true);
    expect(m.defaultPrevented).toBe(true);
    expect(exact).toHaveBeenCalledWith("/app/rechnungen", r);
    expect(pattern).toHaveBeenCalledWith("/app/mitglieder/7", m);
    expect(exact).toHaveBeenCalledTimes(1);
  });

  it("stops listening when the story unmounts", () => {
    const exact = vi.fn();
    const { getByText, unmount } = render(RouterProvider, {
      props: { hrefs: { "/app/rechnungen": exact }, children: links },
    });
    const link = getByText("R");
    unmount();
    document.body.append(link);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    expect(exact).not.toHaveBeenCalled();
    link.remove();
  });
});
