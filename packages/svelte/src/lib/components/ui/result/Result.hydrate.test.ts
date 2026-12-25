/**
 * The server's HTML is the first client render, and a result that came with
 * the page is no moment: nothing plays, the focus stays, nothing is said.
 */
import { flushSync, hydrate, mount, unmount } from "svelte";
import { join } from "node:path";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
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
// Hydration often runs after the load event: the state of the page alone does not tell.
beforeEach(
  () =>
    void Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "complete",
    }),
);

const bare = (html: string) => html.replace(/<!--.*?-->/g, "");
const markIn = (el: HTMLElement) =>
  el.querySelector<HTMLElement>('[data-slot="result-mark"]')!;

function hydrated(props: Record<string, unknown>) {
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render(props);
  const drawn = bare(target.innerHTML);
  const mark = markIn(target);
  const app = hydrate(Result, { target, props });
  flushSync();
  return {
    target,
    drawn,
    mark,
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
