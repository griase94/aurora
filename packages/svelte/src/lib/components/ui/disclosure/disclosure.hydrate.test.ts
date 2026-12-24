/**
 * The server's row, taken over by the script: no mismatch, and a row that was
 * opened before the script arrived stays open.
 */
import { join } from "node:path";
import { flushSync, hydrate, tick, unmount } from "svelte";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  buildServer,
  type ServerBuild,
} from "../../../test-support/server-render.test.helpers";
import Group from "./disclosure.test.svelte";

let server: ServerBuild;

beforeAll(async () => {
  server = await buildServer(
    join(import.meta.dirname, "disclosure.test.svelte"),
  );
}, 60_000);
afterAll(() => server?.dispose());

it.each([
  ["as the server sent it", undefined],
  ["with a row opened before the script", "b"],
])("%s", async (_name, early) => {
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render({ type: "single", initial: "a" });
  const row = (key: string) => target.querySelector(`[data-testid="${key}"]`)!;
  const native = (key: string) => row(key).querySelector("details")!;
  if (early) {
    native("a").open = false; // the native name does this in a browser
    native(early).open = true;
  }

  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const onRow = vi.fn();
  const app = hydrate(Group, {
    target,
    props: { type: "single", initial: "a", onRow },
  });
  flushSync();
  await tick();
  await tick();
  flushSync();
  const mismatches = warn.mock.calls.filter((c) =>
    /hydrat/i.test(String(c[0])),
  );
  warn.mockRestore();

  expect(mismatches).toEqual([]);
  const open = early ?? "a";
  for (const key of ["a", "b", "c"]) {
    expect(native(key).open).toBe(key === open);
    expect(row(key).getAttribute("data-state")).toBe(
      key === open ? "open" : "closed",
    );
  }
  expect(onRow.mock.calls.length > 0).toBe(!!early);
  await unmount(app);
  target.remove();
});
