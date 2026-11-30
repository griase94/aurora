import { pick } from "./pick";
import type { ApiCharterData } from "./types";

export const apiCharter = /* @__PURE__ */ pick<ApiCharterData>(
  import.meta.glob("../../generated/kit-api.json", { eager: true }),
);
