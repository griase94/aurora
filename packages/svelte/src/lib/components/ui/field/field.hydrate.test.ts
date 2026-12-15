/**
 * Field hydration parity: the server's HTML, hydrated by the client build of
 * the same component, keeps every id and wiring attribute and logs no
 * mismatch. This file runs in the DOM; the server half is a server build of
 * the harness, made here with Vite (the DOM environment compiles for the
 * client only).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { flushSync, hydrate, unmount } from "svelte";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import Harness from "./FieldHarness.test.svelte";

type ServerRender = (props: Record<string, unknown>) => string;
let renderServer: ServerRender;
let dir: string;

beforeAll(async () => {
  const { build } = await import("vite");
  const { svelte } = await import("@sveltejs/vite-plugin-svelte");
  // Under the workspace's ignored cache, so the test runner resolves the import.
  const cache = join(process.cwd(), "node_modules/.cache");
  mkdirSync(cache, { recursive: true });
  dir = mkdtempSync(join(cache, "field-hydrate-"));
  const entry = join(dir, "entry.js");
  const harness = join(import.meta.dirname, "FieldHarness.test.svelte");
  writeFileSync(
    entry,
    `import { render } from "svelte/server";
import Harness from ${JSON.stringify(harness)};
export default (props) => render(Harness, { props }).body;`,
  );
  const out = (await build({
    configFile: false,
    logLevel: "silent",
    mode: "development",
    plugins: [svelte({ configFile: false, compilerOptions: { runes: true }, emitCss: false })],
    ssr: { noExternal: true },
    build: { ssr: entry, write: false, minify: false, rollupOptions: { output: { format: "es" } } },
  })) as { output: { type: string; code?: string }[] };
  const code = out.output.find((c) => c.type === "chunk")!.code!;
  const file = join(dir, "server.mjs");
  writeFileSync(file, code);
  renderServer = (await import(/* @vite-ignore */ file)).default;
}, 60_000);

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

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
    ["a Fieldset with an error", { fieldset: { error: "Choose one.", disabled: true }, root: { error: "Missing." } }],
    ["a Fieldset without a Legend", { fieldset: { legend: false, description: "Where." } }],
  ] as const)("%s: same ids and wiring, no mismatch", (_name, props) => {
    const target = document.createElement("div");
    document.body.append(target);
    target.innerHTML = renderServer(props);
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
