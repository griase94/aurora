/**
 * The server's HTML is the first client render: hydration changes nothing and
 * warns about nothing.
 */
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { buildServer, type ServerBuild } from "../../../test-support/server-render.test.helpers";
import Host from "./Stepper.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "Stepper.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());

const ROWS = [
  { value: "check", label: "Check" },
  { value: "confirm", label: "Confirm", state: "blocked" as const, word: "2 receipts missing" },
  { value: "close", label: "Close" },
];
const bare = (html: string) => html.replace(/<!--.*?-->/g, "");

it.each([
  ["a rail with bodies", { rows: ROWS, value: "confirm", body: true }],
  ["an interactive rail", { rows: ROWS, value: "confirm", interactive: true }],
  ["a bar", { rows: ROWS, value: "confirm", interactive: true, layout: "bar" as const }],
  ["a course that has not begun", { rows: ROWS, layout: "bar" as const }],
])("%s hydrates as the server drew it", (_, props) => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render(props);
  const drawn = bare(target.innerHTML);
  const step = target.querySelector('[data-slot="stepper-step"]');

  const app = hydrate(Host, { target, props });
  flushSync();
  expect(bare(target.innerHTML)).toBe(drawn);
  expect(target.querySelector('[data-slot="stepper-step"]')).toBe(step);
  expect(warn).not.toHaveBeenCalled();

  unmount(app);
  target.remove();
  warn.mockRestore();
});
