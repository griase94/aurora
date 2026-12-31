# Aurora tokens: why the values are what they are

The token list carries one English line per token. This page carries the
reasoning, the measurements and the rulings behind them, moved out of
`packages/tokens/src/lib/aurora.css` on 21.10.2026. The full narrative before that
is in git history (`git log -p -- packages/tokens/src/lib/aurora.css`).

**Names.** Since the token tiers (ADR L005, `docs/design/kit/theming.md`)
every token is `--au-*` in a list, `packages/tokens/src/lib/tokens/`, and
`aurora.css` is generated from it. This page still speaks the names the
rulings were made under (`--ink-500`, `--sev-critical`, `--brand-tint`):
each is an alias of its `--au-*` token until a cleanup release, with the same value,
and the Handbook page Foundations/Theming and brands lists old name beside
new. The values and the reasoning below are those of the default brand.

Where things live:

| Layer | File |
| --- | --- |
| Colour, tint formula, elevation (Light + Dark) | the token list `packages/tokens/src/lib/tokens/`; generated: `packages/tokens/src/lib/aurora.css` |
| Radius roles | the token list (brand slots `--au-radius-*`) |
| Spacing, icon sizes | `packages/svelte/src/lib/styles/foundations.css` |
| Motion ladder, spring | `packages/svelte/src/lib/styles/motion.css` |
| Type roles, Tailwind wiring, focus, reduced motion | the type roles and the Tailwind wiring in the consuming app's `app.css`; focus in `packages/svelte/src/lib/styles/utilities.css`; reduced motion in `packages/svelte/src/lib/styles/motion.css` |
| Tone vocabulary (status) | `packages/svelte/src/lib/components/ui/_shared/tone.ts` |
| cn() contract for the roles | `packages/svelte/src/lib/styles/foundations.merge.ts`, `type-money.merge.ts` |
| Contrast guard | `tests/unit/aurora-theme-contrast.test.ts`, pairs in `tests/unit/helpers/aurora-contrast-pairs.ts` |
| Cascade-layer contract (which layer each file's rules sit in) | `packages/svelte/src/lib/styles/layers.ts`; the Handbuch page Foundations/Cascade layers |

Every token file above sits in the `aurora.tokens` cascade layer, after
Tailwind's `theme` layer; a consumer overrides a token from a brand file,
from any later layer or from unlayered CSS.

## Owner decisions (24.10.2026)

| Topic | Pick | Where it lives |
| --- | --- | --- |
| Money and Sphären | C: re-space the four Sphären only; Ausgabe money stays Mulberry `#b1407b` / Dark `#e87bba` | `--dataviz-series-*` and `--sphere-*-ink` in both blocks |
| Focus | A: brand-pink outline (`--ring` = `--primary-text`), 2px wide, 2px off the control; invalid is a red border, an icon and the message, no halo | `--ring`; the `focus-ring` utility in `packages/svelte/src/lib/styles/utilities.css`; `FIELD_CLASS`; `HERO_WRAP` |
| Info tone | A: a real blue, `oklch(0.52 0.13 250)` / Dark `oklch(0.78 0.10 250)` for mark and text | `--sev-info`, `--sev-info-text` (an alias), `--sev-info-tint-source` |
| Pink budget | C: keep the gradients, pink selections and glow; fix only the AA pairs | `--primary: var(--primary-strong)`; text wears `--primary-text`, decoration `--brand-vivid` |
| Card inset | 24px; 16px under the sm breakpoint is our addition, open for the owner | `--card-pad` in `packages/svelte/src/lib/styles/surfaces-chrome.css`; `CARD_PAD` reads it |

**Money and Sphären, measured.** The option values as written failed the dataviz validator
(petrol and olive under the chroma floor, petrol/olive 13.3 under normal
vision, Vermögen 2.57:1 on the card). Round 0 kept Dark inside the
validator's Dark band and missed the owner's ΔE 12 bar for colour-blind readers
(9.0). Round 1 lifted Dark by +0.2 L in Light's order, which put the Dark
Zweckbetrieb ΔE 4.3 from the Spende violet (0.6 for a deuteranope). The
shipped set is re-spaced from the pick's values, and its order
changed:

- Both themes: a dark pair (indigo < olive) under a light pair (petrol,
  terracotta), parted inside each pair by hue. Indigo is the darkest sphere
  because the Dark Spende violet and info blue sit at L 0.71 to 0.78.
- Light: `#0092b1` `#383b8e` `#c07250` `#615e01`; worst 19.5 normal, 12.2
  protan, tritan 12.5; every mark ≥ 3.64:1 on the card, ≥ 3.28 on the hover
  ground. The 25.10.2026 pass stepped indigo from L 0.43 to 0.40 so it clears the
  info blue and olive under tritanopia by ΔE 12; that puts it 0.03 under the
  validator's Light band, the second accepted FAIL (no in-band indigo clears
  both, searched).
- Dark: `#72dee8` `#666fce` `#feb38d` `#95a238`; worst 19.8 normal, 12.3
  protan, tritan 14.2. Three of four sit above the validator's Dark band, an
  accepted FAIL. The indigo dot reads at 4.0:1, APCA Lc 30.
