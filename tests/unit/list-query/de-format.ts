/**
 * The reference app's list format: German words, de-DE numbers and dates,
 * euros. The list helpers speak English without one, so the app's tests
 * pass this where the app passes `useListFormat()`.
 */
import type { ListFormat } from "@aurora/svelte/list-query";
import { listMessagesDe } from "@aurora/svelte/locales/de";

export const DE: ListFormat = {
  messages: listMessagesDe,
  locale: "de-DE",
  currency: "EUR",
};
