import { pick } from "./pick";
import type { ChangelogRow } from "./types";

export const changelog = /* @__PURE__ */ pick<ChangelogRow[]>(
  import.meta.glob("../../generated/kit-changelog.json", { eager: true }),
);
