/** The server's HTML is the first client render, for the field and for the button. */
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  buildServer,
  type ServerBuild,
} from "../../../test-support/server-render.test.helpers";
import Host from "./GlobalSearch.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "GlobalSearch.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());

/** Without the markers, and without the empty `value` that Svelte takes off an input as it hydrates. */
const bare = (html: string) => html.replace(/<!--.*?-->| value=""/g, "");

it.each([
  ["the field", {}],
  ["the button", { iconOnly: true }],
])("%s hydrates as the server drew it", (_, props) => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render(props);
  const drawn = bare(target.innerHTML);
  const root = target.querySelector('[data-slot="global-search"]');
  const app = hydrate(Host, { target, props });
  flushSync();
  expect(bare(target.innerHTML)).toBe(drawn);
  expect(target.querySelector('[data-slot="global-search"]')).toBe(root);
  expect(warn).not.toHaveBeenCalled();
  void unmount(app);
  target.remove();
});
