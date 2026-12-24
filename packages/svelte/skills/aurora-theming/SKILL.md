---
name: aurora-theming
description: >-
  Sets how an app built on the Aurora design system (@aurora/svelte, @aurora/tokens) looks, for the whole app or for one part of it: Light, Dark or system mode, density, the look axes (named presets plus custom values, such as how firmly fields draw their outline, how far buttons are raised or how lively the status colours are) and a brand of the app's own or a tenant's, with its contrast check. Use when asked to change the app's colours, brand, dark mode, spacing or density, to make screens calmer, firmer, quieter, flatter, more tactile or higher in contrast, to give one section a different look from the rest, or when a look is being forced with classes, hex values or copied component CSS.
---

# Theming an app with Aurora

How an app looks is set in four places, and each is an attribute on an element: everything
below that element follows it, and the nearest one wins. For the whole app it sits on the
root; for one part, on that part. A look is done when it is reached through these four and
holds in Light and Dark; a component is never restyled to get there.

| Setting   | Attribute             | What it decides                                                         |
| --------- | --------------------- | ----------------------------------------------------------------------- |
| Mode      | `data-aurora-mode`    | Light, Dark or the system's                                             |
| Density   | `data-aurora-density` | how much room controls and rows take                                    |
| Look axis | `data-aurora-<axis>`  | one choice about the look with named presets and `custom`, in any brand |
| Brand     | `data-aurora-brand`   | whose colours, radius and font: the values a brand fills into its slots |

## 1. Read what the installed version offers

Presets are added by releases, so take their names from the package, never from memory:

```sh
grep -o -h -E 'data-aurora-[a-z-]+="[a-z0-9-]+"' node_modules/@aurora/tokens/dist/aurora.css | sort -u
```

prints every mode, density and look-axis preset of this version. Every look axis also takes
`custom`. What each preset is for, what it promises and the knobs behind it are in
[look-axes.md](references/look-axes.md); an axis the command prints and that file does not
describe is newer than this skill: read its knobs from the stylesheet as that file shows.

## 2. Take the lowest rung that reaches the look

Work down this ladder and stop at the first rung that does it. Each rung further down costs
the app more to keep, and takes more away from the people who pick their own settings.

A setting is for an app that wants another look than the default. A default is the value
that works untouched, on a phone, a desktop and a very wide window. An app that has to set
something only to look right has found a default that does not: set it, mark it as a
workaround, and report it (the skill `aurora-reporting-gaps`), so the default can move.

1. **A preset on the root**, for the whole app: a mode, a density, a preset of a look axis.
   "Calmer", "firmer", "quieter", "flatter", "livelier status colours", "more contrast" name a look axis; "tighter" or
   "more on the screen" names density; "our colours" names a brand (rung 4).
2. **The same preset on one part**, where that part differs for a reason a person could
   say: a dense table inside a roomy page, firm outlines on the one form that is filled in
   on a bad screen outdoors. Write that reason beside it, in a comment of one line.
3. **`custom` on a look axis**: the element sets the axis's knobs itself, as plain numbers
   (in `tones`, literal colours too). For a value between two presets, or beyond them. A knob it leaves out keeps the value
   around it.
4. **A brand**: the app's own, or one per tenant, filling the brand's slots. Colours,
   the base radius and the font live here and nowhere else.
   [brand.md](references/brand.md) has the three ways to make one and the contrast check.
5. **None of them reaches it.** Then the look is the library's to offer: a new preset, a
   new axis, a knob. Load the skill `aurora-reporting-gaps`. Until it ships, the screen
   keeps the nearest preset.

What stays the library's on every rung: a component's own classes and CSS, the status tones
(critical, warning, info and success mean the same in every brand; the `tones` axis picks the
set they come from), and the roles components
read (`--au-surface`, `--au-field-edge`, …). A role is a formula over knobs and brand slots;
set the knob or the slot and the role follows, in every brand and both modes. A role set by
hand is pinned: it stops following the presets, and a person who asks their system for more
contrast no longer gets it there.

## 3. Set it

