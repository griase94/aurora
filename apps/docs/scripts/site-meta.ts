/**
 * What the two sites say about themselves: one place for the names and
 * descriptions that the Handbook's manager head (.storybook/main.ts), the site
 * compose step (scripts/site-compose.ts) and the llms.txt emitter share.
 * Plain constants, no imports: every one of those can load this file.
 */

/** HTML-escape a text for an attribute or element body (`&`, `"`, `<`). */
export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** What Aurora is, in one clause both sites and the agent index use (the Atlas used to name the reference app here, the Handbook "a multi-app design system for SvelteKit"). */
export const AURORA_ABOUT = "a design system for SvelteKit apps";

/** The deployed Atlas, at the site root. */
export const ATLAS_NAME = "Aurora Atlas";
export const ATLAS_DESCRIPTION = `Aurora Atlas: the live gallery of Aurora, ${AURORA_ABOUT}. Every component, both themes, running for real.`;

/** The deployed Handbook, under /handbook/. */
export const HANDBOOK_NAME = "Aurora Handbook";
export const HANDBOOK_DESCRIPTION = `Aurora Handbook: the reference for Aurora, ${AURORA_ABOUT}. Every component with its props, states, accessibility contract and when to use it. Also as text for language models: llms.txt, kit.json and one Markdown page per component.`;

/** Where the Handbook sits inside the composed site, with both slashes. */
export const HANDBOOK_PATH = "/handbook/";
