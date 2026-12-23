# Sticky form footers put two buttons side by side, and the sign caption loses its dot

- What changed: a `<FormFooter sticky>` with a `secondary` and no `layout` now lays the two
  buttons side by side (`inline`) instead of stacked. In `inline`, on a narrow footer, the submit
  now grows into the rest of the line, also where `layout="inline"` was already set. `SignCaption`
  is now a plain sentence: no coloured dot, no bold word. An empty `ErrorSummary` no longer takes a
  row gap in a `gap` form, so the first field moves up there, and your `class` on it applies only
  while the summary shows. On a phone the submit of a sticky `FormFooter` without a `secondary` and with
  nothing missing stands 6 px lower, where it stands with a `secondary`; a footer in the flow is
  6 px shorter.
- Find: `grep -rn "<FormFooter\|<SignCaption\|<ErrorSummary" src`.
- Decide: to keep stacked buttons on a sticky footer, set `layout="stack"`. To keep the dot and the
  bold word, set `<SignCaption indicator="dot" …>`. Remove any spacing you added to make up for the
  empty summary's gap.
- Check: a sticky footer with your longest button labels on a phone 320 px wide, and the space
  above the first field of a form with an `ErrorSummary`.
