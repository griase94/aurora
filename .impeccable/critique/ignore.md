# Deliberate choices

This list names choices, never defects. A critique leaves out a finding only when it says exactly
what a line below says. A finding outside those words still counts, also one about the same part.

- Inter is the default typeface. A brand may replace it through `--au-font-sans`.
- The outline of a field at rest is calm and stays below 3:1 in the `regular` (default) and `quiet`
  values of `data-aurora-edges`. The way to 3:1 is the value `strong`, which
  `prefers-contrast: more` always takes. This covers fields and the neutral buttons and pills beside
  them, never a checkbox, a radio or a switch.
- One primary button per view is lit, with a top light, a drop in its own hue and a press that
  sinks, while the buttons beside it rest flat. That depth is the system's signature.
- The label of a gated button is faded below 4.5:1, because the button is an inactive control and
  the reason stands beside it in full contrast. A gated button without its reason is a defect.
- The type scale ends at 11px (`text-micro`) for counters, badges and chart ticks. Running text at
  that size is a defect.
