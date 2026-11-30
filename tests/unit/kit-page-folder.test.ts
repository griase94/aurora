// @vitest-environment node
/**
 * The key a component page's status and commit list are filed under.
 *
 * kit-gen keys a folder component by its folder and a single-file component by
 * its FILE (`ui/ProblemFlag.svelte`). The doc blocks once took the dirname of
 * `kit.source`, which names `components/ui`, a key no row carries: Provenance
 * printed "No commit found" for pages whose history exists, and a disputed
 * status never showed. Every page's resolved key must be a kit-gen target, or
 * the page is one kit-gen does not track.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

// The monorepo's index, which reads the reference app (KIT_APP_ROOT,
// apps/docs/scripts/kit-roots.ts): set before the generators load.
vi.hoisted(() => {
  process.env["KIT_APP_ROOT"] ??= new URL("../..", import.meta.url).pathname;
});
import { kitTargets } from "../../apps/docs/scripts/kit-gen";
import {
  kitFolderOf,
  TRACKED_SCREEN_PARTS,
} from "../../apps/docs/src/lib/kit/kit-parameters";
import { ifApp, itApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (entry.endsWith(".stories.svelte")) out.push(full);
  }
  return out;
}

/** `source` and `folder` of the page's `const kit: KitParameters = {…}`. */
function pageKit(src: string): { source?: string; folder?: string } | null {
  const at = src.indexOf("const kit: KitParameters");
  if (at < 0) return null;
  const rest = src.slice(at);
  return {
    source: /\n\t\tsource: "([^"]+)"/.exec(rest)?.[1],
    folder: /\n\t\tfolder: "([^"]+)"/.exec(rest)?.[1],
  };
}

/** Pages whose source is outside the kit's components: kit-gen keeps no row for them. */
const UNTRACKED = /^apps\/docs\/|\/components\/(?:admin|files)\//;

describe("kitFolderOf", () => {
  it("files a single-file component under the file, a folder component under its folder", () => {
    const ui = "packages/svelte/src/lib/components/ui";
    expect(kitFolderOf({ source: `${ui}/ProblemFlag.svelte` })).toBe(
      `${ui}/ProblemFlag.svelte`,
    );
    expect(kitFolderOf({ source: `${ui}/button/button.svelte` })).toBe(
      `${ui}/button`,
    );
    // An explicit folder that is only the components root is no key.
    expect(kitFolderOf({ folder: ui, source: `${ui}/FormFooter.svelte` })).toBe(
      `${ui}/FormFooter.svelte`,
    );
    expect(
      kitFolderOf({
        folder: `${ui}/sheet`,
        source: `${ui}/sheet/Sheet.svelte`,
      }),
    ).toBe(`${ui}/sheet`);
  });

  itApp("tracks the named admin and files parts only, as kit-gen does", () => {
    const screenTargets = kitTargets().filter((t) =>
      /components\/(?:admin|files)\//.test(t),
    );
    expect([...screenTargets].sort()).toEqual([...TRACKED_SCREEN_PARTS].sort());
    expect(
      kitFolderOf({
        source: "src/lib/components/admin/spenden/BescheinigungDocument.svelte",
      }),
    ).toBeUndefined();
  });

  it("returns nothing for a Patterns page, which lives in the docs app", () => {
    expect(
      kitFolderOf({
        source: "apps/docs/src/lib/kit/patterns/Form.stories.svelte",
      }),
    ).toBeUndefined();
  });
});

describe("every component page resolves to a key kit-gen writes", () => {
  const targets = new Set(kitTargets());
  const pages = [
    ...walk(join(REPO, "packages/svelte/src")),
    ...ifApp(() => walk(join(REPO, "src/lib"))),
    ...walk(join(REPO, "apps/docs/src")),
  ];

  it("the folder or file a page resolves to is a kit-gen target", () => {
    const bad: string[] = [];
    for (const f of pages) {
      const kit = pageKit(readFileSync(f, "utf8"));
      if (!kit) continue;
      const key = kitFolderOf(kit);
      if (key === undefined) {
        if (kit.source && !UNTRACKED.test(kit.source))
          bad.push(`${relative(REPO, f)}: no key for ${kit.source}`);
      } else if (!targets.has(key)) {
        bad.push(`${relative(REPO, f)}: ${key} is not a kit-gen target`);
      }
    }
    expect(bad).toEqual([]);
  });
});
