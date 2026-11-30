// @vitest-environment node
/**
 * Atlas's proposals.css holds tokens that are decided but not in the
 * kit yet; the pages that read them label them "Proposed". The day a token
 * ships (aurora.css, app.css or a styles/ partial declares it), its proposal
 * block must go, or Atlas would show two values for one name and call
 * the shipped one a proposal. The density maps' compact overrides of shipped
 * tokens (--card-pad, the type line heights) are not proposals and stay.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ifApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");
const proposals = readFileSync(
  join(REPO, "apps/docs/src/lib/kit/showcase/proposals.css"),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");

/** Every rule's selector and the custom properties it declares (one level of @media). */
function rules(css: string): { selector: string; props: string[] }[] {
  const out: { selector: string; props: string[] }[] = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    out.push({
      selector: m[1]!.replace(/@media[^{]*\{/, "").trim(),
      props: [...m[2]!.matchAll(/(--[\w-]+)\s*:/g)].map((p) => p[1]!),
    });
  }
  return out;
}

function shippedDeclarations(): Set<string> {
  const files = [
    ...ifApp(() => [
      join(REPO, "src/app.css"),
      ...readdirSync(join(REPO, "src/lib/brand"))
        .filter((f) => f.endsWith(".css"))
        .map((f) => join(REPO, "src/lib/brand", f)),
    ]),
    ...readdirSync(join(REPO, "packages/svelte/src/lib/styles"))
      .filter((f) => f.endsWith(".css"))
      .map((f) => join(REPO, "packages/svelte/src/lib/styles", f)),
  ];
  const names = new Set<string>();
  for (const f of files)
    for (const m of readFileSync(f, "utf8").matchAll(/(--[\w-]+)\s*:/g))
      names.add(m[1]!);
  return names;
}

describe("proposals.css proposes only what has not shipped", () => {
  const shipped = shippedDeclarations();
  const all = rules(proposals);
  // A proposal is a token the block introduces at the theme or comfortable
  // root; a compact-only override of a shipped token is the density map.
  const introduced = all
    .filter((r) => !/data-density="compact"/.test(r.selector))
    .flatMap((r) => r.props.filter((p) => !/^--text-/.test(p)));

  it("finds the proposal blocks", () => {
    expect(introduced.length).toBeGreaterThan(0);
  });
  it("no proposed token is declared by the shipped CSS", () => {
    const comfortableCardPad = new Set(["--card-pad"]);
    expect(
      [...new Set(introduced)].filter(
        (p) => shipped.has(p) && !comfortableCardPad.has(p),
      ),
      "these ship now: delete their proposals.css block and the 'Proposed' label",
    ).toEqual([]);
  });
});
