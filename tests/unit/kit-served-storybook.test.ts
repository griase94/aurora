// @vitest-environment node
/**
 * Which Storybook holds a story: the kit suite runs against the
 * Handbuch (apps/docs), and a case whose story lives in the app's product
 * workshop instead is skipped with its reason
 * (apps/docs/tests/kit/_helpers/served.ts).
 */
import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  metaTitle,
  notServedReason,
  productTitleIds,
  servedStorybook,
  storybookOf,
} from "../../apps/docs/tests/kit/_helpers/served.js";
import { fileTempRoot } from "../_helpers/temp-root.js";
import { itApp } from "./helpers/scan-roots";

// Every temp directory of this file lives here and goes when it ends.
const TMP = fileTempRoot("kit-served-storybook-test");

describe("the served Storybook", () => {
  it("is the Handbuch unless the run names the workshop", () => {
    const app = mkdtempSync(join(TMP, "app-"));
    mkdirSync(join(app, "src/lib"), { recursive: true });
    expect(servedStorybook({})).toBe("handbuch");
    expect(servedStorybook({ KIT_STORYBOOK: "handbuch" })).toBe("handbuch");
    expect(servedStorybook({ KIT_STORYBOOK: "workshop" }, app)).toBe(
      "workshop",
    );
  });

  it("refuses the workshop switch where no src/lib exists, instead of skipping every story case", () => {
    const kitOnly = mkdtempSync(join(TMP, "kit-only-"));
    expect(() =>
      servedStorybook({ KIT_STORYBOOK: "workshop" }, kitOnly),
    ).toThrow(/no src\/lib/);
    expect(servedStorybook({}, kitOnly)).toBe("handbuch");
  });

  it("reads a stories file's defineMeta title", () => {
    expect(
      metaTitle(
        'const { Story } = defineMeta({\n  component: X,\n  title: "Admin/Year menu",\n});',
      ),
    ).toBe("Admin/Year menu");
    expect(metaTitle("<p>no meta</p>")).toBeNull();
  });

  itApp(
    "files a story under the workshop when its stories file sits in the app's src/lib",
    () => {
      const products = new Set(["admin-yearmenu"]);
      expect(storybookOf("admin-yearmenu--default", products)).toBe("workshop");
      expect(storybookOf("components-actions-button--primary", products)).toBe(
        "handbuch",
      );
      expect(notServedReason("charts-cashflow--default")).toContain(
        "pnpm workshop)",
      );
      expect(notServedReason("components-actions-button--primary")).toContain(
        "pnpm kit:test",
      );
    },
  );

  itApp(
    "finds the product stories in the repository, and no Handbuch story among them",
    () => {
      const ids = productTitleIds();
      expect(ids.size).toBeGreaterThan(20);
      expect(ids).toContain("charts-cashflow");
      // Aurora's stories (packages/) and the Handbuch's pages (apps/docs).
      expect(ids).not.toContain("components-actions-button");
      expect(ids).not.toContain("foundations-color");
    },
  );

  it("reads a checkout that is no git repository it may read (the visual step's container)", () => {
    const repo = mkdtempSync(join(TMP, "repo-"));
    mkdirSync(join(repo, "src/lib/admin"), { recursive: true });
    writeFileSync(
      join(repo, "src/lib/admin/YearMenu.stories.svelte"),
      'const { Story } = defineMeta({ title: "Admin/Year menu" });',
    );
    expect([...productTitleIds(repo)]).toEqual(["admin-year-menu"]);
  });
});
