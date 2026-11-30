// @vitest-environment happy-dom
/**
 * A build with no git history says so.
 *
 * A Vercel clone is shallow, so kit-gen cannot read the commits of a folder and
 * marks its rows `unavailable: true`. The Provenance block then must not claim
 * "No commit found in this folder", which is a statement about the folder.
 * kit-gen's side is held by kit-gen-changelog.test.ts; this holds the reading
 * side: the data module and the React block that prints it.
 */
import { describe, expect, it, vi } from "vitest";
// react is the docs app's dependency, not the root's.
import { createRequire } from "node:module";
import { resolve } from "node:path";

const docsRequire = createRequire(
  resolve(__dirname, "../../apps/docs/package.json"),
);
const renderToStaticMarkup = docsRequire("react-dom/server")
  .renderToStaticMarkup as (element: unknown) => string;
const createElement = docsRequire("react").createElement as (
  type: unknown,
) => unknown;

const CHANGELOG = [
  { folder: "pkg/shallow", entries: [], unavailable: true },
  { folder: "pkg/quiet", entries: [] },
  {
    folder: "pkg/busy",
    entries: [{ date: "2026-11-01", subject: "Fix it", sha: "abc1234" }],
  },
];
let folder: string | undefined = "pkg/quiet";

vi.mock("../../apps/docs/.storybook/blocks/use-kit", () => ({
  useKitPage: () => ({
    kit: {},
    name: "X",
    folder,
    idPrefix: "x",
    storyIds: [],
  }),
}));
vi.mock("../../apps/docs/.storybook/blocks/data", () => ({
  useChangelog: () => CHANGELOG,
  useCitations: () => ({}),
  currentCitation: (text: string) => text,
}));

const { KitProvenance } =
  // @ts-expect-error vitest compiles the docs app's .tsx; the root tsconfig has no jsx setting
  await import("../../apps/docs/.storybook/blocks/Provenance");

const text = (f: string | undefined) => {
  folder = f;
  return renderToStaticMarkup(createElement(KitProvenance));
};

describe("the change history of a shallow build", () => {
  it("says the history is not part of the build, not that no commit exists", () => {
    expect(text("pkg/shallow")).toContain("not part of this build");
    expect(text("pkg/shallow")).not.toContain("No commit found");
    expect(text("pkg/quiet")).toContain("No commit found for this source.");
    expect(text("pkg/busy")).toContain("Fix it");
  });

  it("says nothing about commits on a page kit-gen does not track", () => {
    const out = text(undefined);
    expect(out).not.toContain("No commit found");
    expect(out).not.toContain("not part of this build");
    expect(out).not.toContain("Recent changes");
  });
});
