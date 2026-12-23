/**
 * `packages/tokens/AGENTS.md`: the tokens by purpose, for an agent that opens
 * the installed package to find "the muted text colour". Generated from the
 * token list and the Tailwind mapping, so a name in it is a current one; the
 * plain words people search for stand in `WANTED`.
 */
import { TAILWIND_COLORS } from "../src/lib/tokens/tailwind.js";

/** What people ask for, in their words, and the utility class for it. */
const WANTED: readonly (readonly [want: string, utility: string])[] = [
  ["page background", "bg-background"],
  ["card or panel background", "bg-card"],
  ["a quiet, sunken area", "bg-secondary"],
  ["hovered row", "bg-accent"],
  ["main text", "text-foreground"],
  ["body text beside a heading", "text-ink-700"],
  ["muted, secondary, quiet text: captions, hints, meta lines", "text-ink-500"],
  ["border, divider", "border-border"],
  ["link or brand-coloured text", "text-primary-text"],
  ["brand fill", "bg-primary"],
  ["error, danger, overdue: background", "bg-severity-critical-tint"],
  [
    "error, danger, overdue: text on that background",
    "text-severity-critical-on-tint",
  ],
  ["error text on a card or page", "text-severity-critical-text"],
  ["warning: background", "bg-severity-warn-tint"],
  ["warning: text on that background", "text-severity-warn-on-tint"],
  ["success: background", "bg-severity-success-tint"],
  ["success: text on that background", "text-severity-success-on-tint"],
  ["info: background", "bg-severity-info-tint"],
  ["info: text on that background", "text-severity-info-on-tint"],
];

/** The token behind a colour utility. */
function tokenOf(utility: string): string {
  const token = TAILWIND_COLORS[utility.replace(/^(bg|text|border)-/, "")];
  if (!token) throw new Error(`agent-notes: no colour utility "${utility}"`);
  return token;
}

/** The type roles with their comments, as the stylesheet states them. @param css `tailwind.css` */
function typeRoles(css: string): string[] {
  return [
    ...css.matchAll(/^ *--(text-[a-z-]+): ([^;]+); \/\* \d+: (.+?) \*\/$/gm),
  ].map(([, name, size, use]) => `| \`${name}\` | ${size} | ${use} |`);
}

export function renderAgentNotes(tailwindCss: string): string {
  return [
    "<!-- GENERATED from the token list by `pnpm tokens:gen`. Do not edit. -->",
    "",
    "# Aurora's tokens: notes for agents",
    "",
    "Find what you need by purpose here instead of searching the stylesheets: they",
    "also carry old names that a later release removes.",
    "",
    "- A status message, a card, a button: use the component (`@aurora/svelte`)",
    "  before you style one with tokens.",
    "- In markup use the utility class. In a `<style>` block read the token:",
    "  `color: var(--au-ink-3)`.",
    "- Current colour tokens start with `--au-`. A name without it, such as",
    "  `--muted-foreground` or `--sev-warn-tint`, is an old one:",
    "  `dist/deprecated.json` names its successor. The utility classes and the",
    "  `--text-*` type roles have no prefix and are current.",
    "- Never write a hex value, and never invent a name: one that is not in this",
    "  file or in `dist/custom-properties.json` does nothing, without an error.",
    "",
    "## You want",
    "",
    "| You want | Class | Token |",
    "| --- | --- | --- |",
    ...WANTED.map(
      ([want, u]) => `| ${want} | \`${u}\` | \`--${tokenOf(u)}\` |`,
    ),
    "",
    "## Text sizes",
    "",
    "One class sets size, line height and tracking. In CSS:",
    "`font-size: var(--text-meta); line-height: var(--text-meta--line-height)`.",
    "",
    "| Class | Size | For |",
    "| --- | --- | --- |",
    ...typeRoles(tailwindCss),
    "",
    "## Something else",
    "",
    "In the core and brand sheets every token stands below one line that says what it is for:",
    "",
    "```sh",
    'grep -i -A1 "scrim" node_modules/@aurora/tokens/dist/{core,brands/default}.css',
    "```",
    "",
  ].join("\n");
}
