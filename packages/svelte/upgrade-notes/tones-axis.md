# `data-aurora-tones` sets how lively the status tones are; a negative chart line turns rose

- `data-aurora-tones="pop"` on the root (`<html>` or `<body>`, so that toasts and dialogs get
  it too) takes a livelier red, amber and green. Without it critical, warn and success look as
  before. Any part of a page can carry its own value. An app that shows a loss and an error on
  one page stays on `classic`: under `pop` the two look alike in Light.
- One colour moves without the attribute: `--dataviz-deficit` (`bg-dataviz-deficit`, a negative
  chart line) was the critical fill and is the new `--au-chart-negative`, a rose. Find:
  `grep -rn "dataviz-deficit" src tests`. A chart that means an error, not a loss, takes
  `--au-critical-fill`. The old `--dataviz-deficit-tint` is still the critical tint, which
  follows the axis: a chart takes `--au-chart-negative-tint`. To keep the old red line, take
  the CSS of the block below; the figure mark and the Light tint of a negative balance follow it.
- An app that sets a status step or role itself. Find:
  `grep -rnE "au-(ref-)?(critical|warn|success)-[a-z0-9-]+([\"']?\s*:|=|[\"'],)" src`. Do: set the knobs
  (`--au-tones-critical-9`, …) on an element with `data-aurora-tones="custom"`. The tint, edge
  and tile of critical and success are drawn from a step of their own now (`critical-8`,
  `success-8`), and the critical mark has one too (`critical-mark`): changing the fill alone no
  longer moves them. In Dark the critical edge and tile are drawn from the critical text (`critical-11`).
- An app that kept its old edges with the CSS of `tone-edges.md`, or its old critical tile with that
  of `feedback-finish.md`, adds `:not([data-aurora-tones="pop"], [data-aurora-tones="custom"])` to
  that rule's selector before it sets another tone: the rule would paint over the new colours.
- In the same way, overriding `--au-success-mark` no longer moves the success tint, edge and
  tile (set `--au-tones-success-8`), and overriding `--au-critical-text` no longer moves the
  critical mark in Dark (set `--au-tones-critical-mark`).
- `--au-tint-mix` no longer reaches the Light tints of critical, warn and success: they read
  `--au-tones-<tone>-tint`. Find: `grep -rnE "tint-mix([\"']?\s*:|=|[\"'],)" src`. Do: where an
  app set it, set `--au-tones-critical-tint`, `--au-tones-warn-tint` and
  `--au-tones-success-tint` too, under `data-aurora-tones="custom"`.
- New roles for a balance that stands as a figure: `--au-figure-negative` and
  `--au-figure-positive` for its text, with `-mark` for its curve or dot and `-tint` for its
  chip (`text-figure-negative`, …). They are data and the same in every set. Decide: a balance
  below zero that wears the critical text today reads as an error; give it the figure role. Find:
  `grep -rnE "(critical|destructive)(-text)?\b" src | grep -iE "amount|balance|total|< ?0"`, with the
  words your app has for them.
- Check by eye, in Light and Dark: a chart with a loss; with `pop`, a callout of each tone, a
  field with an error and a destructive confirm dialog.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "A negative chart line was the red of a failure.",
      "now": "A negative chart line is a rose of its own; the status tones look as before.",
      "keep": {
        "css": ":root, [data-aurora-brand], [data-theme] { --au-chart-negative: var(--au-critical-fill); }"
      },
      "story": "foundations-theming-and-brands--tones-side-by-side",
      "design": ["colour"]
    }
  ]
}
```
