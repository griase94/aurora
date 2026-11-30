import PostcodeCity, {
  type PostcodeCityProps,
  type PostcodeCityState,
} from "./PostcodeCity.svelte";

export { PostcodeCity, type PostcodeCityProps, type PostcodeCityState };
export {
  POSTCODE_ASK_MARK,
  POSTCODE_OFFER_DISMISS,
  type PostcodeAskMark,
} from "./PostcodeCityTown.svelte";
export {
  POSTCODE_COUNTRIES,
  postcodeCountryOf,
  isPostcodeCountry,
  parsePostcode,
  postcodeLength,
  postcodeMask,
  splitPostcodeLine,
  type ParsedPostcode,
  type PostcodeCountry,
  type PostcodeLine,
} from "./postcode.js";
export {
  createPostcodeLookup,
  tableResolver,
  withLatency,
  type PostcodeLookup,
  type PostcodeResolution,
  type PostcodeTables,
  type ResolvePostcode,
} from "./resolver.js";
export type { DerivationOptions } from "./city-derivation.js";
export {
  postcodeMessages,
  postcodeMessagesEn,
  type PostcodeMessages,
} from "./messages.js";
/** @deprecated since 0.1, remove in 0.2: use the same name from `@aurora/svelte/locales/de`. */
export { postcodeMessagesDe } from "../../../locales/de/postcode.js";
