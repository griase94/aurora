---
name: aurora-theming
description: >-
  Sets how an app built on the Aurora design system (@aurora/svelte, @aurora/tokens) looks, for the whole app or for one part of it: Light, Dark or system mode, density, the look axes (named presets plus custom values, such as how firmly fields draw their outline, how far buttons are raised, what quiet tiles are made of or how lively the status colours are) and a brand of the app's own or a tenant's, with its contrast check. Use when asked to change the app's colours, brand, dark mode, spacing or density, to make screens calmer, firmer, quieter, flatter, more tactile or higher in contrast, to give one section a different look from the rest, or when a look is being forced with classes, hex values or copied component CSS.
---

# Theming an app with Aurora

How an app looks is set in four places, each an attribute on an element (the root, or one
part): everything below it follows, and the nearest one wins. A look is done when these four reach it, it
holds in Light and Dark, and your hand-back ends with the filled list of step 4; a component is never restyled to get there.

| Setting   | Attribute             | What it decides                                                         |
| --------- | --------------------- | ----------------------------------------------------------------------- |
| Mode      | `data-aurora-mode`    | Light, Dark or the system's                                             |
| Density   | `data-aurora-density` | how much room controls and rows take                                    |
| Look axis | `data-aurora-<axis>`  | one choice about the look with named presets and `custom`, in any brand |
| Brand     | `data-aurora-brand`   | whose colours, radius and font: the values a brand fills into its slots |

## 1. Read what the installed version offers

Run this before you choose, also when a reference named a preset: an unknown one changes nothing, silently.

```sh
grep -o -h -E 'data-aurora-[a-z-]+="[a-z0-9-]+"' node_modules/@aurora/tokens/dist/aurora.css | sort -u
```

