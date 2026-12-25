/**
 * The server draws the time in the reader's own way, and a time typed before
 * the page came alive is taken over, also when the person has already left.
 */
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { buildServer, type ServerBuild } from "../../../test-support/server-render.test.helpers";
import Host from "./TimeField.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "TimeField.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());

it("shows the stored time on the server and keeps what was typed before hydration", () => {
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render({ start: "21:30", locale: "en-US" });
  const input = target.querySelector("input") as HTMLInputElement;
  expect(input.value).toBe("9:30 PM");
  expect(input.name).toBe("time");
  input.value = "8";

  const app = hydrate(Host, { target, props: { start: "21:30", locale: "en-US" } });
  flushSync();
  expect(target.querySelector("output")?.textContent).toBe("08:00");
  expect(input.value).toBe("8:00 AM");
  unmount(app);
  target.remove();
});
