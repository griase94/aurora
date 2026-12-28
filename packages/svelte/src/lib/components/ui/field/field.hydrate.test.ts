/**
 * Field hydration parity: the server's HTML, hydrated by the client build of
 * the same component, keeps every id and wiring attribute and logs no
 * mismatch. This file runs in the DOM; the server half is a server build of
 * the harness (`test-support/server-render.test.helpers.ts`).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { buildServer, type ServerBuild } from "../../../test-support/server-render.test.helpers";
import Harness from "./FieldHarness.test.svelte";

let server: ServerBuild;

beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "FieldHarness.test.svelte"));
}, 60_000);

afterAll(() => server?.dispose());

/** Each element's wiring attributes, in document order. */
const WIRING = ["id", "for", "aria-describedby", "aria-labelledby", "aria-invalid", "aria-required", "required", "disabled", "name"];
function wiring(root: Element): string[] {
  return [...root.querySelectorAll("*")].flatMap((el) =>
    WIRING.filter((a) => el.hasAttribute(a)).map((a) => `${el.tagName.toLowerCase()} ${a}=${el.getAttribute(a)}`),
  );
}

describe("hydration", () => {
  it.each([
    ["default id", {}],
    ["custom for, description and error", { root: { for: "amount", description: "Gross.", error: "Too high." } }],
    ["labelable={false}", { control: "radio", root: { labelable: false, required: true } }],
    ["a list of errors with keepDescription", { root: { description: "Gross.", error: ["A.", "B."], keepDescription: true } }],
    ["checkbox", { control: "checkbox", root: { name: "receipt", required: true } }],
    [
      "checkbox with a description under a label",
      { control: "checkbox", label: "Newsletter", root: { name: "news" }, own: { description: "One a month." } },
    ],
    ["a Fieldset with an error", { fieldset: { error: "Choose one.", disabled: true }, root: { error: "Missing." } }],
    ["a Fieldset without a Legend", { fieldset: { legend: false, description: "Where." } }],
  ] as const)("%s: same ids and wiring, no mismatch", (_name, props) => {
    const target = document.createElement("div");
    document.body.append(target);
    target.innerHTML = server.render(props);
    const before = wiring(target);
    expect(before.some((a) => / id=/.test(a))).toBe(true);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = hydrate(Harness, { target, props: props as never });
    flushSync();
    const messages = [...warn.mock.calls, ...error.mock.calls].map((c) => String(c[0]));
    warn.mockRestore();
    error.mockRestore();

    expect(messages.filter((m) => /hydrat/i.test(m))).toEqual([]);
    expect(wiring(target)).toEqual(before);
    unmount(app);
    target.remove();
  });
});
