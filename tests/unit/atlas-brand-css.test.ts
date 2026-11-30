// @vitest-environment node
/**
 * Atlas's brand switch reads Aurora's brand files (BRAND_DIR, in the
 * tokens package) and widens each brand selector so the Day and Night twins, which
 * re-declare the theme on themselves, still wear the page's brand
 * (plugins/brand-css.ts). A brand file whose selector the widening cannot
 * find would ship a brand the twins never show; this holds every real brand
 * file to at least one widened selector, and proves the widening on a fixture.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BRAND_DIR,
  brandIds,
  deriveBrandCss,
  widenBrandSelectors,
} from "../../apps/docs/src/lib/kit/showcase/plugins/brand-css";

import { fileTempRoot } from "../_helpers/temp-root.js";

// Every temp directory of this file lives here and goes when it ends.
const TMP = fileTempRoot("ws-brands-test");

const REPO = resolve(__dirname, "..", "..");
const BRANDS = join(REPO, BRAND_DIR);
const WIDENED = /:is\(\[data-theme="aurora"\]\[data-brand="[a-z0-9-]+"\]/;

describe("Atlas's brand layer", () => {
  it("widens a brand selector to themed twins under a branded ancestor", () => {
    const out = widenBrandSelectors(
      '[data-theme="aurora"][data-brand="neutral"] { --primary: #333; }\n[data-theme="aurora"][data-brand="neutral"].dark { --primary: #ccc; }',
    );
    expect(out.match(new RegExp(WIDENED, "g"))?.length).toBe(2);
    expect(out).toContain(
      '[data-brand="neutral"] [data-theme="aurora"]:where(:not([data-brand]), [data-brand="neutral"])',
    );
  });

  it("discovers brand files and derives one widened stylesheet", () => {
    const repo = mkdtempSync(join(TMP, "ws-brands-"));
    mkdirSync(join(repo, BRAND_DIR), { recursive: true });
    writeFileSync(
      join(repo, BRAND_DIR, "neutral.css"),
      '[data-theme="aurora"][data-brand="neutral"] { --primary: #333; }\n',
    );
    expect(brandIds(repo)).toEqual(["aurora", "neutral"]);
    const css = readFileSync(deriveBrandCss(repo), "utf8");
    expect(css).toMatch(WIDENED);
  });

  it("every brand file the switch offers has a selector the widening reaches", () => {
    const files = existsSync(BRANDS)
      ? readdirSync(BRANDS).filter((f) => f.endsWith(".css"))
      : [];
    const offered = new Set(brandIds(REPO).slice(1));
    const unreached = files.filter(
      (f) =>
        offered.has(f.replace(/\.css$/, "")) &&
        !WIDENED.test(
          widenBrandSelectors(readFileSync(join(BRANDS, f), "utf8")),
        ),
    );
    expect(unreached).toEqual([]);
    // The token-generated files (the default brand, the neutral demo brand)
    // are scoped by data-aurora-brand, not by this switch: the switch leaves
    // them out instead of offering a brand that paints nothing.
    for (const f of files)
      if (!readFileSync(join(BRANDS, f), "utf8").includes('[data-brand="'))
        expect(offered.has(f.replace(/\.css$/, "")), f).toBe(false);
  });
});
