import { pick } from "./pick";
import type { TokenRow } from "./types";

export const tokens = /* @__PURE__ */ pick<TokenRow[]>(
  import.meta.glob("../../generated/kit-tokens.json", { eager: true }),
);
