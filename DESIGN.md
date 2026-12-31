---
name: Aurora
description: A calm design system for line-of-business screens, where the one primary action is the thing that looks lit.
# generated:start tokens (taken from the token files; compare it when they change)
colors:
  page: "#ffffff"
  card: "#ffffff"
  well: "#f5f2f7"
  ink-strong: "#181320"
  ink-body: "#383442"
  ink-quiet: "#6b6776"
  ink-mark: "#8e8899"
  primary: "#d6116f"
  primary-on: "#ffffff"
  primary-partner: "#c411b5"
  primary-text: "#c71e6e"
  critical: "#dc2626"
  critical-text: "#b91c1c"
  warn: "#f59e0b"
  warn-mark: "#ba7c16"
  warn-text: "#b45309"
  info: "oklch(0.52 0.13 250)"
  success: "#0d7654"
typography:
  micro:
    fontSize: "0.6875rem"
    lineHeight: 1.35
  meta:
    fontSize: "0.75rem"
    lineHeight: 1.4
  body:
    fontFamily: '"Inter Variable", "Inter Fallback", ui-sans-serif, system-ui, sans-serif'
    fontSize: "0.8125rem"
    lineHeight: 1.45
  lead:
    fontSize: "0.9375rem"
    lineHeight: 1.45
  title-s:
    fontSize: "1.125rem"
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontSize: "1.3125rem"
    lineHeight: 1.25
    letterSpacing: "-0.012em"
  display:
    fontFamily: '"Inter Variable", "Inter Fallback", ui-sans-serif, system-ui, sans-serif'
    fontSize: "1.5rem"
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  figure-s:
    fontSize: "1.875rem"
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  figure:
    fontSize: "2.25rem"
    lineHeight: 1
    letterSpacing: "-0.021em"
  figure-xl:
    fontSize: "clamp(2.5rem, 1.9rem + 2.5vw, 3rem)"
    lineHeight: 1
    letterSpacing: "-0.022em"
rounded:
  inner: "6px"
  control: "10px"
  surface: "14px"
  stage: "24px"
  full: "9999px"
spacing:
  label: "0.375rem"
  stack-tight: "0.5rem"
  stack: "1rem"
  stack-loose: "1.5rem"
  section: "3rem"
# generated:end tokens
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-on}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink-strong}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  button-critical:
    backgroundColor: "{colors.critical}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  field:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink-strong}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "44px"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.surface}"
    padding: "24px"
  well:
    backgroundColor: "{colors.well}"
    rounded: "{rounded.control}"
  tooltip:
    typography: "{typography.meta}"
    rounded: "{rounded.inner}"
    padding: "6px 8px"
---

# Design System: Aurora

## Overview

**Creative North Star: "The Calm Instrument"**

Precise, quiet, measurable: a tool a person trusts with numbers. Nothing on it moves, glows or shouts unless it is the one thing to do next.

A screen at rest shows surfaces, type and space, and almost no drawn lines. The one thing that looks lit and pressable is the primary action. Depth is a budget, spent where it carries meaning: on what commits and on what floats. Everything else earns its quality through rhythm, alignment, concentric corners, exact states and the way it answers a press.

Aurora is a library, so its look has three owners. The library fixes the grammar, an app makes a few named choices, and a brand fills in the colours. A review asks first whose decision it is looking at.

**Key Characteristics:**

- Calm surfaces edged by a ring inside their shadow, never by a border.
- One lit primary button with real depth, as the signature.
- Status tones that mean the same in every brand.
- Roles instead of values, for colour, corner, space, type and time.
- Light and Dark as equals, each with values of its own.

### Who decides what

