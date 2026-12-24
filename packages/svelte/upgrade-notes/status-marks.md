# The check and the cross of a status pill stand alone; `data-aurora-marks` sets how marks are drawn

- Before, a `success` pill drew a check in a circle and a `critical` one an exclamation mark in an
  octagon. At 12px these and the i of `info` looked like one ring with a speck in it. Now the check
  stands alone, `critical` draws a cross, and the pill is their frame. `info`, `warn` and `open`
  draw what they drew.
- `data-aurora-marks="outline"` on the root (`<html>` or `<body>`) or on a part of a page keeps the
  previous marks. `solid` fills the shapes and cuts the sign out.
- A ProblemFlag keeps its octagon: something is missing, nothing was refused. It hands the octagon to
  the pill as an icon of its own, so its mark carries `data-mark="custom"`, no longer `"critical"`.
- The cross says rejected, failed, error. A `critical` pill that says something else, such as
  overdue, names a glyph of its own: `<StatusPill tone="critical" icon={…}>`.
- Find: `grep -rnE "tone=.?.?critical" src | grep -i pill`, and `grep -rnE "['\"]critical['\"]" src`
  for a table that gives a status its tone (`overdue: "critical"`), which the first one misses.
- `grep -rnE "lucide-(circle-check|octagon-alert)" src tests` finds a style or a test on the old glyphs;
  the mark is `svg[data-glyph="status-sign"]` with `data-tone` now.
- Check by eye: a list with paid, declined and overdue records, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["status-pill", "_shared"],
      "look": "changed",
      "was": "A status pill drew a check in a circle for success and an exclamation mark in an octagon for critical.",
      "now": "The check and a cross stand alone, so every state has an outline of its own.",
      "keep": { "root": { "data-aurora-marks": "outline" } },
      "story": "components-status-identity-statuspill--marks",
      "design": ["status"]
    },
    {
      "components": ["tokens"],
      "look": "same",
      "why": "Two new knobs that only the mark of a status pill reads."
    }
  ]
}
```
