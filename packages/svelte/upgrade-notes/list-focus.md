# Focus stays in the list when its button goes away

- "Try again", "Discard changes", "Reset", the selection's exit and other buttons that leave the
  page with their own success used to drop keyboard focus at the top of the page. Focus now goes to
  the control at the same place, the active view tab, or the control the person came from. So do
  the links and buttons an app passes to `EmptyState`. A change of page is left to the router.
- Also new: choosing a facet in the filter menu or the filter sheet moves focus to its "back"
  button, and "save as a new view" in the narrow menu moves it to the name field. After a page
  change `ListContinuation` focuses the first control in the rows of a native table too, often the
  first row's checkbox.
- Find: `grep -rnE "onRetry|onReset|onDiscard|onexit|onExit|<EmptyState" src --include="*.svelte"`
  and `grep -rn "document.activeElement" src`.
- Do: remove code that moved focus by hand after these. Focus the app has set is left alone, so
  keeping it does no harm. Code that checks `document.activeElement === document.body` after such
  an action sees another element now: drop the check, or ask for the element you mean.
- Check: press the button with the keyboard, then Tab: the next stop is near where you were.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "_shared",
        "list-query",
        "selection-bar"
      ],
      "look": "same",
      "why": "Only where keyboard focus goes when a button leaves changed: the texts are selectors and the shared helper that finds the next control."
    }
  ]
}
```
