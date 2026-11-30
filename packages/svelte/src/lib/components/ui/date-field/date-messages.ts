/**
 * The smart DateField's message family: English
 * defaults -> packs in effect -> the field's `messages` prop. The English
 * pack lives in `smart-date.ts`, next to the logic that speaks it, so the
 * pure tests need no Svelte context; the German one in `locales/de/date.ts`.
 */
import { defineMessages } from "../smart-field/messages.js";
import { dateMessagesEn } from "./smart-date.js";

/** The smart date family: its name and English defaults. */
export const dateMessages = /* @__PURE__ */ defineMessages("date", dateMessagesEn);
