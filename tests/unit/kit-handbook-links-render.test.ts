// @vitest-environment happy-dom
/**
 * The links a Handbook block renders stay inside the Handbook.
 *
 * A block runs in the preview document, `/handbook/iframe.html` in the composed
 * site. A link built as `/?path=…` (written out, concatenated, or from a
 * template) takes the whole window to the Atlas overview. A scan of the
 * bundle for that string cannot see every way to build it, so this renders the
 * blocks that link across pages at the composed address and reads the hrefs
 * they produce.
 */
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// react is the docs app's dependency, not the root's.
import { createRequire } from "node:module";
import { resolve } from "node:path";

const docsRequire = createRequire(
  resolve(__dirname, "../../apps/docs/package.json"),
);
const renderToStaticMarkup = docsRequire("react-dom/server")
  .renderToStaticMarkup as (element: unknown) => string;
const createElement = docsRequire("react").createElement as (
  type: unknown,
) => unknown;
import TaskDoors from "../../apps/docs/src/lib/kit/start/TaskDoors.svelte";

vi.mock("../../apps/docs/.storybook/blocks/use-kit", () => ({
  useKitPage: () => ({
    kit: {
      keymap: [
        {
          keys: "Arrow right",
          effect: "Moves on.",
          provenBy: "HTMLEscape",
        },
      ],
    },
    name: "Button",
    folder: undefined,
    idPrefix: "components-actions-button",
    // The id Storybook built for the export, which the slug would not guess.
    storyIds: ["components-actions-button--html-escape"],
  }),
}));

// @ts-expect-error vitest compiles the docs app's .tsx; the root tsconfig has no jsx setting
const { KitKeymap } = await import("../../apps/docs/.storybook/blocks/Keymap");

function at(url: string) {
  (
    window as unknown as { happyDOM: { setURL(u: string): void } }
  ).happyDOM.setURL(url);
}

const hrefs = (root: ParentNode) =>
  [...root.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")!);

beforeEach(() => at("https://aurora.test/handbook/iframe.html?id=x--docs"));
afterEach(() => {
  cleanup();
  at("about:blank");
});

describe("blocks that link across Handbook pages, rendered at /handbook/iframe.html", () => {
  it("Keymap's Proven-by links go to the manager under /handbook/", () => {
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(createElement(KitKeymap));
    const links = hrefs(host);
    expect(links.length).toBeGreaterThan(0);
    for (const h of links) expect(h.startsWith("/handbook/"), h).toBe(true);
  });

  it("Keymap links the story id the CSF file holds, not a slug of the export name", () => {
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(createElement(KitKeymap));
    expect(hrefs(host).some((h) => h.includes("html-escape"))).toBe(true);
  });

  it("the Start doors link only under /handbook/ or to nothing", () => {
    const { container } = render(TaskDoors, {});
    for (const h of hrefs(container))
      expect(
        h.startsWith("/handbook/") || h.startsWith("#") || /^https?:/.test(h),
        h,
      ).toBe(true);
  });
});
