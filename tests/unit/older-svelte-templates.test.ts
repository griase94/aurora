// @vitest-environment node
/**
 * What the package ships builds on every Svelte it supports.
 *
 * An app's own compiler reads the TypeScript in the markup of a shipped
 * component (packing turns only its script into JavaScript) and all of a page
 * template, which an app copies. Svelte 5.55 and the first releases of 5.56
 * take the types out but leave the `?` of an optional parameter, and a current
 * printer (`esrap`) writes it into the JavaScript: the app does not build.
 * A default says the same and builds everywhere:
 * `{#snippet row(label: string | undefined = undefined)}`.
 */
import { globSync, readFileSync } from "node:fs";
import { parse } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import { isShipped } from "../../scripts/lint/core-boundary.mjs";

/** Every `?` of an optional parameter, field or method; types are left out. */
function optionals(source: string, part: "markup" | "file"): string[] {
  const found: string[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (typeof node !== "object" || node === null) return;
    const { type, optional, start, expression } = node as Record<
      string,
      unknown
    >;
    // `x as T`, `x satisfies T` and `x!` hold code, every other TS node is a type.
    if (String(type).startsWith("TS")) return visit(expression);
    // In `a?.b` and `a?.()` the `?` is JavaScript.
    if (optional === true && !/^(Member|Call)Expression$/.test(String(type)))
      found.push(source.slice(Number(start)).split(/[,)\n]/, 1)[0] ?? "");
    Object.values(node).forEach(visit);
  };
  const { fragment, instance, module } = parse(source, { modern: true });
  visit(part === "markup" ? fragment : [module, instance, fragment]);
  return found;
}

const inFiles = (files: string[], part: "markup" | "file") =>
  files.flatMap((file) =>
    optionals(readFileSync(file, "utf8"), part).map((at) => `${file}: ${at}`),
  );

describe("optional parameters, which an older Svelte leaves in the JavaScript", () => {
  it("are in no shipped component's markup", () => {
    const files = globSync("packages/svelte/src/lib/**/*.svelte").filter(
      isShipped,
    );
    expect(files.length).toBeGreaterThan(0);
    expect(inFiles(files, "markup")).toEqual([]);
  });

  it("are nowhere in a page template", () => {
    const files = globSync("packages/svelte/templates/**/*.svelte");
    expect(files.length).toBeGreaterThan(0);
    expect(inFiles(files, "file")).toEqual([]);
  });

  it.each([
    ["{#snippet row(id: string, label?: string)}{/snippet}", "label?: string"],
    ["<p onclick={(e?: Event) => e}>x</p>", "e?: Event"],
    ["<p onclick={((e?: Event) => e) as Handler}>x</p>", "e?: Event"],
  ])("are found in %s", (markup, parameter) => {
    expect(optionals(`<script lang="ts"></script>${markup}`, "markup")).toEqual(
      [parameter],
    );
  });

  it.each([
    "{#snippet row(o: { label?: string } = {})}{/snippet}",
    "{#snippet row(f: (a?: string) => void)}{/snippet}",
    "{#snippet row(label = '')}{label}{/snippet}",
    "{o?.a}{o?.()}",
  ])("are not seen in %s", (markup) => {
    expect(optionals(`<script lang="ts"></script>${markup}`, "file")).toEqual(
      [],
    );
  });
});
