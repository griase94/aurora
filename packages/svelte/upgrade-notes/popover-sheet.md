# A Popover opens as a sheet under a finger (codemod `popover-overlay-foundation`)

- Under a finger on a small screen `Popover.Content` opens as a bottom sheet;
  `presentation="anchored"` keeps the old surface. Anchored, Tab past the last control closes
  it instead of cycling inside, and so does focus moving to another control.
- Find: `grep -rn "Popover.Content" src`.
- Decide per site: a picker that must hang on its field stays anchored; a hand-made phone
  switch between a Popover and a Sheet becomes one Popover.
- Every Content has `role="dialog"`: give each a `Popover.Title` or an `aria-label`; without
  one it warns in development.
- bits-ui's `defaultPortalTo` is not read any more: set `portal` on the Aurora context.
