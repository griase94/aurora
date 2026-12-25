# Focus stays in the list when its button goes away

- "Try again", "Discard changes", "Reset", the selection's exit and other buttons that leave the
  page with their own success used to drop keyboard focus at the top of the page. Focus now goes to
  the control at the same place, the active view tab, or the control the person came from. So do
  the links and buttons an app passes to `EmptyState`. A change of page is left to the router.
- Also new: choosing a facet in the filter menu or the filter sheet moves focus to its "back"
  button, and "save as a new view" in the narrow menu moves it to the name field. After a page
  change `ListContinuation` focuses the first control in the rows of a native table too, often the
  first row's checkbox.
- `SelectionBar`: with nothing selected the commit stays in the tab order and wears the waiting look of a `gated`
  button instead of `disabled`, so its reason in `gate` can be heard. "Select all" is off while submitting.
  A test that asks whether the commit is disabled (`.disabled`, `toBeDisabled`, `toBeEnabled`, `:disabled`)
  asks `aria-disabled` now.
- Find: `grep -rnE "onRetry|onReset|onDiscard|onexit|onExit|<EmptyState" src --include="*.svelte"`
  and `grep -rn "document.activeElement" src`; for the commit in tests
  `grep -rniE "enabled|disabled" src tests e2e`.
- Do: remove code that moved focus by hand after these. Focus the app has set is left alone, so
  keeping it does no harm. Code that checks `document.activeElement === document.body` after such
  an action sees another element now: drop the check, or ask for the element you mean.
- Check: press the button with the keyboard, then Tab: the next stop is near where you were.

```json aurora-entry
{
  "changes": [
    {
      "components": ["_shared", "list-query"],
      "look": "same",
      "why": "Only where keyboard focus goes when a button leaves changed: the texts are selectors and the shared helper that finds the next control."
    },
    {
      "components": ["selection-bar"],
      "look": "changed",
      "was": "With nothing selected the commit was a disabled button, which the keyboard skips.",
      "now": "It wears the look of a button that waits, stays in the tab order and reads its reason.",
      "keep": {
        "none": "accessibility",
        "why": "The reason beside a disabled button is never read to a person who uses the keyboard."
      },
      "story": "components-actions-selectionbar--gated-at-zero",
      "design": ["lists", "buttons"]
    }
  ]
}
```