- Every sphere keeps ΔE ≥ 10 from every money, status, selection and brand
  mark (≥ 8 under CVD from the cool ones); one named exception, terracotta
  against the Light warn mark at 6.2 (the price of the mark's 3:1 on `--muted`). Details: `docs/design/kit/dataviz.md`.
- Badge and running text wear `-ink`: 24 % towards black in Light, 20 %
  towards white in Dark, so the Dark ink keeps its hue.

**Info tone, measured.** Mark and text are the owner's value in both themes (an earlier
version put a darker 0.45 text under a 0.52 mark). Text 5.48:1 / 8.90:1 on the card,
4.59 / 7.28 on its tint. The Dark tint mixes from a deeper blue
(`--sev-info-tint-source`, `oklch(0.6 0.15 250)`), so the ground reads blue
next to the grey Entwurf tint. Against Zweckbetrieb, where a StatusPill and a
SphereBadge share a list row: text vs ink ΔEok 0.224 Light / 0.126 Dark,
dot vs dot 0.136 / 0.211, hue gap 27°; the floor is 0.12 for ink and dot in
both themes (guarded, 25.10.2026). The tints (0.020 / 0.012) cannot carry
the difference; ink, dot and hue do.

**Skeleton.** `--skeleton` is ink-900 at `--skeleton-mix`
alpha (a mix with `transparent`; 13 % Light, 10 % Dark), so it composes over
the ground it sits on. Measured against card, secondary/muted, popover, the
amount surface and the page background: 1.31 to 1.32:1 in Light, 1.26 to
1.33:1 in Dark; guarded between 1.25 and 1.35 on every
one of those grounds, so a loading block shows without reading as a filled
field. Tailwind: `bg-skeleton`.

**Pink budget, measured.** White on `--primary` was 3.61:1 on the vivid pink and is
5.04:1 on `--primary-strong`. As text that fill measures 3.53:1 on the Dark
card, so text uses `--primary-text` (a unit guard bans a bare `text-primary`)
and decorative tints and glows use `--brand-vivid`, which keeps the P3 lift. The
selected row mixes from `--au-primary-mix-source`: the same colour, or a step of its
ramp where that does not stand 3:1 off the card. `::selection` (`--highlight`) keeps the vivid tint
(Einnahme 2.94:1); it is a component exemption in the pair table until it moves to the
`-text` role.

**Sphären.** One colour per sphere, chrome and chart alike: badge, dot,
tile and bar read `--sphere-*`, which points at `--dataviz-series-*`. A sphere
hue may never be a meaning hue: petrol and olive replaced green and
violet. Badge text is `--sphere-*-ink` (24 % towards black in Light, 20 %
towards white in Dark).

**Paper.** The invoice preview is a white sheet in both themes, so it has its
own pinned ink ladder (`--paper-*`) with no Dark counterpart.

**Browser surfaces.** `::selection` wears `--highlight` (22 % / 35 % of
`--primary`), `caret-color` `--primary-text`, `scrollbar-color` `--ink-300`,
native `accent-color` `--primary-strong`, placeholders `--placeholder`.

## Look axes

A brand answers "which colours"; it does not answer "how loud". The outline of
a field reaches 3:1 against the card because a control whose boundary is its
only cue needs that much (WCAG 1.4.11), but a screen full of fields at 3:1
reads louder than its content, and most fields have a label, a place in a form
and a value that say what they are. No single number is right for both a public
form and a dense work screen. So the brand fills the strong edge
(`--au-field-edge-strong`, held to 3:1 by the contrast contract) and the app
picks the share of it that shows, with `data-aurora-edges`. Only `strong`
reaches 3:1 at rest. `regular`, the default, and `quiet`, a hairline, rest
below it on purpose: the fill, the label, the value or placeholder, hover and
focus tell a field too. An app that must meet WCAG 1.4.11 by the outline alone
sets `strong`, and `prefers-contrast: more` always takes it. The outline of a checkbox, a radio or a switch is the control itself: it
keeps 3:1 in every preset.

A preset holds plain numbers and the role holds the formula, not the other way
round. A number inherits through a nested brand or a Dark island as it is, and
the formula there mixes that scope's own ink with it; a finished colour would
carry the outer scope's ink along. It also means a preset needs no value per
brand or per mode. The mechanism, the knobs and how a brand pins the role are
in `docs/design/kit/theming.md`.

The fill of a quiet surface has the same problem from the other side. One fixed
grey is about 1.1:1 off a white card and less off a page with a colour, and no
fixed value is right on both. So `data-aurora-quiet` offers looks that lay a share
of a hue (`--au-quiet-source`, a brand slot) over the ground they meet. Quiet text on such a layer is half a step stronger
(`--au-quiet-ink`), because the third ink was chosen for white and near white. `fixed`, the
default, keeps the fixed fill.

## Elevation

