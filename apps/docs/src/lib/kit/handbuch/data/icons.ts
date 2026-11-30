import { pick } from "./pick";
import type { IconRow } from "./types";

export const icons = /* @__PURE__ */ pick<IconRow[]>(
  import.meta.glob("../../generated/kit-icons.json", { eager: true }),
);
