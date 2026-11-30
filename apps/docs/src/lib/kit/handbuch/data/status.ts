import { pick } from "./pick";
import type { StatusRow } from "./types";

export const status = /* @__PURE__ */ pick<StatusRow[]>(
  import.meta.glob("../../generated/kit-status.json", { eager: true }),
);
