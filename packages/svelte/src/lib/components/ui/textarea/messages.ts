/**
 * The textarea family: the soft limit's count and what the announcer says.
 * English defaults; packs come through AuroraContext.
 */
import { plural } from "../../../locales/plural.js";
import { defineFamily } from "../../../locales/types.js";

export interface TextareaMessages {
  /** The visible count; default "{count} / {limit}". */
  count: (a: { count: number; limit: number }) => string;
  /** Announced after a pause in typing when a fifth of the limit or less is left. */
  remaining: (a: { left: number }) => string;
  /** Announced, and the form's validity message, over the limit. */
  over: (a: { over: number }) => string;
}

export const textareaMessagesEn: TextareaMessages = {
  count: ({ count, limit }) => `${count} / ${limit}`,
  remaining: ({ left }) => plural("en", left, { one: "1 character left", other: (n) => `${n} characters left` }),
  over: ({ over }) => plural("en", over, { one: "1 character too many.", other: (n) => `${n} characters too many.` }),
};

/** The textarea family: its name and English defaults. */
export const textareaMessages = /* @__PURE__ */ defineFamily("textarea", textareaMessagesEn);
