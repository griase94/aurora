/** The script takes the server's card over and changes nothing in it. */
import { join } from "node:path";
import { flushSync, hydrate, tick, unmount } from "svelte";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  buildServer,
  type ServerBuild,
} from "../../../test-support/server-render.test.helpers";
import Host from "./card.test.svelte";

let server: ServerBuild;

beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "card.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());

it("hydrates without a mismatch, and the markup stays as it was", async () => {
  const props = {
    title: "Lease",
    href: "#lease",
    parts: ["aside" as const, "content" as const, "actions" as const],
  };
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render(props);
  const read = () => target.innerHTML.replace(/<!--.*?-->/g, "");
  const sent = read();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const app = hydrate(Host, { target, props });
  flushSync();
  await tick();
  const warnings = warn.mock.calls.map((call) => String(call[0]));
  warn.mockRestore();
  expect(warnings).toEqual([]);
  expect(read()).toBe(sent);
  await unmount(app);
  target.remove();
});
