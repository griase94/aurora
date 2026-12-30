# The edge of an error in Dark and of a warning in Light is firmer

- In Dark the edge of a critical pill, button, summary or notice stood at 1.5:1 on the card, where info, success and warn
  stand at 2.3 to 2.5:1: the tone that wants a person first had the faintest edge. It mixes from the critical mark now and
  stands at 2.3:1. Its Light edge does not change.
- In Light the edge of a warning stood at 1.4:1, the others at 1.7 to 1.8:1. It takes a larger share of the amber now and
  stands at 1.55:1, closer to them. Its Dark edge does not change.
- A brand or an app that sets `--au-critical-edge` or `--au-warn-edge` itself keeps its value. If it sets one in
  `@layer aurora.tokens` and the old look is kept, take that token out of the kept rule: the rule would win over it.
- A brand that sets its own `--au-critical-fill` gets a Dark edge from its `--au-critical-mark` now.
- Find: `grep -rnE "(critical|warn)-edge" src`.
- Check: a rejected record in Dark and an overdue one in Light, each beside a paid one.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "The edge of a critical surface was the faintest of all tones in Dark (#5e272d on a card), the edge of a warning the faintest in Light (#fdd5a8).",
      "now": "The critical edge is as firm as the others in Dark (#7a4249), the warning's comes closer to them in Light (#fbc689).",
      "keep": {
        "css": ":is([data-aurora-brand], [data-theme]):not([data-aurora-tones=\"pop\"], [data-aurora-tones=\"custom\"], :is([data-aurora-tones=\"pop\"], [data-aurora-tones=\"custom\"]) *), [data-aurora-tones=\"classic\"] { --au-critical-edge: color-mix(in oklab, var(--au-critical-fill) 40%, var(--au-surface-raised)); --au-warn-edge: color-mix(in oklab, var(--au-warn-fill) 45%, var(--au-surface-raised)); }"
      },
      "story": "components-status-identity-statuspill--all-variants",
      "design": ["buttons", "colour", "edges", "status"]
    }
  ]
}
```
