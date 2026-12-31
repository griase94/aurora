# Quiet surfaces have a look of their own; `data-aurora-quiet` sets it

- New look axis `data-aurora-quiet`, for wells, tiles, neutral chips and notices, and the ground under a
  pointer. `fixed` (the default) is the fixed fill you have; `outline`, `tint`, `inset` and `lift` are new;
  `custom` sets the `--au-quiet-…` knobs itself. With nothing set, nothing looks different.
- Switch it on for the whole app: `<html data-aurora-quiet="tint">`. Take `tint` where the page has a
  colour of its own. `lift` raises what can be pressed and nothing else, and `outline` sits close to a
  field and a secondary button.
- Your own `bg-muted`, `bg-secondary` and `bg-neutral-tint` surfaces follow the axis with no change; on an
  `<a>` or a `<button>` the first two are a tile one can press. One with a `border` keeps that edge alone. Find:
  `grep -rnE "(^|[^:[:alnum:]_-])bg-(muted|secondary|neutral-tint)([^[:alnum:]_/-]|$)" src`.
- `bg-muted/50` and `@apply bg-muted` take a fill without edge or depth, and under `tint` a share of a layer
  hardly shows: write the class without a share, or `@apply quiet-surface`. Find:
  `grep -rnE "bg-(muted|secondary)/|@apply[^;]*bg-(muted|secondary)" src`.
- Decide, under a preset other than `fixed`: a band across the page, a track or a progress bar with one of
  these classes gets the edge too. Add `shadow-none` where it wants none.
- Behind a variant (`hover:bg-muted`, `data-active:bg-secondary`) the class is a fill alone, in every
  preset. On an element that wears a bare one as well, `hover:bg-secondary` on a `bg-muted` tile, a pointer
  changes nothing. Such a tile is one to press: replace both classes with `quiet-pressable`, which has hover, press, chosen
  (`data-selected`, `aria-current`) and disabled. Find:
  `grep -rnE ":bg-(muted|secondary)([^[:alnum:]_/-]|$)" src`.
- A link tile of your own takes `quiet-pressable` with `focus-visible:focus-ring`; a white box round an icon in a tile
  takes `quiet-icon` in place of `bg-card`, because a surface that is nearly white, and a white tile under `lift`, need it tinted. Find:
  `grep -rnE "bg-(card|white|background)([^[:alnum:]_/-]|$)" src`, and look at the boxes round an icon.
- A brand written by hand sets the new slot `--au-quiet-source`, one hue for Light and one for Dark
  (`light-dark(#4f6bb0, #a9b8e0)`). Left out, its quiet surfaces take the default brand's hue in every preset
  but `fixed`. Find: `grep -rnE "data-(aurora-brand|theme)=" src --include="*.css"`. A brand from `createBrand` has it once
  its stylesheet is written again.
- Three cases look different with nothing set. A brand written by hand whose `--au-surface-hover` differs from
  its `--au-surface-sunken`: `bg-muted` at rest now reads the sunken one. In the same brand a
  `bg-secondary hover:bg-muted` keeps its fill under a pointer: take `quiet-pressable`, as above. And a part of a page that sets one of them, or
  `--au-ink-3`, for itself: its quiet surfaces keep the colours from outside. Put `data-aurora-quiet="fixed"` on that
  element, and it has its own again. Find: `grep -rnE -e "--au-(surface-(hover|sunken)|ink-3)([\"']?\]?[[:space:]]*[:=]|[\"'][[:space:]]*,)" src`.
- A `box-shadow` an app sets in `@layer base` on an element with one of these classes gives way. Set it with a utility.
- `text-ink-500` and `text-muted-foreground` inside a quiet surface are a good half step stronger under every
  preset but `fixed`: in an element with one of these classes, a neutral Callout, a card Disclosure inside a card or an overlay, and a neutral row of a Table. Text of your own that reads `--au-ink-3` stays as it is: read `--au-quiet-ink` there. Find:
  `grep -rnE -e "--(au-ink-3|ink-500|muted-foreground)\b" src`.
- Tests: an element with one of these classes, a neutral Callout and a card Disclosure inside a card or an overlay carry a box shadow
  now, transparent under `fixed`. A browser gives the colours of all quiet grounds, a neutral pill's too, as `color(srgb …)`, the same colour in another spelling. A test that expects `box-shadow: none` or
  `rgb(…)` on one of them, or on quiet text in it, fails. Find:
  `grep -rniE -A6 "getComputedStyle|toHaveCSS" src tests | grep -iE "box-?shadow|color"`.
- `aurora-context` tells an app whose map of its design document has `--au-neutral-*`, `--au-open-*`, `--au-*-tint`, `--segment-*` or the old names
  `--muted`, `--secondary` and `--accent` once that they have other values. Under `fixed` the colours are the same, only their spelling changed. Do: read
  the section again, then `pnpm exec aurora-context read "<section>"`.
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
        "table",
        "toggletip"
      ],
      "look": "same",
      "why": "Quiet grounds go through roles of a new look axis, and its default paints the fill they had, with a transparent edge and shadow."
    }
  ]
}
```
