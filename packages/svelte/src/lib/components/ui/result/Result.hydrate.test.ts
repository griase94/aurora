/**
 * The server's HTML is the first client render, and a result that came with
 * the page is no moment: nothing plays, the focus stays, nothing is said.
 */
import { flushSync, hydrate, mount, unmount } from "svelte";
import { join } from "node:path";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { FRESH_DELAY_MS, resetAnnouncer } from "../../../a11y/announce.js";
import {
  buildServer,
  type ServerBuild,
} from "../../../test-support/server-render.test.helpers";
import Result from "./Result.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "Result.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());
// The hardest case: hydration after the load event, on a page somebody has already pressed.
beforeEach(() => {
  Object.defineProperty(document, "readyState", {
    configurable: true,
    value: "complete",
  });
  Object.defineProperty(navigator, "userActivation", {
    configurable: true,
    value: { hasBeenActive: true },
  });
});

const bare = (html: string) => html.replace(/<!--.*?-->/g, "");
const markIn = (el: HTMLElement) =>
  el.querySelector<HTMLElement>('[data-slot="result-mark"]')!;

/** The server has no page: with this test's own, the part would think somebody had just pressed something. */
function serverHtml(props: Record<string, unknown>): string {
  vi.stubGlobal("document", undefined);
  try {
    return server.render(props);
  } finally {
    vi.unstubAllGlobals();
  }
}

function hydrated(props: Record<string, unknown>) {
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = serverHtml(props);
  const drawn = bare(target.innerHTML);
  const mark = markIn(target);
  const app = hydrate(Result, { target, props });
  flushSync();
  return {
    target,
    drawn,
    mark,
    change: (next: Record<string, unknown>) => {
      app.change(next);
      flushSync();
    },
    done: () => {
      void unmount(app);
      target.remove();
    },
  };
}

describe("a result that came with the page", () => {
  it.each([
    ["a success", {}],
    ["a success with its moment", { moment: "play" }],
    ["with all parts", { withDetails: true, withActions: true }],
    ["with an icon", { withIcon: true, tone: "open", mark: "edged" }],
    ["with the title to focus", { focusTitle: true, live: true }],
    ["a lone sign", { tone: "critical", mark: "plain", align: "start" }],
  ])("%s hydrates as the server drew it", (_, props) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { target, drawn, mark, done } = hydrated(props);
    expect(bare(target.innerHTML)).toBe(drawn);
    expect(markIn(target)).toBe(mark);
    expect(warn).not.toHaveBeenCalled();
    done();
    warn.mockRestore();
  });

  it("plays nothing and takes no focus; the next one in the same page does", () => {
    const first = hydrated({ focusTitle: true });
    expect(first.mark.dataset["moment"]).toBeUndefined();
    expect(document.activeElement).toBe(document.body);

    const target = document.createElement("div");
    document.body.append(target);
    const app = mount(Result, { target, props: { focusTitle: true } });
    flushSync();
    expect(markIn(target).dataset["moment"]).toBe("draw");
    expect(document.activeElement?.textContent?.trim()).toBe(
      "Expense submitted",
    );
    void unmount(app);
    target.remove();
    first.done();
  });
});

describe("what is said about a result that came with the page", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    resetAnnouncer();
    vi.useRealTimers();
  });
  const said = () => {
    vi.advanceTimersByTime(FRESH_DELAY_MS);
    return document.querySelector("[data-aurora-live-region]")?.textContent;
  };

  it("live alone says nothing on the load, and every new title after it", () => {
    const result = hydrated({ live: true });
    expect(said()).toBeFalsy();
    result.change({ title: "Expense approved", words: "It is paid today." });
    expect(said()).toBe("Expense approved. It is paid today.");
    result.done();
  });

  it("an open result that becomes a success plays and speaks, also with focusTitle", () => {
    const result = hydrated({ tone: "open", focusTitle: true, live: true });
    expect(said()).toBeFalsy();
    expect(result.mark.dataset["moment"]).toBeUndefined();
    result.change({ tone: "success", title: "Expense approved", words: "" });
    expect(result.mark.dataset["moment"]).toBe("draw");
    expect(said()).toBe("Expense approved");
    expect(document.activeElement).toBe(document.body);
    result.done();
  });
});
