# On a phone, a settled status in a ledger stands on the edge

- A neutral `StatusPill` in a ledger's track (`data-slot="row-status-track"` with `data-ledger`) has no ground and no border. In a row narrower than 30rem it kept the padding and the least width of a pill, so its mark or word stood about 10 px inside the edge that the pills and the amounts share. Now nothing of the pill is left there: with `phoneLayout="compact"` it ends on that edge, with `"regular"` it stands the row's own gap before the amount, and with `"status-first"` it starts under the name.
- With `"status-first"` it is 6.25rem wide, as a pill with `LEDGER_PILL`, so the fact after the status starts at one place in every row. Pills with a ground and rows from 30rem on are as before.
- `ListHead`'s line under a filter (`state`) keeps at least 7rem for "3 of 20 …" on a phone. With large text, where the reset left it less, the reset stands on a line of its own.

```json aurora-entry
{
  "changes": [
    {
      "components": ["entity-row", "styles"],
      "look": "changed",
      "was": "A settled status without a pill stood about 10 px inside the edge of a phone row.",
      "now": "It stands on the edge, as the pills and the amounts do.",
      "keep": {
        "none": "defect",
        "why": "The gap was the padding of a pill that is not drawn."
      },
      "story": "components-data-display-entityrow--phone-settled-status",
      "design": ["lists"]
    },
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "With large text on a phone the count of a filtered list was cut to its first sign beside the reset.",
      "now": "The reset takes a line of its own there.",
      "keep": {
        "none": "defect",
        "why": "The count could not be read, and its button was narrower than a finger."
      },
      "story": "components-data-display-listhead--states",
      "design": ["lists"]
    }
  ]
}
```
