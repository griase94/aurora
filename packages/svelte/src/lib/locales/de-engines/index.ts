/**
 * The German packs of Aurora's framework-free engines, server-safe: no
 * component and no Svelte module loads with them. A server that reads and
 * refuses German dates the way the date field does imports them from here:
 *
 *   import { DATE_PHRASES_DE, dateEngineMessagesDe } from "@aurora/svelte/locales/de-engines";
 *   parseDateText(text, { today, phrases: DATE_PHRASES_DE, messages: dateEngineMessagesDe });
 *
 * `@aurora/svelte/locales/de` exports the same two with every component pack.
 */
export { dateEngineMessagesDe } from "../de/date-engine.js";
export { DATE_PHRASES_DE } from "../de/date-phrases.js";
