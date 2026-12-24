/** German pack of the textarea family: the soft limit's count and announcements. */
import type { TextareaMessages } from "../../components/ui/textarea/messages.js";
import { plural } from "../plural.js";

export const textareaMessagesDe: TextareaMessages = {
  count: ({ count, limit }) => `${count} / ${limit}`,
  remaining: ({ left }) =>
    plural("de", left, {
      one: "Noch 1 Zeichen",
      other: (n) => `Noch ${n} Zeichen`,
    }),
  over: ({ over }) =>
    plural("de", over, {
      one: "1 Zeichen zu viel.",
      other: (n) => `${n} Zeichen zu viel.`,
    }),
};
