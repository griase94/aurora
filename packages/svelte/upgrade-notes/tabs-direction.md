# Tabs report real changes only, and format their counts

- `onValueChange`, and `onSelect` on a strip without `active`, are no longer called when a person presses the tab that is already active, or when a controlled caller refuses the change. A strip on the deprecated `active` calls back as before. Only the active tab carries `aria-controls`. Counts are written in the app's number format (1,204 instead of 1204). Tabs, SegmentedControl and FilterChips leave an arrow key with a modifier to the browser.
- Find: `grep -rn "<Tabs" src`; in tests `grep -rn "aria-controls" tests`.
- Do: move work that relied on a second press of the active tab (a refresh, a scroll to the top) to a control of its own. Remove hidden placeholder panels that only served `aria-controls`. Update a test that reads `aria-controls` on another tab, or raw digits of a count.
- Check: a strip that overflows on a phone, left to right and right to left.
