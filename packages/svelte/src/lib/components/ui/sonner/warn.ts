/** The deprecated entry's dev warnings, each logged once per page. */
import { DEV } from "esm-env";

const warned = new Set<string>();

/** Warn once, in development, that `name` from the deprecated entry is going. */
export function warnOnce(name: string, instead: string): void {
  if (!DEV || warned.has(name)) return;
  warned.add(name);
  console.warn(`Aurora: \`${name}\` from "@aurora/svelte/sonner" is deprecated (remove in 0.18): ${instead}`);
}
