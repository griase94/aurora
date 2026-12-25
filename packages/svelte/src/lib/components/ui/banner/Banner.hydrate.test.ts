/**
 * The server's HTML is the first client render, and a banner that came with
 * the page is not announced while it hydrates, also on a page that has loaded.
 */
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { FRESH_DELAY_MS, resetAnnouncer } from "../../../a11y/announce.js";
import {
  buildServer,
  type ServerBuild,
} from "../../../test-support/server-render.test.helpers";
import Host from "./Banner.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "Banner.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());
afterEach(() => {
  resetAnnouncer();
  vi.restoreAllMocks();
});

const bare = (html: string) => html.replace(/<!--.*?-->/g, "");

/** The server has no page: with this test's own, the part would think somebody had just pressed something. */
function serverHtml(props: Record<string, unknown>): string {
  vi.stubGlobal("document", undefined);
  try {
    return server.render(props);
  } finally {
    vi.unstubAllGlobals();
  }
}

it.each([
  ["a sentence", {}],
  [
    "a title, an act and a close button",
    { title: "You are offline.", act: true, onDismiss: () => {} },
  ],
  ["the filled variant", { tone: "critical" as const, variant: "solid" as const }],
])("%s hydrates as the server drew it, without a word", async (_, props) => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(document, "readyState", "get").mockReturnValue("complete");
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = serverHtml(props);
  const drawn = bare(target.innerHTML);
  const root = target.querySelector('[data-slot="banner"]');

  const app = hydrate(Host, { target, props });
  flushSync();
  expect(bare(target.innerHTML)).toBe(drawn);
  expect(target.querySelector('[data-slot="banner"]')).toBe(root);
  expect(warn).not.toHaveBeenCalled();
  await new Promise((resolve) => setTimeout(resolve, FRESH_DELAY_MS + 50));
  for (const el of document.querySelectorAll("[data-aurora-live-region]"))
    expect(el.textContent).toBe("");

  void unmount(app);
  target.remove();
});