- **The library fixes** what each status tone means, the tint formula, the type and spacing roles, the control heights, the motion ladder, the focus outline, the press grammar and every named rule below. Breaking one is a finding.
- **The app chooses** how firmly fields draw their edge (`data-aurora-edges`: `quiet`, `regular`, `strong` or `custom`), how much depth the buttons beside the primary have (`data-aurora-depth`: `flat`, `soft`, `raised`, `plastic` or `custom`), which way a field leaves its surface in Dark (`data-aurora-fields`: `raised`, `recessed` or `custom`), what a read-only field keeps of its box (`data-aurora-readonly`: `boxed`, `plain` or `custom`), how a filled button waits (`data-aurora-gated`: `tint`, `outline` or `custom`), how a pinned bar meets the content (`data-aurora-pinned`: `fade`, `line` or `custom`), how lively the status tones are (`data-aurora-tones`: `classic`, `pop` or `custom`), how a chosen filter pill is marked (`data-aurora-chosen`: `tint`, `solid` or `custom`), what a quiet surface is made of (`data-aurora-quiet`: `fixed`, `outline`, `tint`, `inset`, `lift` or `custom`), how a status pill draws its sign (`data-aurora-marks`: `plain`, `outline`, `solid` or `custom`), whether it has an edge (`data-aurora-status`: `plain`, `edged` or `custom`), the density (`data-aurora-density`: `comfortable`, `compact`, `touch`, `kiosk`), the form rhythm (`auto`, `dense`, `tight`, `snug`, `regular`, `roomy`), the mode, and each page's width (named or any CSS length), for all of it or for a part. Every value is right; hold the screen against what the value promises.
- **The brand contributes** the identity and primary colours, one or two of them in the button's fill, the surfaces and their tint, the inks, the full strength of edges, the corner radii, the typeface, the page ground, and the hue of drops and glows. None of it is a defect in itself; hold it against the contrast contract, not against a taste.

The frontmatter holds the Light values of `aurora`, the brand that applies when an app names none. Every other brand has values of its own, such as the grey `neutral`, which shows the system in nobody's colour. Judge a screen by the brand it wears. Values: [default.css](packages/tokens/src/lib/brands/default.css), [neutral.css](packages/tokens/src/lib/brands/neutral.css), [core.css](packages/tokens/src/lib/core.css). How the owners fit together: [theming.md](docs/design/kit/theming.md).

## Colors

Ink on paper, one brand colour for the act, and tones that are kept for judgements.

### Primary

- **Primary fill** (`--au-primary-fill`): the ground of the primary button. It stands 3:1 off the card and the page. A second brand colour (`--au-primary-partner`) makes the fill two-coloured; one colour gives a flat fill.
- **Primary text** (`--au-primary-text`): links and the focus outline. The text of what is selected (`--au-selected-text`) is the same ink, and the strongest one in a grey brand. The identity colour itself (`--au-identity`) is never text.

### Tertiary

- **Critical, warn, info, success** (`--au-critical-*` and so on): how a thing stands. Red is a failure or a refusal, amber asks a person to act, green is settled. What is merely open wears the neutral `open` tone, never amber. These four are not brandable; the open mark is a brand slot. The app's tones setting picks between two checked sets of them, `classic` (the default) and the livelier `pop`; what a tone means is the same in both.
- **Figures and charts** (`--au-figure-*`, `--au-chart-*`): a balance below zero is a rose, and it keeps that colour in every set. It is data, so it follows neither the tones setting nor, by default, the brand: a brand may set the figure roles.

### Neutral

- **Surfaces** (`--au-surface`, `-raised`, `-overlay`, `-sunken`): page, card, what floats, and the well inside a card.
- **Ink** (`--au-ink-1` to `--au-ink-4`): strong text, body, quiet text, marks. Step 3 is the floor for text; step 4 is for icons and separators only.
- **Edges**: `--au-edge-hairline` rings a surface and parts rows; `--au-edge-rule` is the firmer line above a total; `--au-field-edge` and `--au-button-edge` follow the app's edges setting; `--au-control-edge` draws a checkbox, radio or switch at 3:1 in every setting, and, dashed, the area that waits for a file.

Dark is chosen, not inverted: every value that differs has a Dark half in the token files.

### Named Rules

**The Judgement Rule.** A status is a judgement, a figure is a quantity. An amount below zero is not an error and does not wear the critical tone; figures and charts have their own colours (`--au-figure-*`, `--au-chart-*`). Under the `pop` tones a loss and an error look alike in Light, so an app that shows both on one page stays on `classic`.

**The Never Colour Alone Rule.** A status has a word or a glyph, a selection a check, a fill or a weight, a field in error a message.

**The One Tint Rule.** Every resting tint is one formula, `--au-tint-mix` of a colour into `--au-tint-ground` (read through `--au-tint-plane`); hover tints and icon tiles are fixed steps deeper. Retune the mix or the ground, never a single tint. On an overlay in Dark the ground is a darker step of it, without colour like the ground itself: the overlay is lighter than a card, so a tint, and the ground of a figure or a chart, lies in it like a well (`data-aurora-plane`, set by the overlays themselves). The status tones are the exception: in Light the tints, edges and tiles of critical, warn and success have shares of their own on the tones axis (`--au-tones-<tone>-tint`, `-edge`, `-tile`). In Dark critical takes a larger share of a cooler red, so an error never reads as a warning.

Contrast pairs and swatches: [Foundations/Color](apps/docs/src/lib/kit/foundations/Color.mdx). Charts: [dataviz.md](docs/design/kit/dataviz.md).

## Typography

**Display, Body and Label Font:** Inter 4 Variable, with a metric-matched fallback, self-hosted. It is a deliberate default for dense data: one family, tabular figures, clear identifiers. A brand may replace it through `--au-font-sans`.

### Hierarchy

- **Display** (1.5rem, 1.15): the page title.
- **Title** (1.3125rem, 1.25) and **title-s** (1.125rem, 1.3): sections of a page; cards and dialogs.
- **Lead** (0.9375rem, 1.45): running text, row titles, the text of a field under a fine pointer.
- **Body** (0.8125rem, 1.45): dense interface text, rows, table cells.
- **Meta** (0.75rem, 1.4) and **micro** (0.6875rem, 1.35): captions and helper text; counters, badges and chart ticks, and column heads and group labels in caps. Micro is the floor.
- **Figure-s, figure, figure-xl** (1.875rem to 3rem): amounts and key figures, one hero figure per screen.

Button labels are 14px (large 17, extra large 20). Four weights only: 400, 500, 600 and 700.

### Named Rules

**The Figures Line Up Rule.** Figures are tabular wherever two of them can be compared. An identifier wears `text-id`, never a monospaced face. A figure never truncates: a cut amount is a wrong amount.

**The Sixteen Pixel Field Rule.** Field text is 16px under a coarse pointer, so a phone does not zoom on focus.

**The No Kicker Rule.** The small label style names something: a figure, a column, a group of fields. It is never a decorative line above a heading.

Samples: [Foundations/Typography](apps/docs/src/lib/kit/foundations/Typography.mdx).

## Layout

The base step is 4. Space comes in roles: `label` between a label and its control, `stack-tight` between a title and its meta line, `stack` between siblings, `stack-loose` between groups in a card, `section` between regions. A card's inset and a page's gutter are 16px on a phone and 24px from 640px (a card's inset stays 16px in the compact and touch densities); `PageShell` pads by its own width and steps to 32px from 1024px. The gap from field to field is one value per form group, `--au-form-row-gap`: 12px on a phone and 20px from 768px by default, 16px there in the compact density, or the form rhythm the app names. A form in a dialog or a sheet that names none is no wider than 16px from 768px. A hint keeps 16px below itself, or the whole gap where that is less. A one-line error stands inside a gap of 32px or more and moves nothing; in a closer form it opens a row of its own. A pinned action bar spans the window and keeps its actions on the page's column: the last one ends where the page's content ends, at 390 as at 3440px. A top bar keeps at least the list's measure, so the navigation stays where it is from page to page.

A page has a measure. `PageShell` names four: `form` (40rem), `list` (75rem), `wide` (105rem) and `full` (150rem). A side pane adds its own width; the content does not stretch. Beside a navigation every page starts on one edge, worked out from the list's measure, and its own measure moves only its end. A component answers to the width of its container, not to the window.

**Look at a page at 390, 744, 1024, 1440 and 3440px, each in Light and in Dark:** a phone, a small and a large tablet, a laptop, a very wide window. A component also holds at 320px without sideways scroll. The phone layout ends at 40rem of the window (`railFrom` on `AppShell` moves the frame's own to 48rem at most), and for a part inside a page at 34rem of its own width: beyond that a dialog is centred and acts are as wide as their words. Some parts still wait for 48rem (the action bar, the gap between fields) and move with their next change. A target's size follows the pointer, not the width.

A control is 44px high by default (`sm` 32, `lg` 52, `xl` 64). In a toolbar, a filter bar, a pager or a list head every control takes the row's height, `--au-control-h-row`: 40px under a fine pointer (compact 32, touch 44), 44px under a coarse one. With a mouse in a window under 48rem a list head in its wide form takes 44px too. A segmented control that stands alone takes that height on each segment and its track grows round them; on a line with other controls the track takes the row's height.

### Named Rules

**The Inner Is Smaller Rule.** The gap inside a group is smaller than the gap between groups, which is smaller than the inset of the surface around them. A label sits closer to its own control than to the control above.

**The Full Row Rule.** In a stacked form every control fills its column, the date field and the submit button too. Two short controls share a row on purpose, never because one ended early. In a wider form footer two buttons may stand in a row at the end edge.

**The One Row Height Rule.** Controls that stand in one row share one height. A pill is lighter than a control: it keeps its own height on their centre line, with a 44px target under a finger.

**The Writing Direction Rule.** Layout uses logical start and end, never left and right.

Heights, densities and rhythm: [Size and density](apps/docs/src/lib/kit/foundations/SizeAndDensity.mdx), [Spacing, radius, canon](apps/docs/src/lib/kit/foundations/Spacing-Radius-Canon.mdx).

## Elevation & Depth

One light from above. Each level is the same five parts: a top lip, a 1px ring inside the surface, a surface step, and a close and a soft drop. In Light the drops carry the depth. In Dark a drop barely shows, so the lip and a lighter surface carry it. Drops on surfaces mix from the ink. A coloured drop belongs to the primary action, in this release to a chosen filter pill, and from `raised` on to a critical or success button.

### Shadow Vocabulary

- **Level 0** (`--au-elev-0`): the ring alone.
- **Level 1** (`--au-elev-1`): a card, the thumb of a switch, the chosen segment.
- **Level 2** (`--au-elev-2`): a card that lifts under the pointer.
- **Level 3** (`--au-elev-3`): menus, popovers, tooltips; a toast uses its drop.
- **Level 4** (`--au-elev-4`): dialogs and sheets, in Dark no lighter than a menu: the scrim parts them from the page.
- **Primary button** (`--au-button-primary-elev`, `-hover`, `-press`): a top light, a contact shadow and a soft drop; a press trades them for an inner shade.
- **Buttons beside it** (`--au-button-{secondary,critical,success}-elev`, `-press`): the app's depth. `flat` has none. `soft`, the default, puts a contact shadow under the neutral button. `raised` also gives critical and success a top light and a drop in their own hue. `plastic` also makes the neutral button a key, with a lit face and a firm lower edge.

### Named Rules

**The One Lit Action Rule.** A view has one primary button, and its depth is the system's signature, the same in every depth an app can choose. What stands beside it has the app's depth (`data-aurora-depth`), by default a contact shadow under the neutral button and nothing under critical and success. A dialog is a view of its own.

**The One Step Up Rule.** In Dark a page, a card and a dialog are three steps of one hue. A neutral button is a light layer one step above whichever it stands on (`--au-button-secondary-ground`), never the colour of one of them. In Light it is white and its edge carries it.

**The Ring Inside The Shadow Rule.** A surface on the page is edged by the ring in its elevation, never by a border. The edge costs no box pixel, so a lift moves nothing.

**The No Frame In A Frame Rule.** A surface inside a framed surface is a well: a step down in tone, never a second ring, border or card. Under a quiet look other than `fixed` it wears the edge or the depth of that look, and nothing beside it.

**The Opaque Chrome Rule.** Nothing is readable under, above or beside something pinned. A pinned bar or a sticky head is opaque, in the ground of the page or card it stands on (an app whose page is a gradient names it in `--au-pinned-fill`), with no shadow or blur on the edge. Content dissolves into the bar over `--au-pinned-fade` (24px); where the app chose `data-aurora-pinned="line"`, a hairline parts the two in place of the fade. Either is drawn only while there is content beneath. A phone's bottom bar shows a hairline beside the fade too, because it stands over the page's own cards; it has none while an action bar rests on it. Where the app shell gives the page an edge of its own (its sheet or tone frame), a fade under the top bar is 10px, so that the page keeps its edge and corners; over a bottom bar with a raised button the fade starts above that button. In a long dialog or sheet the contents dissolve towards its header and its footer, whatever the bars of the app end with; there an app sets a hairline, or both, by itself (`overlayScrollEdge`). An action bar at a sheet's foot carries on the sheet's own line. Modals, toasts and side rails are not pinned chrome, and a floating card on an opaque ground keeps its ring and shadow.

## Shapes

Corners are roles, and a brand may choose sharper or rounder ones, so nothing may rely on a number.

- **Inner** (6px): things inside a control or a row, such as a segment in a row, a tooltip; classification chips and badges.
- **Control** (10px): buttons, fields, option cards, a segment that stands alone. A large button takes the surface corner.
- **Surface** (14px): cards, callouts, menus, popovers, toasts, dialogs, sheets.
- **Stage** (24px): the one stage card of a public page.
- **Full**: status and filter pills, counters, radios, switches.

Lines are few. Space separates siblings and groups; a hairline separates rows of data; elevation separates what floats. Icons are Lucide at 14, 16 or 20px with a 1.75 stroke.

### Named Rules

**The Concentric Corner Rule.** A surface near the corner of a padded surface takes the outer radius minus the inset (`rounded-nested`, floor 4px). Further in it takes the control radius.

## Components

The parts below show the grammar. Each component has its own rules, states and measures (its page in the Handbook; in an app `pnpm exec aurora-skills component <Name>`), and [the charter](packages/svelte/CHARTER.md) has the API.

### Buttons

Pressable, and only one of them lit.

- **Primary:** the brand's fill, two-coloured where the brand gives a second colour, with a top light and a drop in its own hue. On hover the fill shifts and the drop deepens.
- **Secondary:** the card's ground in Light, a light layer in Dark, with an edge as firm as the field beside it, and by default a contact shadow under it. **Ghost** and **link** have no ground.
- **Critical, success:** a fill in the tone, flat unless the app chose `raised` or `plastic`. **Warn** and the quiet critical look are a tint with an edge.
- **Unavailable, three ways:** _disabled_ locks a filled act to a neutral fill and leaves a bordered one its hairline; _gated_ stays focusable and names the reason beside it (a filled act waits on a hint of its own colour with its label in that colour, a bordered one on the neutral ground with a quiet label, in which critical and warn keep a hint of their colour, a ghost with the quiet label alone); _busy_ keeps colour and width and shows a spinner.
- **Done:** a finished action draws its check and blooms once in its own hue.

### Chips and pills

A status or filter pill is fully round; a classification chip takes the inner corner. A filter pill at rest wears the button edge as a ring. A chosen filter pill takes the brand's fill (`--au-pill-fill-on`) with the brand glow by default; an app that sets `data-aurora-chosen="tint"` marks it with the chosen tint, its ink and a ring instead, so the primary button stays the one lit thing. There a set filter trigger is a chosen pill too. Where a generated brand's ink is nearly grey, a chosen label takes the strongest ink, so it never looks switched off beside the others.

In a row of tools the form tells the meaning. A **pill filters**: 30px high on the row's centre line, 8px apart, with a 44px target under a finger. A **box searches or acts**, sorting included, and all boxes of a row share one height: 40px with a mouse, 44px under a finger.

### Cards and wells

A card is a ring inside level 1 on the surface corner, with an inset of 24px (16px on a phone). It lifts to level 2 only where the whole card is a link. A well is a step down in tone inside it.

What a well, a tile and a neutral chip are made of is the app's choice (`data-aurora-quiet`). `fixed`, the default, is one fixed fill. `outline` is a firm line with hardly a fill, `tint` a layer in the brand's quiet hue (`--au-quiet-source`), `inset` a surface let into its ground, `lift` a white tile with a soft drop for what can be pressed, and a pale tint for the rest. The fine edge of these looks belongs to the surface and is no second frame. A quiet surface has to be told from the ground it lies on, a tinted page included. What floats can be pressed, so a well or a chip never has the drop; `outline` sits close to a field and a secondary button. What a person can press wears `quiet-pressable`, with its own hover, press, chosen and disabled.

### Fields

A field is told by its fill, its label, its value and its outline. In Dark the fill is a layer one step lighter than whatever the field stands on (`--au-field-ground`); `data-aurora-fields="recessed"` makes it a step down. How firm the outline is at rest is the app's choice.

- `regular`, the default, and `quiet` rest below 3:1 on purpose. `strong` reaches 3:1 by the outline alone, and `prefers-contrast: more` always takes it. An app that must meet WCAG 1.4.11 by the outline sets `strong`.
- **Focus:** the outline, outside the edge. **Invalid:** the critical edge on all four sides, an icon and a message. **Read-only:** a lighter edge. **Disabled:** the well in Light, no ground in Dark, with quiet ink.

### Navigation

The current place wears the quiet tint of a chosen thing with its ink (`--au-selected-tint`, `--au-selected-text`), or a line in `--au-current-indicator`, such as the bar on the top edge of the bottom bar. A page's own navigation marks its place in ink, so two current places on one screen never wear the same mark. Colour alone never tells it: the label is heavier, or a line stands beside it.

### Status

A pill, a callout or a toast reads one tone and ships its mark: an icon, a ring for open, nothing on a neutral or brand pill. A status pill is a soft fill without an edge; its check and its cross stand alone, the pill is their frame. A callout is flat: a tint without an edge, its icon on a 32px tile one step deeper in the same tone, with no coloured stripe at the side. A toast that needs an answer stays until it is closed.

### Focus, press and motion

**The One Focus Rule.** Focus is a 2px outline in `--au-focus-ring` with a 2px gap (`focus-ring`), inset on tabs, segments, menu items and rows, and where a scroller would clip it. Never a change of border colour alone, never a box-shadow ring.

**The Press Grammar Rule.** A labelled button shrinks to 0.98 (`press-scale`), an icon alone to 0.96. A filter pill and a navigation row sink 1px; `press-sink` is the utility for a pressable row or card. A button that is not primary also takes one step of its label's colour over its ground, at every pointer; critical and success take a darker step, and warn and the links press as they hover. A control that opens a popup does not move, it tints. Never both on one element.

**The Ladder Rule.** Durations are `--dur-instant` (90ms), `--dur-fast` (150ms), `--dur-base` (240ms), `--dur-slow` (320ms) and `--dur-overlay` (380ms); curves are `--ease-out`, `--ease-out-expo`, `--ease-exit` and one spring that settles without a bounce. Beside the ladder stand `--au-dur-loop` (1400ms, the one loop), `--au-dur-ambient` (4000ms) and the 420ms completion moment. Leaving is faster than arriving. Reduced motion keeps fades and state feedback and drops travel and scale.

More: [States](apps/docs/src/lib/kit/foundations/States.mdx), [Motion](apps/docs/src/lib/kit/foundations/Motion.mdx), [Accessibility](apps/docs/src/lib/kit/foundations/Accessibility.mdx).

## Do's and Don'ts

### Do:

- **Do** read role tokens (`--au-*`) or their utilities for every colour, corner, space, height and duration.
- **Do** change a look by its setting: the edges, the depth, the density, the mode, the brand. Look at it in a second brand before calling it done.
- **Do** separate siblings with space and rows of data with a hairline.
- **Do** keep a waiting form's button pressable and say what is missing.
- **Do** give every touch target at least 44px, even where the visible part is smaller.
- **Do** say so, with the reason, where a rule here does not fit: on the component's page in Aurora, in the app's own design document in an app.

### Don't:

- **Don't** put a second primary button in a view, or lend its depth to a status, a figure or an icon.
- **Don't** put a card in a card, or a border around a surface that has an elevation.
- **Don't** tint, blur or outline pinned chrome to make it stand out.
- **Don't** write a hex value, a literal radius, a literal shadow or a literal duration in a component.
- **Don't** name an app's setting or a brand's colour, corner or typeface as a defect. Report what it breaks: a contrast pair, a promise of the setting, a rule above.
- **Don't** repaint a status tone to fit a brand.
