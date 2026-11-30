/**
 * The entity-row family. English defaults; packs come through AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";

export interface EntityRowMessages {
  /** A linked row's accessible name when it names none: "Open Invoice 12". */
  open: (title: string) => string;
}

export const entityRowMessagesEn: EntityRowMessages = {
  open: (title) => `Open ${title}`,
};

/** The entity-row family: its name and English defaults. */
export const entityRowMessages = /* @__PURE__ */ defineFamily("entityRow", entityRowMessagesEn);
