/** The server's HTML comes alive in place: the same elements, no mismatch, and working steps. */
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { buildServer, type ServerBuild } from "../../../test-support/server-render.test.helpers";
import Host from "./PeriodPicker.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "PeriodPicker.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());

it("takes over the server's elements and steps on", () => {
  const warn = vi.spyOn(console, "warn");
  const target = document.createElement("div");
  document.body.append(target);
  const props = { value: "2026-05", max: "2026-06" };
  target.innerHTML = server.render(props);
  const next = target.querySelector<HTMLElement>('[data-slot="period-picker-next"]')!;
  const app = hydrate(Host, { target, props });
  flushSync();
  expect(target.querySelector('[data-slot="period-picker-next"]')).toBe(next);
  expect(warn.mock.calls.flat().join(" ")).not.toContain("hydration");
  next.click();
  flushSync();
  expect(target.querySelector("output")!.textContent).toBe("2026-06");
  expect(next.getAttribute("aria-disabled")).toBe("true");
  void unmount(app);
  target.remove();
  warn.mockRestore();
});
