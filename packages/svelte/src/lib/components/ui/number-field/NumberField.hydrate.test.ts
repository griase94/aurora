/**
 * A number typed into the server's HTML before the page came alive is taken
 * over, also when the person has already left the field.
 */
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { buildServer, type ServerBuild } from "../../../test-support/server-render.test.helpers";
import Host from "./NumberField.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "NumberField.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());

it("commits what was typed and left before hydration", () => {
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render({ start: 1.5 });
  const input = target.querySelector("input") as HTMLInputElement;
  expect(input.value).toBe("1,5");
  input.value = "8,5";

  const onCommit = vi.fn();
  const app = hydrate(Host, { target, props: { start: 1.5, onCommit } });
  flushSync();
  expect(target.querySelector("output")?.textContent).toBe("8.5");
  expect(onCommit).toHaveBeenCalledExactlyOnceWith(8.5);
  unmount(app);
  target.remove();
});
