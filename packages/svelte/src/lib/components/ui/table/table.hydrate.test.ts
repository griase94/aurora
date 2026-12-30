/** A table the server drew keeps its row height when the browser takes it over. */
import { flushSync, hydrate, tick, unmount } from "svelte";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import {
  buildServer,
  type ServerBuild,
} from "../../../test-support/server-render.test.helpers";
import Host from "./table.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "table.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());
afterEach(() => vi.unstubAllGlobals());

it.each([
  [{ innerControl: false }, undefined, undefined],
  [{ innerControl: false, rowUse: "read" }, "read", "read"],
  // Said wrongly: the press in its rows is found as the browser takes over.
  [{ rowUse: "read" }, "read", undefined],
] as const)("under a finger, %o", async (props, drawn, use) => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render(props);
  const root = target.querySelector<HTMLElement>('[data-slot="table"]')!;
  expect(root.dataset["rowUse"]).toBe(drawn);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const app = hydrate(Host, { target, props });
  flushSync();
  await tick();
  expect(warn).not.toHaveBeenCalled();
  expect(target.querySelector('[data-slot="table"]')).toBe(root);
  expect(root.dataset["rowUse"]).toBe(use);
  warn.mockRestore();
  unmount(app);
  target.remove();
});
