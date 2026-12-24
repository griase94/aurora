# DateField and FormFooter build again on Svelte 5.55

- Fixes a build that stopped with ``Expected `,` or `)` but found `?` `` in `DateField.svelte` or `FormFooter.svelte`. It met apps on an older Svelte that install a current `esrap`, the printer inside Svelte's compiler: a fresh install, or a lock file written anew. Nothing changes on screen.
- Find: `pnpm why esrap`, and the `svelte` version beside it. An app on Svelte 5.57 never had the fault.
- Do: remove an override that holds `esrap` back only for this. In your own components on Svelte 5.55, write an optional parameter of a snippet as a default: `{#snippet row(label = "")}` instead of `{#snippet row(label?: string)}`.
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
