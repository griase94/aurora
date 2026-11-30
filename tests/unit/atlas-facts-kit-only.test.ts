// @vitest-environment node
/**
 * The Atlas's facts module (`virtual:kit-facts`) carries Aurora's components
 * only. kit:gen also documents the reference app's product parts, and the
 * facts once shipped all of them in the public bundle: names, `src/lib/…`
 * paths, purposes and related lists of the app's catalogue (found in a
 * review of the docs split). `check-atlas-public.mjs` reads the built bundle
 * for the same rule; this test holds the module that writes it.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildFacts,
  COMPONENT_ROOTS,
  factsForBuild,
  isKitComponentRow,
} from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "../..");
ensureKitGen(REPO);

const SLUG_KEY = "slug:";
const underKit = (p: string) =>
  COMPONENT_ROOTS.some((root) => p.startsWith(`${root}/`));

describe("the Atlas facts", () => {
  it("tell a kit component's row from an app part's (inversion)", () => {
    expect(
      isKitComponentRow({
        source: "packages/svelte/src/lib/components/ui/badge/badge.svelte",
      }),
    ).toBe(true);
    for (const source of [
      // An app part's path: a consuming app's own component.
      "src/lib/components/rows/Row.svelte",
      "apps/docs/src/lib/kit/patterns/Form.stories.svelte",
      // A sibling folder whose name starts like the root is no kit path.
      "packages/svelte/src/lib/components-extra/x.svelte",
      null,
    ])
      expect(isKitComponentRow({ source }), String(source)).toBe(false);
  });

  it("carry no app part in either build, by key, slug or related name", () => {
    const rows = JSON.parse(
      readFileSync(
        resolve(REPO, "apps/docs/src/lib/kit/generated/kit-components.json"),
        "utf8",
      ),
    ) as { slug: string; source: string | null }[];
    const kitSlugs = new Set(rows.filter(isKitComponentRow).map((r) => r.slug));
    const appSlugs = rows
      .filter((r) => !isKitComponentRow(r) && !kitSlugs.has(r.slug))
      .map((r) => r.slug);
    for (const isPublic of [false, true]) {
      const facts = factsForBuild(buildFacts(REPO), isPublic);
      const keys = Object.keys(facts);
      expect(keys.length).toBeGreaterThan(0);
      expect(
        keys.filter((k) => !k.startsWith(SLUG_KEY) && !underKit(k)),
      ).toEqual([]);
      expect(
        keys.filter(
          (k) =>
            k.startsWith(SLUG_KEY) && !kitSlugs.has(k.slice(SLUG_KEY.length)),
        ),
      ).toEqual([]);
      expect(
        Object.values(facts).flatMap((f) =>
          f.related.filter((s) => !kitSlugs.has(s)),
        ),
      ).toEqual([]);
      const text = JSON.stringify(facts);
      expect(text).not.toMatch(/"src\/lib\//);
      for (const slug of appSlugs)
        expect(keys, slug).not.toContain(SLUG_KEY + slug);
    }
  });
});
