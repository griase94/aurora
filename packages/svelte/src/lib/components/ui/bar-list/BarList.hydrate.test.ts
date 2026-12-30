/** The server draws the finished list, and the browser takes it over as it is. */
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  buildServer,
  type ServerBuild,
} from "../../../test-support/server-render.test.helpers";
import Host from "./BarList.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "BarList.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());

it("hydrates the server's rows without a mismatch", () => {
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render({});
  const rows = () => [
    ...target.querySelectorAll('[data-slot="bar-list-item"]'),
  ];
  const before = rows();
  expect(before).toHaveLength(4);
  expect(before[3]?.textContent).toContain("\u22121,240");
  const styles = before.map((li) => li.getAttribute("style"));

  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const app = hydrate(Host, { target });
  flushSync();
  expect(warn).not.toHaveBeenCalled();
  expect(rows().every((li, i) => li === before[i])).toBe(true);
  expect(rows().map((li) => li.getAttribute("style"))).toEqual(styles);
  warn.mockRestore();
  unmount(app);
  target.remove();
});

it.each([{ loading: true }, { own: true }])(
  "hydrates %o without a mismatch",
  (props) => {
    const target = document.createElement("div");
    document.body.append(target);
    target.innerHTML = server.render(props);
    const root = target.querySelector('[data-slot="bar-list"]');
    expect(root).not.toBeNull();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const app = hydrate(Host, { target, props });
    flushSync();
    expect(warn).not.toHaveBeenCalled();
    expect(target.querySelector('[data-slot="bar-list"]')).toBe(root);
    warn.mockRestore();
    unmount(app);
    target.remove();
  },
);
