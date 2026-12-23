# Separator labels are shown as written, and BrandMark follows the colour scope

- A Separator's label is no longer upper case. `inset="both"` is 1rem a side instead of 2.75rem. A `vertical` Separator with `inset` or children is a type error, and `SeparatorProps` is a union.
- BrandMark picks the Light or the Dark logo by the nearest colour scope (`data-aurora-brand` or `data-theme` with its mode, or `.dark`). An `AuroraRoot mode="dark"` whose brand has no `id` repaints no surface and no longer switches the logo. Under 8rem `auto` shows the mark or the monogram without the name.
- A Kbd with `variant="inverse"` takes its ink from the text colour around it.
- Find: `grep -rn "<Separator\|SeparatorProps" src`, `grep -rn "<BrandMark" src`, `grep -rn 'variant="inverse"' src`.
- Do: write a separator's label as it should read. Set `--au-separator-inset` to keep the old distance. A type that extends `SeparatorProps` becomes an intersection; a wrapper that passes its own `orientation` beside the rest needs one branch per orientation. Give a brand that switches its mode an `id`.
- Check: the logo in the navigation, on a Dark page and in a narrow slot.
