// The chrome-aware half of lang.ts: it reads the chrome language, so it
// lives apart from the pure detector the unit tests import.
import { ui } from "./route.svelte";
import { isGerman } from "./lang";

/**
 * The lang attribute for a piece of source text inside the chrome: German
 * text in the English chrome is "de", and English text in the German chrome
 * is "en" (most kit prose is English only; read with German rules it is
 * noise, WCAG 3.1.2).
 */
export function langOf(s: string): "de" | "en" | undefined {
  const de = isGerman(s);
  if (ui.lang === "de") return de || !s.trim() ? undefined : "en";
  return de ? "de" : undefined;
}
