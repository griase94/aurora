/**
 * What the list machinery's pure helpers need to say something: the list
 * family's words and the locale (and currency) its numbers, dates and
 * amounts are written in. Components read it from AuroraContext with
 * `useListFormat()`; a pure caller passes one, or gets English.
 */
import { listMessagesEn, type ListMessages } from "./messages.js";

export interface ListFormat {
  readonly messages: ListMessages;
  /** BCP 47 locale of counts, dates and amounts. */
  readonly locale: string;
  /** ISO 4217 code; without one, amounts print as plain numbers. */
  readonly currency?: string;
}

/** English words, English numbers, no currency: the helpers' default. */
export const LIST_FORMAT_EN: ListFormat = Object.freeze({
  messages: listMessagesEn,
  locale: "en",
});