- **Whole app: a look axis and the brand** go on `<html>` in `src/app.html`, where the
  brand attribute sits (`data-aurora-brand`, or `data-theme` in an app set up before that
  name; both count). Dialogs, sheets and menus render into `<body>`, outside every
  component, so an axis set further in (on `AuroraRoot`, on a layout's wrapper) never
  reaches them:

  ```html
  <html data-aurora-brand="aurora" data-aurora-edges="quiet">
    …
  </html>
  ```

- **Whole app: density and mode** in an app with `AuroraRoot` are its `density` and `mode`
  props. The root stamps both on its own element whether or not they are passed
  (`comfortable` and `system` by default), so `data-aurora-density` on `<html>` alone loses
  inside it; dialogs and sheets take the root's density from its context. An app without
  `AuroraRoot` writes the attributes on `<html>`.
- **One part.** The attribute on that part's own element. `Table`, `Fieldset` and the
  content of a dialog or sheet take `density` as a prop. An overlay opened from the part
  renders outside it: give its content the attribute too.

  ```svelte
  <!-- filled in outdoors on a phone: the outlines have to carry -->
  <form data-aurora-edges="strong">…</form>
  ```

- **Custom.** `data-aurora-<axis>="custom"` on the element, and the knobs in its own CSS.
  A plain value, never a `var()`:

  ```css
  .booking-form {
    /* <form class="booking-form" data-aurora-edges="custom"> */
    --au-edges-rest: 35%;
    --au-edges-hover: 45%;
    --au-edges-action: 35%; /* the buttons beside the fields: the same line */
  }
  ```

- **A part in another mode** (a light sheet of paper on a dark page) is a scope of its own:
  it carries its brand attribute again and its own `data-aurora-mode`. `color-scheme` alone
  switches nothing in a production build.
- **The person's own choice wins.** A mode the person picked is stored by the app and
  stamped on the server, so the page never flashes; `resolveMode` and `shouldRenderDark`
  from `@aurora/tokens` do that. Under `prefers-contrast: more` a look axis that has a preset
  for it takes that preset by itself, over a custom one too: leave that alone.

An app-wide setting is a decision about the app. Record it where the app keeps its design
decisions, with the reason, so the next person does not read it as an accident; in an app
without such a place, a one-line comment beside the attribute is the record.

## 4. Check

Each line has to hold before the change is done; hand back any you could not look at as
"not verified".

- **Both modes.** The changed screens in Light and Dark, at 390, 1440 and 3440 px.
- **More contrast.** With the system's "increase contrast" on (or emulated in the browser's
  rendering tools), outlines and text are at their firmest and nothing is lost.
- **What the preset promises.** A quieter preset trades contrast for calm on purpose;
  [look-axes.md](references/look-axes.md) says what each one still guarantees. An app with
  a stated accessibility requirement is held against that line, not against the look.
- **A brand passes the contract**: `createBrand` reports no `error` diagnostic, and a
  brand from data fails no pair beyond the default palette's known gaps; the test is in
  [brand.md](references/brand.md).
- **A second brand.** Look at the changed screens once under the grey brand the tokens
  package ships: import `@aurora/tokens/brands/neutral.css` after the app's Aurora import,
  set `data-aurora-brand="neutral"` on the root, look, and take both out again. A screen
  that loses its hierarchy or still shows a colour of the first brand leans on a value
  instead of a token: fix the screen, not the brand.
- **Nothing forced.** In the files you touched, no hex or `rgb()` colour, no `!important`,
  no class that overrides a component's colour, border, radius or height, and no role
  (`--au-…` that is neither a knob nor a brand slot) set by hand.

## If this skill misled you

One line in `.aurora/skill-notes.md`: the skill, the Aurora version, what it said or left
out, what was right. `aurora-upgrading` offers these notes to the person at the next bump.

## Sources

- The token list of the installed version: `node_modules/@aurora/tokens/dist/aurora.css`,
  `custom-properties.json` (every custom property and the sheet that declares it) and
  `deprecated.json` (old names and what replaces each) beside it.
- The API charter, `node_modules/@aurora/svelte/CHARTER.md`: R-THEME-1 (a component's own
  knobs), C-DENSITY-1 (control heights follow the density).
- Non-text contrast: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast
