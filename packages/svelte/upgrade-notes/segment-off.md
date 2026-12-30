# A segment that is off looks off

- A segment that is off has a lock before its label, or a smaller one in its corner where a stretched
  segment has no room for it. It differed from a free one by one step of
  grey. An option with an `icon` of its own keeps that one.
- `disabled` on SegmentedControl takes all of it out of reach. Its track then loses its ground, and
  the chosen value stays readable in grey. All options off look the same, without a lock on each. A
  `<fieldset disabled>` around the control leaves the track as it is: a form is being sent, and only the
  labels turn grey, the chosen one less.
- Two lines in a stretched segment keep 6px to its edge (less in a compact row), and beside an `icon` they stand next to it.
- The chosen segment or segmented tab that is off has a firmer label (ink-500), so the value can be read. A
  GateLine draws the same control: its chosen label is firmer too while its form is being sent.
- The active tab of an `underline` strip keeps its rule while it has the focus.
- Find: `grep -rnE -A12 "<SegmentedControl|segmented-control" src | grep -E "disabled|icon|fieldset"`,
  `grep -rn "<fieldset" src` for a form that is switched off while it is sent, and
  `grep -rnE "variant=.?.?(segmented|pill)|getDisabled" src` for segmented Tabs whose open tab can be off
  (`pill` is the older name of `segmented`).
- Do: where a `<fieldset disabled>` closes a form for good, put `disabled` on its SegmentedControl too, or it
  looks like one that is off for a moment. Take out a lock an app draws into a disabled option itself, or leave it: it stands in for the
  component's.
- Tests: `grep -rnE -A6 "SegmentedControl|segmented-control|radiogroup" src tests | grep -E "svg|toHaveCSS|getComputedStyle"`.
  A segment that is off has an `svg` in it now, unless every option is off, or it has an `icon` or shows a glyph only: two of them where the control is stretched
  (`data-slot="segment-lock"` and `"segment-lock-corner"`, both hidden from assistive technology). A control whose
  options are all off carries `aria-disabled="true"` and `data-disabled` itself, on the element with
  `role="radiogroup"`: a test that counts either finds one more. Roles and names are as before.
- Markup of your own with `data-slot="segmented-control"` goes flat only with `data-disabled` on the same element.
  A `data-disabled` you pass to SegmentedControl itself no longer reaches the element: pass `disabled`.
- Check: a switch with an option that is off, on a phone, and a form while it is being sent.

```json aurora-entry
{
  "changes": [
    {
      "components": ["segmented-control"],
      "look": "changed",
      "was": "A segment that is off was one step of grey fainter than a free one.",
      "now": "It also has a lock before its label, or a smaller one in its corner where the words need all the room.",
      "keep": {
        "css": "[data-slot=\"segmented-control\"] { --segment-lock-room: 0px; } [data-slot^=\"segment-lock\"] { display: none; }"
      },
      "story": "components-choice-segmentedcontrol--off",
      "design": ["forms", "status"]
    },
    {
      "components": ["segmented-control", "styles"],
      "look": "changed",
      "was": "A control whose options are all off kept its filled track and raised chip.",
      "now": "The track has a hairline and no ground, and the chip lies flat.",
      "keep": {
        "css": "[data-slot=\"segmented-control\"] { --segment-track: inherit; --segment-track-edge: inherit; --segment-chip: inherit; --segment-chip-shadow: inherit; }"
      },
      "story": "components-choice-segmentedcontrol--off",
      "design": ["forms", "status"]
    },
    {
      "components": ["segmented-control", "tabs", "gate-line"],
      "look": "changed",
      "was": "The label of a chosen segment, or segmented tab, that is off was as pale as the others.",
      "now": "It is firmer (ink-500), so the value can be read. In a GateLine too, while its form is being sent.",
      "keep": {
        "css": ":is([data-slot=\"segmented-control\"], [data-slot=\"tabs\"]) { --segment-on-off-ink: var(--ink-300); }"
      },
      "story": "components-choice-segmentedcontrol--off",
      "design": ["forms", "status"]
    },
    {
      "components": ["segmented-control"],
      "look": "changed",
      "was": "Two lines in a stretched segment stood 1 to 3px from its edge, under the focus ring.",
      "now": "They keep 6px, less in a compact row, and the track grows with them.",
      "keep": { "none": "defect", "why": "The ring lay on the letters." },
      "story": "components-choice-segmentedcontrol--states",
      "design": ["forms"]
    },
    {
      "components": ["segmented-control"],
      "look": "changed",
      "was": "Where a label wrapped in a stretched segment, its icon stood at the segment's edge, apart from the words.",
      "now": "The icon stands beside the two lines, and both stand in the middle.",
      "keep": { "none": "defect", "why": "The icon belongs to its words." },
      "story": "components-choice-segmentedcontrol--long-words",
      "design": ["forms"]
    },
    {
      "components": ["tabs"],
      "look": "changed",
      "was": "The focus ring lay on the rule of the active `underline` tab.",
      "now": "The rule moves 4px up, inside the ring, while its tab has the focus.",
      "keep": {
        "none": "accessibility",
        "why": "On a strip of links the focused tab and the open one differ, and the open one lost its mark."
      },
      "story": "components-choice-tabs--looks-compared",
      "design": ["navigation"]
    },
    {
      "components": ["tokens"],
      "look": "same",
      "why": "A contrast message says which tone set it speaks of."
    }
  ]
}
```
