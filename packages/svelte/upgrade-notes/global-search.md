# GlobalSearch: one search over the whole app

- New: `GlobalSearch` from `@aurora/svelte/global-search`. A quiet field in the top bar with a list of
  links in groups, recent entries, ⌘ K, and a full-screen search behind a button on a phone. The app
  finds, the component shows.
- Find: a search of your own in `AppShell`'s `command` snippet:
  `grep -rnE "snippet command|command=\{" src`, and a listener for the keys: `grep -rnE "metaKey|ctrlKey" src`.
- Decide: replace it where every hit is a page of the app. A list of commands stays a `Dialog` with
  `placement="top"`.
- Do: `{#snippet command({ iconOnly })}<GlobalSearch {iconOnly} … />{/snippet}`, `onSearch` for the request,
  `groups` for its answer. Return the promise of the request, or set `loading`: without either the search
  says that there are no results until the answer is there. Remove your own key listener, or pass `shortcut={false}`.
- Do: with your own words or packs, add the family `globalSearch`; the shipped `en` and `de` have it.
- Check: the keys, and at phone width that the cursor is in the field and Cancel leads back to the button.

```json aurora-entry
{
  "changes": [
    {
      "components": ["global-search", "app-shell"],
      "look": "same",
      "why": "A new component. The shell only lifts its bar while such a search is open in it."
    }
  ]
}
```
