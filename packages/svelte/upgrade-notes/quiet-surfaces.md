# Quiet surfaces have a look of their own; `data-aurora-quiet` sets it

- New look axis `data-aurora-quiet`, for wells, tiles, neutral chips and notices, and the ground under a
  pointer. `grey` (the default) is the fixed fill you have; `outline`, `tint`, `inset` and `lift` are new;
  `custom` sets the `--au-quiet-…` knobs itself. With nothing set, nothing looks different.
- Switch it on for the whole app: `<html data-aurora-quiet="tint">`. Take `tint` where the page has a
  colour of its own. `lift` raises what can be pressed and nothing else, and `outline` sits close to a
  field and a secondary button.
- Your own `bg-muted` and `bg-secondary` tiles follow the axis with no change; on an `<a>` or a
  `<button>` they are a tile one can press. Find:
  `grep -rnE "(^|[^:[:alnum:]_-])bg-(muted|secondary)([^[:alnum:]_/-]|$)" src`.
- Decide, under a preset other than `grey`: a band across the page, a track or a progress bar with one of
  these classes gets the edge too. Add `shadow-none` where it wants none.
- Behind a variant (`hover:bg-muted`, `data-active:bg-secondary`) the class is a fill alone, in every
  preset. On an element that wears a bare one as well, `hover:bg-secondary` on a `bg-muted` tile, a pointer
  changes nothing. Such a tile is one to press: replace both classes with `quiet-pressable`, which has hover, press, chosen
  (`data-selected`, `aria-current`) and disabled. Find:
  `grep -rnE ":bg-(muted|secondary)([^[:alnum:]_/-]|$)" src`.
- A link tile of your own takes `quiet-pressable` with `focus-ring`; a white box round an icon in a tile
  takes `quiet-icon` in place of `bg-card`, because a surface that is nearly white, and a white tile under `lift`, need it tinted. Find:
  `grep -rnE "bg-(card|white|background)([^[:alnum:]_/-]|$)" src`, and look at the boxes round an icon.
- A brand written by hand sets the new slot `--au-quiet-source`, one hue for Light and one for Dark
  (`light-dark(#4f6bb0, #a9b8e0)`). Left out, its quiet surfaces take the default brand's hue in every preset
  but `grey`. Find: `grep -rnE "data-(aurora-brand|theme)=" src --include="*.css"`. A brand from `createBrand` has it once
  its stylesheet is written again.
- A brand written by hand whose `--au-surface-hover` differs from its `--au-surface-sunken`: `bg-muted` at
  rest now reads the sunken one. Find: `grep -rnE -e "--au-surface-(hover|sunken):" src`.
- `text-ink-500` and `text-muted-foreground` inside a quiet surface are a good half step stronger under every
  preset but `grey`. Text of your own that reads `--au-ink-3` stays as it is: read `--au-quiet-ink` there. Find:
  `grep -rnE -e "--(au-ink-3|ink-500|muted-foreground)\b" src`.
- Tests: these classes and a neutral pill carry a box shadow now, transparent under `grey`. A test that
  expects `box-shadow: none` on one of them fails. Find: `grep -rniE -A6 "getComputedStyle|toHaveCSS" src tests | grep -iE "box-?shadow"`.
- Check: a card with a well, a page with a colour, a neutral notice and a hovered row, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "tokens",
        "styles",
        "callout",
        "status-pill",
        "disclosure",
        "kbd",
        "file-field",
        "app-shell",
        "side-nav",
        "bottom-nav",
        "page-shell",
        "toggletip"
      ],
      "look": "same",
      "why": "Quiet grounds go through roles of a new look axis, and its default paints the fill they had, with a transparent edge and shadow."
    }
  ]
}
```
