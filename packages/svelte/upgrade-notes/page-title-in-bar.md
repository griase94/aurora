# A page can leave its title to the app shell's top bar

- `PageHeader` has `titlePlacement`: `"page"` (default, as before) or `"bar"`. With `"bar"` the `h1` stays in the page for screen readers, the title line is not drawn, and the top bar of the `AppShell` around it shows the title at rest, on this page only and whatever `titleInBar` says for the others. The header's other parts stay; with nothing else in it, it takes no room.
- The bar gets the words when the page hydrates. Until then a page from the server shows the title in neither place; the `h1` is in the markup all the time. In a browser without script and on paper the title is drawn on the page.
- Where no bar takes the title it is drawn on the page: without a shell, with `titleInBar="never"` or `navigation="top"`, in a `sidebar` shell below 30rem with a `scope` (once the shell has measured itself), and with a `headingLevel` other than 1.
- Nothing to do on upgrade. An app that hides a header by a class and switches `titleInBar` by route has a prop for it now. Find: `grep -rnE -A6 "<PageHeader" src | grep -E "sr-only|hidden"` and `grep -rnE "titleInBar" src`.
- Do: on such a header replace the class by `titlePlacement="bar"`, and give the shell one `titleInBar` for every page again (leave it out for `scrolled`). Leave a shell that sets `always` or `phone` for all its pages on purpose as it is.
- Check: the page at 390 px and at 1440 px at rest: the bar shows the title and the page starts with its content. Then a page beside it: its title comes into the bar only after a scroll.

```json aurora-entry
{
  "changes": [
    {
      "components": ["_shared", "app-shell", "page-header"],
      "look": "same",
      "why": "Only a header that sets the new titlePlacement looks different; the shell's new rules ask for an attribute that only such a page brings."
    }
  ]
}
```