`--elev-0` (hairline only) to `--elev-4` (modal). Each rung is a top lip, a
1px inset hairline ring, a surface step and a drop whose colour is `--ink-900`
mixed with transparency, not the old literal violet `rgb(168 85 247)`. In Light
the drop carries the depth, and each level's key shadow is further and softer
than the one below (guarded). In Dark a drop on a near-black page barely
shows, so each level also lifts its own surface with an inset white fill
(`--elev-N-surface`: card L 0.21 / 0.244 / 0.269, ΔL ≥ 0.02 guarded; level 4
keeps the step of level 3, so muted text on a dialog holds 4.5:1)
and grades its lip (`--elev-N-lip`, 5 / 7 / 9 / 11 % white). A surface that
already sits on `--popover` and wears `--elev-3` therefore reads a step
lighter than the popover ground. Every level has the same five-part shape, so
a hover from 1 to 2 animates instead of jumping. Tailwind's `shadow-xs` …
`shadow-2xl` map onto the drop part, so no black default shadow remains. `--shadow-card`, `--shadow-lift`,
`--shadow-card-edge` and `--shadow-card-edge-lift` alias the ladder for one
release.

## Type

Ten roles in the consuming app's `app.css` (`text-micro` 11 to `text-figure-xl` 48), each with
its line height and, for the large ones, negative tracking. 11 px is the floor;
weights 400/500/600/700 only (`font-extrabold` snaps to 700 until its call sites move onto the type roles). The
tracking tightens monotonically with size (title -0.012em, figure -0.021em).
Inter 4.1 (rsms) with the weight and optical-size axes, self-hosted in
`packages/svelte/src/lib/styles/fonts/` per script (the latin file preloaded by
the app's server hook): the `@fontsource-variable/inter` cut has no character
variants and no slashed zero, so `cv11` and `text-id` rendered nothing.
`scripts/subset-inter.py` rebuilds the files, and
tests/unit/inter-font-features.test.ts reads them against every feature the
CSS names. `cv11` and `calt` on `<html>`, and a metric-matched
`Inter Fallback` on Arial. `text-kpi-label` (was `text-eyebrow`) is for labels
above figures and column heads of three words or fewer, never a kicker above a
heading. `text-id` sets identifiers in Inter with tabular figures, the slashed
zero, an l with a tail and a serifed I (`zero`, `cv05`, `cv08`). The Storybook
chrome (`apps/docs/.storybook/manager.ts`) still loads fontsource for its own UI.

## Radius, spacing, icons

Radius roles inner 6, control 10, surface 14, stage 24, plus full. Tailwind's
names point at the roles (`rounded-sm` inner, `rounded-lg` control,
`rounded-xl` and `rounded-2xl` surface, `rounded-3xl` stage), so retuning a
role moves every old call site; the old 18 is gone at once. `rounded-nested` is
the outer radius minus the padding (floor 4) while the padding is smaller than
that radius; a shape further in is not concentric with the corner and takes the
control radius. Spacing roles label 6 (a
label to its own control), stack-tight 8, stack 16, stack-loose 24, section 48; `inset-card` and `gutter` are 16 on phones and 24 from `sm`. `form-row`
(`--au-form-row-gap`: 12, from 48rem 20, compact 16 there) is the gap between two
fields of one form group; from 32 on a field's status or error line stands
inside it, and a hint keeps 16 below it, or the whole gap where that is less.
In a Dialog or Sheet a form starts from 12, from 48rem 16. Icons
14 / 16 / 20 at Lucide stroke 1.75 with `absoluteStrokeWidth`.

## Motion

`--dur-instant` 90, `--dur-fast` 150, `--dur-base` 240, `--dur-slow` 320,
`--dur-overlay` 380 (the spring's settle time); `--ease-out`,
`--ease-out-expo`, `--ease-exit`, and one spring (`springCss(SPRING_SHEET)`,
critically damped: no bounce). Overlays sit on rungs: anchored popovers enter on
`--dur-fast` and leave on `--dur-instant`, modal surfaces close on
`--dur-fast`.
`--ease-out` is also Tailwind's own theme name, so the `ease-out` utility
runs on the ladder curve app-wide; `ease-in` and `ease-in-out` keep
Tailwind's defaults on purpose. motion-ladder.test.ts forbids literal
fallbacks beside a ladder name in the kit's motion files. Reduced motion keeps fades and state
feedback and drops travel; the global `0.01ms !important` kill switch was
removed because it also erased the dialog fade. The tw-animate reduce rule
matches the variant classes the kit writes (`[class*="animate-in"]`), so
popovers and menus drop their zoom and slide too.

## Focus

`focus-ring` / `focus-ring-inset` utilities and the base `:focus-visible` draw
a 2px `--ring` outline with a 2px gap, outside the border, so focus never reads
as a border colour change. FIELD_CLASS wears `focus-visible:focus-ring`: its
old ring was a box-shadow that the invalid state's red ring replaced, so a
focused invalid field showed no focus. Under forced colours the base layer
restores a system outline even where a component used `outline-none` with a
ring.

## Guards

`eslint.config.js` warns in `ui`, `layout` and `charts` on `text-[Npx]`,
`rounded-[Npx]`, `outline-none`, raw palette colours, alpha steps on role
fills, raw motion values and literal fallbacks on the motion ladder. The next major version turns
them into errors.
