# In Dark the ground of an error is a red, not a brown one

- In Dark the quiet ground of critical (a callout, a status pill, a critical-subtle button, an icon tile) was a share of the
  fill's red over a dark grey. That turns brown, next to the ground of a warning. It is a larger share of a cooler red now.
  Light does not change, nor do the critical text, the mark and the filled button.
- Text on it keeps its contrast: critical text 5.1:1, muted text 4.7:1.
- In Dark `--au-tint-mix` no longer reaches the critical tint. An app that sets the mix for all tints sets
  `--au-critical-tint` beside it. Find: `grep -rnE "tint-mix([\"']?\s*:|=|[\"'],)" src`.
- An app that wrote a redder ground by hand for its Dark errors can take it out. Find: `grep -rn "critical-tint" src`.
- Check in Dark: an error beside a warning, a declined status in a list, and an error beside a chosen option.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In Dark the ground of an error was a brown (#37201e), close to a warning's.",
      "now": "It is a dark red (#4b2328).",
      "keep": {
        "css": ":root, [data-aurora-brand], [data-theme] { --au-critical-tint: light-dark(color-mix(in oklab, #dc2626 13%, var(--au-tint-ground)), color-mix(in oklab, #d32f2f 18%, var(--au-tint-ground))); --au-critical-tint-hover: light-dark(color-mix(in oklab, #dc2626 20%, var(--au-tint-ground)), color-mix(in oklab, #d32f2f 28%, var(--au-tint-ground))); --au-critical-edge: light-dark(color-mix(in oklab, #dc2626 40%, var(--au-surface-raised)), color-mix(in oklab, #d32f2f 40%, var(--au-surface-raised))); --au-critical-tile: light-dark(color-mix(in oklab, #dc2626 15%, transparent), color-mix(in oklab, #d32f2f 15%, transparent)); }"
      },
      "story": "components-feedback-callout--all-variants",
      "design": ["colour", "status"]
    }
  ]
}
```
