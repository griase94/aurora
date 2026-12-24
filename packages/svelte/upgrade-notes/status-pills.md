# Pills of one size, edges that can be seen, digits in the middle

- The offline pill of `ConnectionStatus` has its 13px text again; it stood at the page's 16px. Its
  glyph takes the colour of the words.
- A status that wraps stands in a rounded box instead of an egg. One line looks as before.
- `Badge` with `variant="outline"` has an edge one can see, and a linked badge is underlined at rest.
- The digits of a count stand in the middle of their badge, and an id starts on the line of the text
  above it.
- Find: `grep -rnE "<(ConnectionStatus|StatusPill|Badge|CountBadge|IdChip)" src`.
- Decide: where a linked badge should not be underlined, pass `class="[&_*]:no-underline"`.
- Check: a list with statuses at a phone's width, and the bar while offline.

```json aurora-entry
{
  "changes": [
    {
      "components": ["connection-status"],
      "look": "changed",
      "was": "The offline pill set its words at the page's 16px.",
      "now": "They have the 13px of every pill of that height.",
      "keep": {
        "none": "defect",
        "why": "A class was lost in a merge; the size was never meant."
      },
      "story": "components-status-identity-connectionstatus--offline",
      "design": ["status"]
    },
    {
      "components": ["connection-status"],
      "look": "changed",
      "was": "The glyph of the offline pill was ochre beside brown words.",
      "now": "Glyph and words have one colour.",
      "keep": {
        "css": "[data-slot=\"connection-status\"] { --conn-offline-mark: var(--sev-warn-accent); }"
      },
      "story": "components-status-identity-connectionstatus--offline",
      "design": ["status"]
    },
    {
      "components": ["status-pill"],
      "look": "changed",
      "was": "A status that wrapped kept round ends and looked like an egg.",
      "now": "Its corners have 14px, so several lines stand in a rounded box and one line stays a pill.",
      "keep": { "css": ":root { --au-status-pill-radius: 999px; }" },
      "story": "components-status-identity-statuspill--states",
      "design": ["status"]
    },
    {
      "components": ["badge"],
      "look": "changed",
      "was": "The edge of an outline badge was about 1.1:1, and a linked badge was underlined under a pointer only.",
      "now": "The edge is the neutral pill's, and a linked badge is underlined at rest.",
      "keep": {
        "none": "accessibility",
        "why": "The edge could not be seen, and on a phone nothing said that the badge leads somewhere."
      },
      "story": "components-status-identity-badge--all-variants",
      "design": ["status"]
    },
    {
      "components": ["status-pill", "count-badge", "id-chip"],
      "look": "changed",
      "was": "The digits of a count stood 1px high, and an id 1px beside and above the text around it.",
      "now": "Both stand on their middle and on their line.",
      "keep": { "none": "defect", "why": "They were off by a pixel." },
      "story": "components-status-identity-countbadge--all-variants",
      "design": ["status"]
    },
    {
      "components": ["brand-mark", "styles"],
      "look": "same",
      "why": "The right-to-left story runs right to left, and a comment names a default."
    }
  ]
}
```