prints the presets, densities and modes (a brand's name stands in its own stylesheet); every look axis
also takes `custom`. [look-axes.md](references/look-axes.md) has what each preset is for, what it promises,
its knobs, and where the stylesheet lies when that path does not exist; an axis missing there is read from the stylesheet.

## 2. Take the lowest rung that reaches the look

First, what the person's words name:

| They say                                                                  | It names                                                                                                                                      |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| "calmer", "firmer", "flatter", "livelier status colours", "more contrast" | a preset of a look axis                                                                                                                       |
| "tighter", "more on the screen"                                           | the density `compact`                                                                                                                         |
| "some of us work with fingers"                                            | nothing to set: a finger gets 44 px controls and rows in every density, a mouse keeps its room; `touch` is for an app that no mouse ever uses |
| "dark in the evening, by itself"                                          | the mode `system`: the device keeps the hours, the app has no clock                                                                           |
| "our colours", "our green"                                                | a brand (rung 4)                                                                                                                              |

Then work down this ladder and stop at the first rung that does it. Each rung further down
costs the app more to keep, and takes more away from people who pick their own settings.

A setting is for an app that wants another look than the default. A default is the value
that works untouched, on a phone, a tablet, a desktop and a very wide window. An app that has to set
something only to look right has found a default that does not: set it, mark it as a
workaround, and report it (the skill `aurora-reporting-gaps`), so the default can move.

1. **A preset on the root**, for the whole app: a mode, a density, a preset of a look axis.
2. **The same preset on one part**, where that part differs for a reason a person could
   say: a dense table inside a roomy page, firm outlines on the one form that is filled in
   on a bad screen outdoors. Write that reason beside it, in a comment of one line. (A
   part in another mode: the end of [look-axes.md](references/look-axes.md).)
3. **`custom` on a look axis**: the element sets the axis's knobs itself, as plain numbers
   (in `tones`, literal colours too). For a value between two presets, or beyond them. A knob
   it leaves out keeps the value around it.
4. **A brand**: the app's own, or one per tenant, filling the brand's slots. Colours,
   the base radius and the font live here and nowhere else.
   [brand.md](references/brand.md) has the three ways to make one and the contrast check.
5. **None of them reaches it.** Then the look is the library's to offer: a new preset, a
   new axis, a knob. Load the skill `aurora-reporting-gaps`. Until it ships, the screen
   keeps the nearest preset.

What stays the library's on every rung: a component's own classes and CSS, the status tones
(critical, warning, info and success mean the same in every brand; the `tones` axis picks the
set they come from), and the roles components read (`--au-surface`, `--au-field-edge`, …). A
role is a formula over knobs and brand slots; set the knob or the slot and the role follows, in
every brand and both modes. A role set by hand is pinned: it stops following the presets, and a
person who asks their system for more contrast no longer gets it there.

## 3. Set it

- **Whole app: the brand, the mode and a look axis** go on `<html>` in `src/app.html`, on
  one element: the mode switches the colours only where the brand attribute stands beside
  it (`data-aurora-brand`; `data-theme` in an older app counts too). Dialogs, sheets and
  menus render into `<body>`, so what is set further in never reaches them:

  ```html
  <html data-aurora-brand="aurora" data-aurora-mode="system"></html>
  ```

  Any mode but `system`, one a person chose included, goes into the `mode` of
  `AuroraRoot` or `provideAurora` too, for the toasts. Alone it does not switch the page.

- **Whole app: the density** is the `density` prop of `AuroraRoot`, which writes it on its
  element and hands it to dialogs and sheets: on `<html>` alone it reaches the page and not
  them. Without `AuroraRoot` it goes on `<html>` and into `provideAurora`.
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

- **The person's own choice wins.** A mode the person picked is stored by the app and
  stamped on the server, so the page never flashes; `resolveMode` and `shouldRenderDark`
  from `@aurora/tokens` do that. Under `prefers-contrast: more` a look axis that has a preset
  for it takes that preset by itself, over a custom one too: leave that alone.

Record an app-wide setting with its reason where the app keeps its design decisions, else in a
one-line comment beside it. The person has not chosen yet? Then it is no decision: mark it as
[look-axes.md](references/look-axes.md) says at its end, and ask in your hand-back.

## 4. Check, and hand back the list

The last step: end your hand-back with this list, copied as it stands, and fill every line: what you saw, or "not verified"; a line left out reads as checked. No browser in reach: only the last two lines can hold more than "not verified".

```text
Light, changed screens:                  Dark, changed screens:
390, 744, 1024, 1440, 3440 px:
More contrast on (outlines and text at their firmest, nothing lost):
A second brand (grey):
Given up by the preset, by look-axes.md:
Nothing forced:                          The brand's contract, when you made one:
```

- **More contrast** is the system's setting, or emulated in the browser. **Dark is new in the app?** `pnpm exec aurora-skills check-screen src` names, under `fixed-colour`,
  places that will stay light: hand the list over, and look for the rest on the screens.
- **Given up.** A quieter preset trades contrast for calm on purpose: say what [look-axes.md](references/look-axes.md)
  says it no longer guarantees, and hold an app with a stated accessibility requirement against it.
- **The brand's contract**: `createBrand` reports no `error` diagnostic,
  and a brand from data fails no pair beyond the default palette's known gaps; the test is in [brand.md](references/brand.md).
- **A second brand.** Look once under the grey one (import `@aurora/tokens/brands/neutral.css` after Aurora, `data-aurora-brand="neutral"`
  on the root) and take both out again. A colour of the first brand that stays is a value, no token: fix the screen, not the brand.
- **Nothing forced.** In the files you touched, no hex or `rgb()` colour, no `!important`, no class that overrides a
  component's colour, border, radius or height, no role (`--au-…` that is neither a knob nor a brand slot) set by hand.

## If this skill misled you

One line in `.aurora/skill-notes.md`: the skill, the Aurora version, what it said or left out, what was right. `aurora-upgrading` offers these notes to the person at the next bump.

## Sources

- The tokens by purpose: `node_modules/@aurora/tokens/AGENTS.md`; every custom property and
  every old name: `custom-properties.json` and `deprecated.json` in its `dist/`.
- How Aurora looks and what a brand decides: `node_modules/@aurora/svelte/DESIGN.md`. `CHARTER.md`
  beside it: R-THEME-1 (a component's own knobs), C-DENSITY-1 (heights follow the density).
- Non-text contrast: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast
