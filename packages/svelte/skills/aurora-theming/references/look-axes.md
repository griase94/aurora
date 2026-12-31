# Look axes

A look axis is one choice about how the interface looks that an app makes for all of it and
may make again for a part of it. It is an attribute, `data-aurora-<axis>`, with named presets
and `custom`. It is no brand slot: every brand answers an axis with its own colours, so an
axis works in every brand, in Light and Dark.

## How an axis works

- **The nearest one wins.** The attribute goes on any element; everything below follows it
  until an element further in carries the attribute again.
- **A preset is a set of knobs** (`--au-<axis>-…`): plain numbers or a keyword, and in `tones`
  literal colours. Components read roles (`--au-field-edge`), and a role is a formula over the
  knobs and the brand's slots. Set the preset or the knobs; never the role.
- **`custom` sets nothing.** The element sets the knobs itself, inline or in its own CSS, and
  everything below inherits them. A knob it leaves out keeps the value of the scope around
  it, or the default preset's where there is none. Write a plain value, never a `var()`.
- **More contrast overrides.** Where an axis names a preset for `prefers-contrast: more`
  (`edges` and `status` do), every scope of it takes that preset then, a custom scope too, and over
  inline knobs. The person asked their system for it; an app does not undo it.
- **A brand that sets a role pins it.** A hand-written brand that sets `--au-field-edge`
  itself keeps that exact edge on its own element, whatever the axis says there. A brand
  fills the `-strong` slots ([brand.md](brand.md)) and leaves the share to the axis.

## Reading an axis from the installed version

`aurora.css` in the tokens package is the whole token list in one file: the roles, the
knobs, the presets and the default brand. Everything below reads that one file. No
`node_modules/@aurora/tokens`? The app installs only `@aurora/svelte`, and the package lies beside
it: `ls "$(realpath node_modules/@aurora/svelte)"/../aurora-tokens/dist/aurora.css`, or with npm
`ls node_modules/*/aurora-tokens/dist/aurora.css`. Put that path into the commands.

The presets:

```sh
grep -o -h -E 'data-aurora-[a-z-]+="[a-z0-9-]+"' node_modules/@aurora/tokens/dist/aurora.css | sort -u
```

The knobs of one axis and their value in one preset (here `edges` and `quiet`):

```sh
grep -o -h -E -- '--au-edges-[a-z0-9-]+' node_modules/@aurora/tokens/dist/aurora.css | sort -u
sed -n '/data-aurora-edges="quiet"/,/}/p' node_modules/@aurora/tokens/dist/aurora.css
```

In code, the table of axes is `LOOK_AXES` from `@aurora/tokens/tokens`: per axis its
attribute, its presets, the default and, if it has one, the preset `prefers-contrast: more`
takes. A settings screen that offers the choice builds its options from it.

## `edges`: how firmly a field and the neutral button beside it draw their outline

`data-aurora-edges`

| Preset    | What it is for                                                                                    | What it promises                                                                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quiet`   | calm screens, where a field is found by its fill, its label, hover and focus                      | a hairline at rest, below 3:1 on purpose; hover firms it; focus and invalid are unchanged                                                                         |
| `regular` | the default: an outline found at a glance that does not outshout the content                      | below 3:1 at rest; a field and a button in one row wear one edge strength                                                                                         |
| `strong`  | public forms, bright surroundings, and apps that must meet non-text contrast by the outline alone | 3:1 against the card and the page grounds on every outline of a row, except on the default brand's Dark page ground (2.98:1); what `prefers-contrast: more` takes |
| `custom`  | a look no preset reaches                                                                          | nothing: the element sets the knobs itself, and the app checks what it set                                                                                        |

**Read the promise before you pick.** Only `strong` reaches 3:1 for an outline at rest.
`regular` and `quiet` rest below it on purpose: a field is also found by its fill, its label,
its value or placeholder, and its hover and focus states. An app that must meet WCAG 1.4.11
by the outline alone sets `strong` on its root.

| Knob                    | What it is                                                                    |
| ----------------------- | ----------------------------------------------------------------------------- |
| `--au-edges-rest`       | the share of the brand's strong field edge a field rests on                   |
| `--au-edges-hover`      | the share of the strong hover edge under a pointer                            |
| `--au-edges-readonly`   | the share of the strong read-only edge                                        |
| `--au-edges-action`     | the share a neutral outline button and a pill rest on: keep it at the field's |
| `--au-edges-mark-width` | the edge width of a checkbox or radio mark; no component reads it yet         |

- Fields, the secondary button, toolbar buttons and filter or toggle pills follow the axis.
- **Marks do not.** The outline of a checkbox, a radio or a switch is the control itself,
  so it keeps 3:1 in every preset.
- `data-field-style="crisp"` and `"flat"` are the older way and deprecated: they reach
  fields only, so a button beside such a field keeps the axis's edge. `crisp` is close to
  `strong`, `flat` to `quiet`. Replace the attribute on the same element; left beside the
  axis it still sets the fields.

```css
.booking-form {
  /* <form class="booking-form" data-aurora-edges="custom"> */
  --au-edges-rest: 35%;
  --au-edges-hover: 45%;
  --au-edges-readonly: 45%;
  --au-edges-action: 35%; /* the buttons and pills beside the fields: the same line */
}
```

## `depth`: how far a button other than the primary is raised

`data-aurora-depth`

| Preset    | What it is for                                                                                                                                            | What it promises                                                              |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `flat`    | a look of tone and line: of the buttons, only the primary is raised                                                                                       | secondary, critical and success buttons paint no shadow                       |
| `raised`  | the default: every filled commit is raised the way the primary is, critical and success in their own colour; a secondary button rests on a contact shadow | the primary no longer stands out by depth beside a critical or success button |
| `custom`  | a look no preset reaches                                                                                                                                  | nothing: the element sets the knobs itself                                    |
| `soft`    | deprecated: a contact shadow under a secondary button, critical and success flat fills                                                                    | use `raised` or `flat`                                                        |
| `plastic` | deprecated: `raised`, and a secondary button is a key with a top light, a face and an underside                                                           | use `raised`                                                                  |

| Knob                 | What it is                                                                 |
| -------------------- | -------------------------------------------------------------------------- |
| `--au-depth-commit`  | the share of its lift a critical or success button wears                   |
| `--au-depth-contact` | the share of the contact shadow under a secondary button                   |
| `--au-depth-key`     | the share of the key (top light, face, underside) a secondary button wears |

- **The primary button is not on the axis.** It keeps its depth in every preset, because it
  is the one action a screen is built around; only a primary that is given a fill of its own
  has none. A brand can flatten it with `FLAT_PRIMARY` from `@aurora/tokens/tokens`; do that
  only when the app was asked for a flat look as a whole, and set `data-aurora-depth="flat"`
  with it: under the default the buttons beside it would be raised and the primary flat.
- `soft` and `plastic` are deprecated and work until a cleanup release. Write `raised` or `flat` for them; to keep the
  look, `custom` with `--au-depth-commit: 0%`, `--au-depth-contact: 100%`, `--au-depth-key: 0%` (`soft`), or all three at `100%` (`plastic`).
- The tinted, ghost and link looks have no depth in any preset. Toolbar buttons, fields and
  surfaces are not on the axis: a card keeps its own shadow, under `flat` too.
- `prefers-contrast: more` changes nothing here: depth is never the only sign of anything.
- On the root it goes on `<html>` or `<body>`, so that dialogs and menus get it too.

## `tones`: which red, amber and green the status tones wear

`data-aurora-tones`

| Preset    | What it is for                                                                           | What it promises                                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `classic` | the default: a sober red, amber and green that sit back behind the brand                 | every status role passes the contrast contract in Light and Dark on the default brand, except warn text on its Light page ground (4.42:1) |
| `pop`     | a livelier traffic light: a rose red in text and marks, a sunnier amber, a fresher green | every status role passes the contrast contract in Light and Dark on the default brand                                                     |
| `custom`  | a set of tones no preset reaches                                                         | nothing: the element sets the knobs itself, and the app checks the contrast of what it set                                                |

| Knob                             | What it is                                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------------------- |
| `--au-tones-critical-8`          | the tone the critical tint is drawn from, in Light the edge and the tile too                |
| `--au-tones-critical-9`          | the critical fill, behind white                                                             |
| `--au-tones-critical-10`         | the critical fill under a pointer                                                           |
| `--au-tones-critical-11`         | critical text; in Dark the edge and the tile are drawn from it                              |
| `--au-tones-critical-mark`       | the critical mark: a dot, an icon                                                           |
| `--au-tones-warn-9`              | the warn fill, and the tone its tint, edge and tile are drawn from                          |
| `--au-tones-warn-10`             | the warn mark in Light; Dark takes the fill                                                 |
| `--au-tones-warn-11`             | warn text                                                                                   |
| `--au-tones-warn-12`             | the dark ink on the warn fill                                                               |
| `--au-tones-success-8`           | the tone the success tint, edge and tile are drawn from                                     |
| `--au-tones-success-9`           | the success fill, behind white, and the mark in Light                                       |
| `--au-tones-success-11`          | success text, and the mark in Dark                                                          |
| `--au-tones-critical-tint`       | the share of the tone in the critical tint, in Light                                        |
| `--au-tones-critical-tint-hover` | the same under a pointer                                                                    |
| `--au-tones-critical-edge`       | the share in the edge of a critical surface, in Light                                       |
| `--au-tones-critical-tile`       | the share in a critical icon tile, in Light                                                 |
| `--au-tones-warn-tint`           | the share in the warn tint, in Light                                                        |
| `--au-tones-warn-edge`           | the share in the edge of a warn surface, in Light                                           |
| `--au-tones-warn-tile`           | the share in a warn icon tile, in Light                                                     |
| `--au-tones-success-tint`        | the share in the success tint, in Light                                                     |
| `--au-tones-success-edge`        | the share in the edge of a success surface, in Light                                        |
| `--au-tones-success-tile`        | the share in a success icon tile, in Light                                                  |
| `--au-tones-mix`                 | the colour space of those mixes: `srgb` keeps the hue of the tone, `oklab` is the default's |

- A colour knob is a literal colour, or `light-dark(a, b)` where Light and Dark differ.
- Info, the neutrals and the brand's colours are not on the axis. Neither is data: the chart
  roles and `--au-figure-negative`, `--au-figure-positive` and their `-mark` and `-tint`, which
  colour a balance that stands as a figure, have one value in every preset.
- Leave `pop` out where the app has to stay sober, and under a brand whose primary is itself a
  rose, a crimson or a leaf green: `createBrand` warns with `status-collision` per preset. The
  default brand's magenta is close to that. Leave it out too where a loss and an error stand on
  one page: in Light the critical text of `pop` and `--au-figure-negative` look the same.
  Under `classic` they are close, so the sign and the word have to say which one it is.
- A mode island of the other mode inside a custom scope (a Dark panel on a Light page): a
  production build lowers `light-dark()` on the element that declares a colour, so the island
  inherits the outer half of every colour pair of the axis, not only of those the app changed.
  Give the island a named preset, or restate all colour knobs of the axis on it;
  `data-aurora-tones="custom"` on the island alone does not help.
- `prefers-contrast: more` changes nothing here. A status keeps its icon, word or sign in every
  preset; colour is never the only one.
- On the root it goes on `<html>` or `<body>`, so that toasts and dialogs get it too.

```css
.control-room {
  /* <section class="control-room" data-aurora-tones="custom"> */
  --au-tones-warn-9: #ffb000;
  --au-tones-warn-11: light-dark(#8f4a00, #ffc94d);
  --au-tones-warn-tint: 18%;
}
```

## `marks`: how a status pill draws its sign

`data-aurora-marks`

| Preset    | What it is for                                                          | What it promises                                                                 |
| --------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `plain`   | the default: the check and the cross stand alone, the pill is the frame | every tone has an outline of its own at 12px: told apart without colour          |
| `outline` | pills that should wear the circled glyphs of a Callout                  | the check, the i and the octagon are close to one ring at 12px; the word tells   |
| `solid`   | few pills on a page, a state found from across the room                 | filled shapes with the sign cut out, at the contrast of the text; loud in a list |
| `custom`  | a look no preset reaches                                                | nothing: the element sets the knobs itself                                       |

| Knob               | What it is                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------- |
| `--au-marks-frame` | `1` frames the check and the cross, `0` leaves them alone; a filled mark always has its shape |
| `--au-marks-fill`  | `1` fills the shape and cuts the sign out, `0` draws lines                                    |

- It reaches the StatusPill and what is built on it. A Callout, a toast and a medallion keep
  their glyphs, and so does a pill with an `icon` of its own.

## `status`: whether a status pill has an edge

`data-aurora-status`

| Preset   | What it is for                                                 | What it promises                                                                                                  |
| -------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `plain`  | the default: a soft fill and nothing round it, quiet in a list | the word keeps 4.5:1 on its tint and every tone its mark; on a strongly coloured ground they alone tell the state |
| `edged`  | pills on a card or a row with a colour of its own              | a hairline in the tone round every status pill; what `prefers-contrast: more` takes                               |
| `custom` | a look no preset reaches                                       | nothing: the element sets the knob itself                                                                         |

| Knob               | What it is                                       |
| ------------------ | ------------------------------------------------ |
| `--au-status-edge` | the share of its tone's edge a status pill draws |

- The pill has the same size in both. The axis does not reach a Callout, whose container and tone decide about its edge, nor a filter pill, whose edge is its shape at rest.

## `gated`: how a filled button looks while it still waits

`data-aurora-gated`

| Preset    | What it is for                                                                          | What it promises                                                                                   |
| --------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `tint`    | the default: a pale ground and a label in the act's own colour                          | the label keeps 4.5:1 in Light and Dark; the solid button of a view is the one that can be pressed |
| `outline` | a step where the waiting button is a place still to be filled: a dashed edge, no ground | the label keeps 4.5:1 on the card, the muted ground and an overlay                                 |
| `custom`  | a look no preset reaches                                                                | nothing: the element sets the knobs itself                                                         |

| Knob                | What it is                                              |
| ------------------- | ------------------------------------------------------- |
| `--au-gated-ground` | the share of the pale ground a filled button waits on   |
| `--au-gated-edge`   | the share of the dashed edge a filled button waits with |

- It is the look of `<Button gated>` with a fill: primary, critical, success and a fill of
  the app's own. A bordered button waits on the neutral ground and its label turns quiet;
  critical and warn keep a hint of their tone in it. A ghost waits with the quiet label alone.
- A dashed edge is also the sign of a drop zone: in a form with an upload field keep `tint`.
- Neither look replaces the reason. A waiting button always has a `GateReason` beside it.

## `readonly`: what a field that cannot be changed keeps of the editable one

`data-aurora-readonly`

| Preset   | What it is for                                                                             | What it promises                                                                                            |
| -------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `boxed`  | the default: one locked field among editable ones, or a form shown before it can be edited | the editable field's box with a quieter edge and a lock; every field keeps its place and size when it opens |
| `plain`  | a detail page, where nothing is editable                                                   | the value as a line of text that starts where its label starts; no box, no lock, less height                |
| `custom` | a look no preset reaches, such as the box without a lock                                   | nothing: the element sets the knobs itself, and the app checks what it set                                  |

**Decide per page, not per field.** Is nothing on the page editable? Then `plain` goes on the
page's container. Is one field locked among others, or does the form open for editing? Then
leave the default: a plain line between boxes reads as a gap, and a form that changes its
look when it opens moves everything below.

| Knob                 | What it is                                                                              |
| -------------------- | --------------------------------------------------------------------------------------- |
| `--au-readonly-box`  | `1` keeps the box: edge, ground, insets and control height; `0` leaves the line of text |
| `--au-readonly-lock` | `1` draws the lock; `0` leaves it out                                                   |

- Every field kind follows it: the plain fields, the smart fields, dates, large amounts and a
  locked `Select`. A checkbox, a radio or a switch keeps its dashed mark in every preset.
- An invalid field shows its box, the red edge and the alert in every preset.
- The axis names no preset for `prefers-contrast: more`: `edges` already gives the box its
  full line there. Forced colours (Windows High Contrast) always show the box and the lock.
- How firm the quieter edge is belongs to `edges` (`--au-edges-readonly`).

```html
<main data-aurora-readonly="plain">…</main>
```

```css
.quiet-lock {
  /* <section class="quiet-lock" data-aurora-readonly="custom">: the box without a lock */
  --au-readonly-box: 1;
  --au-readonly-lock: 0;
}
```

## `chosen`: how a chosen filter pill is marked

`data-aurora-chosen`

| Preset   | What it is for                                                                           | What it promises                                                                     |
| -------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `tint`   | several filters on at once, or a view whose primary button should stay the one lit thing | brand ink on the chosen tint at 4.5:1, a ring at 3:1 against the card, the same size |
| `solid`  | the default: one row of filters, where the chosen one is found from across the room      | the brand's fill with its on-colour at 4.5:1, and the brand glow                     |
| `custom` | a look no preset reaches, such as a firmer ring on the tint                              | nothing: the element sets the knobs itself, and the app checks what it set           |

| Knob               | What it is                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `--au-chosen-fill` | `100%` paints the brand's fill and its glow, `0%` leaves the tint and the ring; use nothing in between |
| `--au-chosen-ring` | the ring of a chosen pill without the fill, and of a chosen "All" that narrows nothing                 |

- It reaches FilterChips in both modes, TogglePill, and a set filter trigger: tone `a` in both looks,
  tone `b` under `tint`, where every set filter looks alike. A segment, an option card, a navigation
  entry and a calendar day are not on it.
- Decide for the whole app: a pill that is lit on one list and quiet on the next reads as two
  different states.
- The colour of the fill is a brand slot, `--au-pill-fill-on`; the glow is `--au-glow-brand`.

```html
<html data-aurora-brand="my-app" data-aurora-chosen="tint"></html>
```

```css
.firm-filters {
  /* <section class="firm-filters" data-aurora-chosen="custom">: the tint with a firmer ring */
  --au-chosen-fill: 0%;
  --au-chosen-ring: 2px;
}
```

## `quiet`: what a well, a tile and a neutral chip are made of

`data-aurora-quiet`

| Preset    | What it is for                                                                          | What it promises                                                                                                                           |
| --------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `fixed`   | the default: the brand's one fixed fill, for white pages and cards                      | nothing about the distance to its ground: about 1.1:1 on a white card, less on a tinted page                                               |
| `outline` | dense, factual screens: hardly a fill, a firm line in the brand's quiet hue             | the line stands 1.4:1 off any ground; what lies under a pointer still gets a fill                                                          |
| `tint`    | a page or cards with a colour of their own, and livelier screens                        | a layer in the quiet hue with a fine edge: the same step off the page, a card, a sheet and a tinted ground                                 |
| `inset`   | an app with raised buttons: what is let in holds content, what is raised can be pressed | a shallow fill with shade under the upper edge; in Dark a firmer line carries it                                                           |
| `lift`    | an app where tiles are the way through it                                               | what can be pressed is white with a soft shadow, in Dark a step lighter; a well or a chip is a pale tint with a firm edge and never floats |
| `custom`  | a firmer line or a stronger fill than a preset has                                      | nothing: the element sets the knobs itself, and the app checks what it set                                                                 |

| Knob               | What it is                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| `--au-quiet-fixed` | the share of the brand's fixed fill; `100%` hides every other ground, so a custom scope sets `0%` |
| `--au-quiet-layer` | the share of the quiet hue in the layer a surface lays over its ground                            |
| `--au-quiet-line`  | the share of the quiet hue in the edge                                                            |
| `--au-quiet-paper` | `100%` gives a tile one can press a ground of its own: white, in Dark a step up                   |
| `--au-quiet-sink`  | how strongly the surface is let into its ground                                                   |
| `--au-quiet-rise`  | how strongly a tile one can press is raised off its ground                                        |
| `--au-quiet-plain` | `100%` tints the icon box, for a surface that has no fill                                         |

- **Two kinds.** A well, a note or a chip is passive; a tile one can press is `quiet-pressable`, or
  `bg-muted` and `bg-secondary` on a link or a button. `lift` raises the second kind only.
- **When not.** `lift` reads as something to press: a tile that is no link and no button does not
  wear `quiet-pressable`.
  `outline` sits close to a field and a secondary button: not beside many of either.
  `inset` beside flat buttons loses its counterpart.
- It reaches `bg-muted` and `bg-secondary` on an element at rest, a neutral StatusPill and
  Callout, a Disclosure in a card, Kbd, the file field, and the ground of the app shell.
- Behind a variant the same class is a fill alone: `hover:bg-muted` is the hover fill,
  `hover:bg-secondary` the track. It has no edge and no depth.
- A band or a track of your own that wants no edge adds `shadow-none`.
- New code says what it means: `quiet-surface` for a well, `quiet-icon` for the box round an
  icon in it, `quiet-pressable` for a tile that is a link or a button. The last one has hover,
  press, chosen (`data-selected`, `aria-current`) and disabled; add `focus-visible:focus-ring`.
- Quiet text in it, `text-ink-500` or `text-muted-foreground`, is a good half step stronger by itself.
  A colour of your own that reads `--au-ink-3` is not: read `--au-quiet-ink` there.
- The hue is a brand slot, `--au-quiet-source`. `createBrand` fills it. A brand written by hand
  sets it too, or its quiet surfaces keep the default brand's hue in every preset but `fixed`.
- Set it once, on the root. Two kinds of well in one app read as two kinds of thing.

```html
<html data-aurora-brand="my-app" data-aurora-quiet="tint"></html>
```

```css
.firm-wells {
  /* <section class="firm-wells" data-aurora-quiet="custom">: the tint with a firmer line */
  --au-quiet-fixed: 0%;
  --au-quiet-layer: 10%;
  --au-quiet-line: 24%;
}
```

## `plane`: what a tint lies on

`data-aurora-plane`

| Preset    | What it is for                                                             | What it promises                                                                                  |
| --------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `page`    | the default: the page and the cards on it                                  | every tint is mixed into the card's colour; its text passes the contrast contract                 |
| `overlay` | a dialog, a sheet, a menu, a popover: in Dark they are lighter than a card | in Dark a tint lies in it like a well, in its own hue; its text gains contrast; Light is the same |
| `custom`  | a look between the two                                                     | nothing: the element sets the knob itself                                                         |

| Knob              | What it is                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--au-plane-well` | how much black goes into `--au-tint-ground` in Dark: `0%` a card's tint, `30%` a well; half of it goes into the grounds of a balance and a chart |

- **This axis is no taste of the app.** Dialog, ConfirmDialog, Sheet, BottomSheet, Popover,
  DropdownMenu, Combobox, Toggletip, the search field's suggestions, the panel of GlobalSearch,
  the town list of PostcodeCity, the flyout of a navigation rail and the toasts set it
  themselves; a fullscreen dialog is the page and says so. Set it only on an overlay you draw
  yourself: whatever has the ground `--au-surface-overlay` under a step of elevation.
- An app that pins a tint role (`--au-warn-tint: …`) on its root or its brand pins it for the
  page. The overlays compute the role again: name them in the selector too, as in
  `[data-aurora-brand="my-app"], [data-aurora-plane]`, and give both modes in one value,
  `light-dark(<light>, <dark>)`. A rule of its own for Dark is not enough: the overlay matches the
  first rule itself and keeps the Light tint.
- A tint of the app's own is mixed into `--au-tint-plane`, and declared for `[data-aurora-plane]` too.
- A card inside an overlay is still inside it: its tints are the deeper ones too and stand off the card less. `data-aurora-plane="page"`
  on the card gives it the page's tints.
- The grounds of a balance and of a chart (`--au-figure-*-tint`, `--au-chart-*-tint`) follow the axis too. A brand that sets
  one of them itself sets it for the page, like any tint role: name the overlays in the selector.

```html
<div class="bg-popover shadow-elev-4" data-aurora-plane="overlay">…</div>
```

## `pinned`: how a bar ends while content runs under it

`data-aurora-pinned`

| Preset   | What it is for                                                 | What it promises                                                                               |
| -------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `fade`   | the default: calm pages, where bar and page have one colour    | content dissolves over the last 24 px, only while something is beneath; no line and no shadow  |
| `line`   | dense pages, and bars that should read as a place of their own | one hairline on the bar's edge, only while something is beneath; the content is whole up to it |
| `custom` | a shorter fade, a firmer line                                  | nothing: the element sets the knobs itself                                                     |

| Knob               | What it is                                                                  |
| ------------------ | --------------------------------------------------------------------------- |
| `--au-pinned-fade` | a length: how far content dissolves before it reaches the bar               |
| `--au-pinned-line` | the share of the ink in the line; seen only where `--au-pinned-fade` is 0px |

- Set it once, on the root. Two edges in one app read as two kinds of bar.
- The bar stays opaque in every preset: nothing is readable under it, whatever its edge.
- A phone's bottom bar shows a hairline in every preset, beside the fade too: it stands over the
  page's own cards. It has none while an action bar rests on it.
- It reaches every bar of the library and every bar of your own that wears `pinned-fade-above`
  or `pinned-fade-below`.
- Two fades are no bar's and stay: where a sheet (`frame="sheet"`) ends at its round lower
  corners, and over a page's line on its way into the top bar's place.
- A line of your own on such a bar (`border-b`) is there at rest too. Remove it and take `line`.

## `fields`: which way a field leaves its surface in Dark

`data-aurora-fields`

| Preset     | What it is for                                                    | What it promises                                                                                     |
| ---------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `raised`   | the default: page, card, field and button each get lighter        | one step above the page, a card and a dialog alike; value and placeholder keep 4.5:1 on all of them  |
| `recessed` | a field as a well in its surface, with the buttons raised over it | one step below a card or a dialog; on the bare page the step is small and the edge carries the field |
| `custom`   | a deeper or a fainter step                                        | nothing: the element sets the knobs itself, and the app checks the contrast of its text              |

| Knob                | What it is                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------- |
| `--au-fields-white` | the layer over the surface: white at `100%`, black at `0%`                               |
| `--au-fields-layer` | how much of that layer lies there                                                        |
| `--au-fields-clip`  | where the ground ends: `border-box`, or `padding-box` so that a black layer dims no edge |

- In Light every field is white and its edge carries it. `recessed` lets the edge lie on the surface
  around the field there too, hardly to be seen.
- One value for a whole app, on `<html>`: two in one form read as two kinds of field.
- A disabled field has no ground of its own in Dark, in every preset.
- `recessed` on a bare page is told by its edge alone. Where forms stand there, set
  `data-aurora-edges="strong"` with it, or put the form on a card.

```html
<html data-aurora-fields="recessed"></html>
```

## A setting nobody has chosen yet

It is in the app so that work can go on, and the person's answer is still to come. After a few
weeks nobody can tell it from a decision, so it says so itself, in a comment beside it, and is
not written down as a decision anywhere:

```html
<!-- aurora-open: quieter field outlines everywhere?; other value: regular -->
<html data-aurora-brand="aurora" data-aurora-edges="quiet"></html>
```

- One line, beginning `aurora-open: <question>; other value: <value>` in any file, so that
  `grep -rn "aurora-open:" src` lists what is open. No names of people: visitors can read the
  comments in `src/app.html`.
- Your hand-back asks the question. Once it is answered, set the chosen value and replace the
  comment with the reason.

## A part in another mode

A light sheet of paper on a dark page is a scope of its own: the element carries its brand
attribute again and its own `data-aurora-mode`. `color-scheme` alone switches nothing in a
production build.
