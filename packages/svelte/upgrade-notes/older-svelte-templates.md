# DateField and FormFooter build again on Svelte 5.55 and early 5.56

- Fixes a build that stopped with ``Expected `,` or `)` but found `?` `` in `DateField.svelte`, `FormFooter.svelte` or a copy of the page template `record-detail`. It met apps on an older Svelte that install a current `esrap`, the printer inside Svelte's compiler: a fresh install, or a lock file written anew. Nothing changes on screen.
- Find: the installed `svelte`, and `pnpm why esrap`. Svelte 5.57 never had the fault.
- Do: in a copy of `record-detail`, write `send(handler: ((event: SubmitEvent) => void) | undefined)`. The same Svelte stops at every optional parameter of your own components too, in the script and in the markup: move to Svelte 5.57 before you write the lock file anew, or keep `esrap` where it is until then.
- Check: the app builds.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field", "FormFooter"],
      "look": "same",
      "why": "An optional parameter of an internal snippet became a default; the markup it draws is the same."
    }
  ]
}
```
