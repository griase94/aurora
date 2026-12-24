// @vitest-environment node
/**
 * A shipped component's markup builds on every Svelte the package supports.
 *
 * Packing turns a component's script into JavaScript and leaves the TypeScript
 * in its markup to the app's own compiler. Svelte 5.55 takes types out of the
 * markup but leaves the `?` of an optional parameter, and with a current
 * printer (`esrap`) that `?` ends up in the JavaScript: the app does not
 * build. A default says the same thing and builds everywhere:
 * `{#snippet row(label: string | undefined = undefined)}`.
 */
import { globSync, readFileSync } from "node:fs";
import { parse } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import { isShipped } from "../../scripts/lint/core-boundary.mjs";

/** The optional parameters in a component's markup, types left out. */
function optionalParameters(source: string): string[] {
  const found: string[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (typeof node !== "object" || node === null) return;
    const { type, optional, start } = node as Record<string, unknown>;
    if (typeof type === "string" && type.startsWith("TS")) return;
    if (optional === true && /^(Identifier|\w+Pattern)$/.test(String(type)))
      found.push(source.slice(Number(start)).split(/[,)\n]/, 1)[0] ?? "");
    Object.values(node).forEach(visit);
  };
  visit(parse(source, { modern: true }).fragment);
  return found;
}

describe("a shipped component's markup", () => {
  it("has no optional parameter, which Svelte 5.55 leaves in the JavaScript", () => {
    const files = globSync("packages/svelte/src/lib/**/*.svelte").filter(
      isShipped,
    );
    expect(files.length).toBeGreaterThan(0);
    const optional = files.flatMap((file) =>
      optionalParameters(readFileSync(file, "utf8")).map(
        (parameter) => `${file}: ${parameter}`,
      ),
    );
    expect(optional).toEqual([]);
  });

  it("is searched for the parameter itself, not for a `?` in a type or in an access", () => {
    const script = '<script lang="ts">let o: { a?: string } = {};</script>\n';
    const found = (markup: string) => optionalParameters(script + markup);
    expect(
      found("{#snippet row(id: string, label?: string)}{/snippet}"),
    ).toEqual(["label?: string"]);
    expect(found("<p onclick={(e?: Event) => e}>x</p>")).toEqual(["e?: Event"]);
    expect(
      found("{#snippet row(o: { label?: string } = {})}{/snippet}"),
    ).toEqual([]);
    expect(found("{#snippet row(f: (a?: string) => void)}{/snippet}")).toEqual(
      [],
    );
    expect(found("{o?.a}{#snippet row(label = '')}{label}{/snippet}")).toEqual(
      [],
    );
  });
});
