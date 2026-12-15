// @vitest-environment node
/**
 * A Handbuch page links only pages the Handbuch serves. kit-gen
 * indexes the app's product stories with Aurora's, but their pages live in
 * the app's workshop: the Start doors, the chooser and every name link read
 * their docs ids through `servedDocsId`, so none of them points at a page the
 * Handbuch lacks (links.spec.ts proves it on the built site).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { ensureKitGen } from "./helpers/ensure-kit-gen.js";
import { itApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");

type Generated =
  typeof import("../../apps/docs/src/lib/kit/handbuch/generated.js");
let g: Generated;

beforeAll(async () => {
  ensureKitGen(REPO);
  g = await import("../../apps/docs/src/lib/kit/handbuch/generated.js");
}, 180_000);

describe("Handbuch links reach only Handbuch pages", () => {
  itApp("serves no docs id of a product story", () => {
    const product = (g.titles ?? []).filter(
      (t) => t.docsId && t.file.startsWith("src/"),
    );
    expect(product.length).toBeGreaterThan(5);
    expect(product.filter((t) => g.servedDocsId(t.docsId) !== null)).toEqual(
      [],
    );
  });

  it("names Aurora's pages and none of the app's", () => {
    expect(g.docsIdFor("EntityList")).toBe(
      "components-data-display-entitylist--docs",
    );
    expect(g.docsIdFor("PageShell")).toBe(
      "components-page-frames-pageshell--docs",
    );
    expect(g.servedDocsId(null)).toBeNull();
  });

  it("gives the chooser no product page to link", () => {
    const product = new Set(
      (g.titles ?? []).flatMap((t) =>
        t.docsId && t.file.startsWith("src/") ? [t.docsId] : [],
      ),
    );
    const linked = [...(g.choose ?? []), ...(g.chooseMissing ?? [])]
      .map((r) => r.docsId)
      .filter((id) => id !== null && product.has(id));
    expect(linked).toEqual([]);
  });
});
