/**
 * `@aurora/svelte/a11y`: the one announcer every kit component speaks
 * through, polite by default (announce.ts).
 */
export {
  announce,
  ensureAnnouncer,
  resetAnnouncer,
  FRESH_DELAY_MS,
  SET_DELAY_MS,
  type Politeness,
} from "./announce.js";
