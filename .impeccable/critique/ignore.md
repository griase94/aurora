# Deliberate choices

This list names choices, never defects. A critique leaves out a finding only when it says exactly
what a line below says. A finding outside those words still counts, also one about the same part.

- Inter is the default typeface. A brand may replace it through `--au-font-sans`.
- The outline of a field at rest is calm and stays below 3:1 in the `regular` (default) and `quiet`
  values of `data-aurora-edges`. The way to 3:1 is the value `strong`, which
  `prefers-contrast: more` always takes. This covers fields and the neutral buttons and pills beside
  them, never a checkbox, a radio or a switch.
- One primary button per view is lit, with a top light, a drop in its own hue and a press that
  shrinks and darkens it. That depth is the system's signature. The buttons beside it have the depth the
  app chose in `data-aurora-depth`; `raised`, the default, gives critical and success a top light and a
  drop in their own hue and puts a contact shadow under the neutral button.
- Gated buttons do not share one neutral look: primary and critical keep their colour, faded, success
  takes the grey secondary fill, the rest keep their ground with quiet ink. This covers the look alone: the contrast of its label is still reported,
  and a gated button without its reason beside it is a defect.
- The default brand's own gradient runs from pink over violet to blue: `--au-gradient-brand` and the
  Light page ground in `packages/tokens/src/lib/brands/default.css`. It is that brand's identity.
  The same colours anywhere outside those tokens still count.
- The type scale ends at 11px (`text-micro`) for counters, badges, chart ticks and short
  column and group labels. Running text at
  that size is a defect.
