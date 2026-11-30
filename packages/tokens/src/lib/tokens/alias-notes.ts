/**
 * Notes of the old names that were already deprecated before the `--au-`
 * prefix: each keeps saying which name replaced it then. Every other old
 * name carries its token's description.
 */
export const ALIAS_NOTES: Readonly<Record<string, string>> = {
  control: "@deprecated alias of --selection",
  "sev-success-tint": "@deprecated alias of --positive-tint",
  "sev-success-text": "@deprecated alias of --positive-text",
  "warn-text": "@deprecated alias of --sev-warn-text",
  "crit-text": "@deprecated alias of --sev-critical-text",
  "einnahme-ink-aa": "@deprecated alias of --positive-text",
  "einnahme-strong": "@deprecated alias of --positive-text",
  "cta-einnahme": "@deprecated alias of --positive",
  "open-ink": "@deprecated alias of --ink-500",
  "dataviz-deficit": "@deprecated alias of --sev-critical",
  "shadow-card": "@deprecated alias of --elev-1-drop",
  "shadow-lift": "@deprecated alias of --elev-2-drop",
  "shadow-card-edge": "@deprecated alias of --elev-1",
  "shadow-card-edge-lift": "@deprecated alias of --elev-2",
};
