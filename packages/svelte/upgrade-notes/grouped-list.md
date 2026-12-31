# GroupedList: one long list in groups, and the stuck state after a jump

- New: `GroupedList` with `ListGroup` (`@aurora/svelte/grouped-list`) draws one list in groups by
  month, letter or place, whose head stays in sight while its rows scroll. Nothing changes by itself.
- Two heads: `head="tint"` (the default) keeps all groups in one surface, each under a tinted band;
  `head="card"` makes each group a card. Take one for all lists of an app.
- Find lists that an app groups by hand: `grep -rniE "sticky[^\"'>]*top-|top-[^\"'>]*sticky|position: *sticky|use:stuck|stuck\(|data-month-group|MonthGroup" src`.
- Decide: where such a head stands over rows of an `EntityList`, `GroupedList` can take the place of
  both. It stands around the rows instead of `EntityList`, and each row is an `EntityRow` with
  `role="listitem"`. A group of your own that works can stay.
- Corrected: the `stuck` action now also marks an element stuck after a jump from below the view to
  past its edge (Back, a link into the page). Before, `data-stuck` stayed off until the element's own
  place in the page had been scrolled through the view again. A workaround for that can go.
- Also in `stuck`: without an `offset` it reads its line again when a `style` or `class` around the
  element changes, so a head under a `ListHead` knows the height that was measured after it started.
- What an app can drop once its list is a `GroupedList`: the card it drew around the groups, a part that
  laid round corners over the pinned head (the list paints the page's ground there), its own `scrollend`
  or `IntersectionObserver` code that told a head it is pinned, and its group head. A pinned head outside a
  list keeps a plain `use:stuck` in place of such code.
- On a page whose ground is a gradient or a colour of its own, name it with `--au-grouped-list-ground` on
  an element around the list: the strip and the corners at a pinned head then show the same part of it.
  Leave `--au-page-ground` on `html` a flat colour.
- A test that expects the action's observer with a certain `rootMargin` sees another value now:
  `grep -rn "rootMargin" src tests`.
- Check: a pinned head of your own after opening a link into the middle of the page.

```json aurora-entry
{
  "changes": [
    {
      "components": ["grouped-list"],
      "look": "same",
      "why": "A new part."
    },
    {
      "components": ["actions"],
      "look": "same",
      "why": "At rest and pinned an element looks as before. After a jump past its edge, or when a bar above changed its height, it now has the pinned look it should have had: that was a fault."
    },
    {
      "components": ["app-shell"],
      "look": "same",
      "why": "The main area names its ground in --au-page-ground, which inside it only the new part reads."
    },
    {
      "components": ["entity-row"],
      "look": "same",
      "why": "The context that tells a row its list's variant moved to a module of its own."
    },
    {
      "components": ["styles"],
      "look": "same",
      "why": "The first skeleton row of a loading list draws no line above it, now in the new part's box too."
    }
  ]
}
```
