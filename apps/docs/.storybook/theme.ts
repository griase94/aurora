import { create } from "storybook/theming/create";

/**
 * Aurora values for Storybook's own chrome.
 *
 * The manager (sidebar, toolbar, panels) is React and can never be kit; this
 * file is how it reads as the Atlas's sibling instead of a stranger's tool.
 * Every value is READ OFF `packages/tokens/src/lib/aurora.css` and named by
 * its token, so a palette move shows up as a stale name, not as a colour that
 * quietly drifted. Literals, not `var()`: the manager document never carries
 * `[data-theme="aurora"]`, so a `var(--ink-900)` there resolves to nothing.
 * Dark values are the `.dark` block's oklch tokens converted to hex (Storybook
 * runs `polished` over these and refuses oklch).
 * `tests/unit/kit-manager-theme.test.ts` holds the values to the token file.
 *
 * The Atlas's sidebar grammar, which the manager CSS in `manager.ts` finishes:
 * the sidebar is the page's own ground (never a lighter slab beside a darker
 * page), the selected row is a quiet `--secondary` pill with ink text (not a
 * solid pink bar: white on pink measured 3.72:1 in Dark), and pink is
 * kept for the identity and for links.
 */

/** The brand block: the Aurora mark and the site's name, as in the Atlas's top bar. */
const BRAND = `<span class="aurora-brand"><svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M4 25.5 C 6.5 11.5, 25.5 11.5, 28 25.5" stroke-width="2.6"/><path d="M9.25 25.5 C 11 17.75, 21 17.75, 22.75 25.5" stroke-width="2.3" opacity="0.62"/><path d="M14 25.5 C 14.75 22.25, 17.25 22.25, 18 25.5" stroke-width="2" opacity="0.36"/></svg><span class="aurora-brand-name">Aurora</span><span class="aurora-brand-dot" aria-hidden="true">·</span><span class="aurora-brand-site">Handbook</span></span>`;

/** Light: the `[data-theme="aurora"]` block. */
export const LIGHT = {
  /** --background and --card */
  ground: "#ffffff",
  /** --secondary: the quiet fill, the selected row's pill */
  secondary: "#f5f2f7",
  /** --hairline */
  hairline: "rgb(36 24 48 / 0.06)",
  /** --border */
  border: "rgb(36 24 48 / 0.08)",
  /** --ink-900, --ink-700, --ink-500, --ink-300 */
  ink900: "#181320",
  ink700: "#383442",
  ink500: "#6b6776",
  ink300: "#8e8899",
  /** --brand-vivid: the identity, never a text colour */
  brand: "#ff1e8c",
  /** --primary-text: the pink that carries text */
  primaryText: "#c71e6e",
} as const;

/** Dark: the `[data-theme="aurora"].dark` block, oklch converted to hex. */
export const DARK = {
  /** --background, oklch(0.165 0.022 295) */
  ground: "#0f0c17",
  /** --card, oklch(0.21 0.026 295) */
  card: "#191623",
  /** --secondary, oklch(0.245 0.035 295) */
  secondary: "#221d2f",
  /** --hairline */
  hairline: "rgb(255 255 255 / 0.07)",
  /** --border */
  border: "rgb(255 255 255 / 0.1)",
  /** --ink-900 #f5f1fb, --ink-700 oklch(0.84 0.03 300), --ink-500 oklch(0.69 0.04 298), --ink-300 oklch(0.58 0.04 298) */
  ink900: "#f5f1fb",
  ink700: "#cdc7dc",
  ink500: "#9e96b1",
  ink300: "#7d768f",
  /** --brand-vivid: the identity pink is one colour in both modes */
  brand: "#ff1e8c",
  /** --primary-text */
  primaryText: "#ff70b0",
} as const;

const FONT_BASE =
  '"Inter Variable", Inter, ui-sans-serif, system-ui, sans-serif';
const FONT_CODE = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace';

/** Light: the light manager. */
export const lightTheme = create({
  base: "light",
  brandTitle: BRAND,
  brandTarget: "_self",

  // The sidebar, the toolbar and the page share one ground, as in the Atlas.
  appBg: LIGHT.ground,
  appContentBg: LIGHT.ground,
  appPreviewBg: LIGHT.ground,
  appHoverBg: LIGHT.secondary,
  appBorderColor: LIGHT.hairline,
  // --radius is 0.625rem = 10px; the manager wants a number
  appBorderRadius: 10,

  colorPrimary: LIGHT.brand,
  // Links, the active tab, focus: the pink that carries text.
  colorSecondary: LIGHT.primaryText,

  fontBase: FONT_BASE,
  fontCode: FONT_CODE,

  textColor: LIGHT.ink900,
  textInverseColor: LIGHT.ground,
  textMutedColor: LIGHT.ink500,

  barTextColor: LIGHT.ink700,
  barSelectedColor: LIGHT.primaryText,
  barHoverColor: LIGHT.primaryText,
  barBg: LIGHT.ground,

  buttonBg: LIGHT.secondary,
  buttonBorder: LIGHT.border,
  booleanBg: LIGHT.secondary,
  booleanSelectedBg: LIGHT.ground,

  inputBg: LIGHT.ground,
  inputBorder: LIGHT.border,
  inputTextColor: LIGHT.ink900,
  inputBorderRadius: 10,
});

/** Dark: the dark manager. */
export const darkTheme = create({
  base: "dark",
  brandTitle: BRAND,
  brandTarget: "_self",

  // One ground at the reading ground: the chrome never outshines the page
  // (the old sidebar #292142 sat above the page's #16111f).
  appBg: DARK.ground,
  appContentBg: DARK.ground,
  appPreviewBg: DARK.ground,
  appHoverBg: DARK.secondary,
  appBorderColor: DARK.hairline,
  appBorderRadius: 10,

  colorPrimary: DARK.brand,
  colorSecondary: DARK.primaryText,

  fontBase: FONT_BASE,
  fontCode: FONT_CODE,

  textColor: DARK.ink900,
  textInverseColor: DARK.ground,
  textMutedColor: DARK.ink500,

  barTextColor: DARK.ink700,
  barSelectedColor: DARK.primaryText,
  barHoverColor: DARK.primaryText,
  barBg: DARK.ground,

  buttonBg: DARK.secondary,
  buttonBorder: DARK.border,
  booleanBg: DARK.secondary,
  booleanSelectedBg: DARK.card,

  inputBg: DARK.card,
  inputBorder: DARK.border,
  inputTextColor: DARK.ink900,
  inputBorderRadius: 10,
});

/**
 * The docs-page chrome, which lives INSIDE the preview iframe.
 *
 * MEASURED DEAD END, recorded so nobody tries it again: this used to be a
 * `create()` whose every value was a `var(--token)`, on the reasoning that the
 * docs page sits in a document carrying `[data-theme="aurora"]` and would
 * therefore follow Light/Dark for free. It does not. Storybook's theming runs
 * `polished` colour maths over these values, and `polished` throws on anything
 * it cannot parse as hex/rgb/hsl (error #5), which takes the whole docs page
 * down to "No Preview". Verified in Chromium against the built site.
 *
 * So the docs theme is the LIGHT Aurora theme in plain hex, and the Dark half
 * is done where it belongs: in CSS, in `apps/docs/.storybook/preview.css`,
 * under the `.dark` class the toolbar already toggles.
 */
export const docsTheme = lightTheme;
