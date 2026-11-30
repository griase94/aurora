import { pick } from "./pick";
import { servedDocsId } from "./titles";
import type { ChooseMissing, ChooseRow } from "./types";

/** The chooser's rows, with a docs id only where the Handbuch has the page. */
export const choose = /* @__PURE__ */ withServedDocs(
  pick<ChooseRow[]>(
    import.meta.glob("../../generated/kit-choose.json", { eager: true }),
  ),
);
export const chooseMissing = /* @__PURE__ */ withServedDocs(
  pick<ChooseMissing[]>(
    import.meta.glob("../../generated/kit-choose-missing.json", {
      eager: true,
    }),
  ),
);

/** `rows` with each docs id kept only where the Handbuch has the page. */
function withServedDocs<T extends { docsId: string | null }>(
  rows: T[] | null,
): T[] | undefined {
  return rows?.map((r) => ({ ...r, docsId: servedDocsId(r.docsId) }));
}
