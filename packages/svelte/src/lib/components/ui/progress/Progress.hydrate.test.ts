/**
 * The server's HTML is the first client render: hydration changes nothing and
 * warns about nothing.
 */
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { buildServer, type ServerBuild } from "../../../test-support/server-render.test.helpers";
import Progress from "./Progress.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "Progress.svelte"));
}, 60_000);
afterAll(() => server?.dispose());

const base = { label: "Uploading receipt.pdf", value: 40 };
const bare = (html: string) => html.replace(/<!--.*?-->/g, "");

it.each([
  ["a job that has not shown yet", base],
  ["a running job", { ...base, delay: "none" as const }],
  ["a job without a share", { ...base, value: null, delay: "none" as const }],
  ["a failed job", { ...base, state: "failed" as const, onRetry: () => {} }],
  ["a job that is done", { ...base, state: "done" as const }],
])("%s hydrates as the server drew it", (_, props) => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render(props);
  const drawn = bare(target.innerHTML);
  const root = target.querySelector('[data-slot="progress"]');

  const app = hydrate(Progress, { target, props });
  flushSync();
  expect(bare(target.innerHTML)).toBe(drawn);
  expect(target.querySelector('[data-slot="progress"]')).toBe(root);
  expect(warn).not.toHaveBeenCalled();

  void unmount(app);
  target.remove();
  warn.mockRestore();
});
