import { pick } from "./pick";
import { rewriteCitationText } from "./rewrite-citations";

/** Citations whose cited block MOVED: as written → as it reads now. */
export const citations = /* @__PURE__ */ pick<Record<string, string>>(
  import.meta.glob("../../generated/kit-citations.json", { eager: true }),
);

/**
 * A text with every moved `file:line` replaced by where those lines are now.
 *
 * tests/unit/kit-citations.test.ts lets a moved block pass (its content is
 * intact; an app PR that adds a line above it should not go red), so the site
 * has to show the current place itself. apps/docs/scripts/kit-citations.ts finds the
 * block, kit-gen writes the map, and every block that prints a reference runs
 * through this. The page source keeps the old number until somebody runs
 * `pnpm kit:citations --fix`; nightly fails until then.
 */
export function currentCitation(text: string): string {
  return rewriteCitationText(text, citations);
}
