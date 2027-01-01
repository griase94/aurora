/** The server draws the finished list, and the browser takes it over as it is. */
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  buildServer,
  type ServerBuild,
} from "../../../test-support/server-render.test.helpers";
import Host from "./GroupedList.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(
    join(import.meta.dirname, "GroupedList.test.svelte"),
  );
}, 60_000);
afterAll(() => server?.dispose());

it.each([{}, { loading: true }, { sticky: false }])(
  "hydrates %o without a mismatch",
  (props) => {
    const target = document.createElement("div");
    document.body.append(target);
    target.innerHTML = server.render(props);
    const root = target.querySelector('[data-slot="grouped-list"]');
    expect(root).not.toBeNull();
    const titles = () => [
      ...target.querySelectorAll('[data-slot="list-group-title"]'),
    ];
    const before = titles();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const app = hydrate(Host, { target, props });
    flushSync();
    expect(warn).not.toHaveBeenCalled();
    expect(target.querySelector('[data-slot="grouped-list"]')).toBe(root);
    expect(titles().every((t, i) => t === before[i])).toBe(true);
    warn.mockRestore();
    unmount(app);
    target.remove();
  },
);
