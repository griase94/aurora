import { pick } from "./pick";
import type { ContrastRow } from "./types";

export const contrast = /* @__PURE__ */ pick<ContrastRow[]>(
  import.meta.glob("../../generated/kit-contrast.json", { eager: true }),
);
