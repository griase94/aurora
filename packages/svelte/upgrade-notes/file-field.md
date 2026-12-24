# FileField: one field for one file

- New: `FileField` (`@aurora/svelte/file-field`) chooses, drops or photographs one file, shows it,
  and posts it through a native input. It takes its label, hint and error from the `FieldGroup` or
  `Field.Root` around it.
- Find: `grep -rnE 'type="file"' src --include="*.svelte"`.
- Do: replace a file picker of your own that holds one file. `bind:value` is `File | null`; a file
  the server already has goes in `stored`, and `removedName` is the name under which the form
  posts `true` when a person removed it; compression or a scan moves into `prepare`. The form
  action reads the same `name` as before. A message pack of your own takes the new family
  `fileField`; without it the field speaks the pack below yours, else English.
- Check: the form posts the file, and the server still checks its type and size.

```json aurora-entry
{
  "changes": [
    {
      "components": ["field-group"],
      "look": "same",
      "why": "A refusal that answers what the person just did goes before an older error. Only FileField sends one; no class or style changed."
    }
  ]
}
```
