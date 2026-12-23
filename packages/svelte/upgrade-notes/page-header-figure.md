# PageHeader takes the record's one number

- `figure` is a new snippet for an amount or a balance at the end of the title line, in the title's size.

```json aurora-entry
{
  "silent": true,
  "changes": [
    {
      "components": [
        "page-header"
      ],
      "look": "same",
      "why": "The number is a new optional part; a header without it renders the same markup with the same styles."
    }
  ]
}
```
