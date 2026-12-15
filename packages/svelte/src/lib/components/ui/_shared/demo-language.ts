/**
 * Story demos (not exported from the kit, kept out of the package by the
 * `demo-*` rule in package.json): the language a demo speaks.
 *
 * The kit speaks English by default and reads no `lang` attribute. A demo
 * whose product copy is German provides the reference app's configuration
 * (the `de` pack, de-DE, EUR, Berlin); its English story provides `en`, so
 * it also speaks English inside a German subtree. The demo still marks its
 * root with the same `lang`, for screen readers and hyphenation.
 * Call during component initialisation.
 */
import { provideAurora, type AuroraContext } from "./aurora-context.js";
import { de } from "../../../locales/de/index.js";
import { en } from "../../../locales/en/index.js";

/** The zone the German demos count today in. */
export const DEMO_TIME_ZONE = "Europe/Berlin";

export type DemoLanguage = "de" | "en";

export function provideDemoLanguage(lang: () => DemoLanguage): AuroraContext {
  return provideAurora(() =>
    lang() === "de"
      ? { locale: "de-DE", messages: de, currency: "EUR", timeZone: DEMO_TIME_ZONE }
      : { locale: "en", messages: en },
  );
}
