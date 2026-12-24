/**
 * Tabs hydration parity: the server's HTML keeps every id and relation when
 * the client build takes it over, with no mismatch. A `TabPanel` elsewhere is
 * known only after mount, so only then does its tab name it.
 */
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { buildServer, type ServerBuild } from "../../../test-support/server-render.test.helpers";
import Harness from "./TabsItemsHarness.test.svelte";

let server: ServerBuild;

beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "TabsItemsHarness.test.svelte"));
}, 60_000);

afterAll(() => server?.dispose());

const WIRING = ["id", "role", "aria-controls", "aria-labelledby", "aria-describedby", "aria-selected", "tabindex", "hidden"];
const wiring = (root: Element) =>
  [...root.querySelectorAll("*")].flatMap((el) =>
    WIRING.filter((a) => el.hasAttribute(a)).map((a) => `${el.tagName.toLowerCase()} ${a}=${el.getAttribute(a)}`),
  );

it.each([
  ["the active panel only", {}],
  ["every panel", { keepMounted: true }],
])("%s: same ids and relations, no mismatch", (_name, props) => {
  const target = document.createElement("div");
  document.body.append(target);
  target.innerHTML = server.render({ ...props, elsewhere: false });
  const before = wiring(target);
  expect(before.filter((a) => a.includes("aria-controls")).length).toBeGreaterThan(0);

  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const app = hydrate(Harness, { target, props: { ...props, elsewhere: false } });
  flushSync();
  const messages = [...warn.mock.calls, ...error.mock.calls].map((c) => String(c[0]));
  warn.mockRestore();
  error.mockRestore();

  expect(messages.filter((m) => /hydrat/i.test(m))).toEqual([]);
  expect(wiring(target)).toEqual(before);
  unmount(app);
  target.remove();
});

it("the server names no panel it cannot see", () => {
  const html = server.render({});
  const list = html.slice(html.indexOf('id="second"'));
  expect(list).toContain('id="second-panel-details"');
  expect(list).not.toContain("aria-controls");
});
