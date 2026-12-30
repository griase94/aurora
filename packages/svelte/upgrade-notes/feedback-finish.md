# Feedback parts: one look for a problem, and words at a readable width

- What changed: a `ProblemFlag` with an `href` ends in a chevron, and one of two lines has a card's
  corner. The words of a `Callout` are at most 65 characters wide, its box still fills its place; in
  a wide `compact` one the actions stand beside the sentence instead of at the far edge, and the
  first `ghost` action's label stands on the text's edge. A `ResultBalance` shows its whole
  subtitle, writes its counts in the locale and takes two rows with one label. An `ErrorSummary`
  wears the octagon, its sentences the body ink, and its touch rows a hairline between them. The
  critical tile is stronger in Dark, and a `Skeleton` in both modes. The icon tile of a long
  `Callout` stands by its title, not in the middle of the text.
- Find: `grep -rnE "<(ProblemFlag|Callout|ResultBalance|ErrorSummary)" src`.
- Decide: drop a chevron or an arrow you put into a flag's text yourself, a `max-w-*` that kept a
  Callout's text short, and a number you formatted before a `ResultBalance` row took it.
- New: `toastLifetimes={{ pace: "brisk" }}` on `AuroraRoot` is 5 and 10 seconds; `pace: "calm"`, 8 and
  12, stays the default. An app that wrote `{ short: 5000, long: 10000 }` can name it instead.
- Check: a Callout with a table or a form in its `children` on a wide screen, and a list of flags at
  320 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["ProblemFlag"],
      "look": "changed",
      "was": "A flag that led to the fix looked like one that did not, until a mouse stood on it.",
      "now": "A flag with an href ends in a 14px chevron.",
      "keep": {
        "none": "accessibility",
        "why": "Without a mouse nothing told a link from a statement."
      },
      "story": "components-feedback-problemflag--all-variants",
      "design": ["status"]
    },
    {
      "components": ["ProblemFlag"],
      "look": "changed",
      "was": "On two lines the flag stayed fully round, with a hole at its end and no room above and below, and a long word broke without a hyphen.",
      "now": "Its corner is 14px, a pill's at one line and a card's at two, with 4px above and below; words of 14 letters and more hyphenate.",
      "keep": {
        "none": "defect",
        "why": "The round end cut into the room of the words; at one line nothing changed."
      },
      "story": "components-feedback-problemflag--long-words"
    },
    {
      "components": ["callout"],
      "look": "changed",
      "was": "The words ran as wide as the box, in one line across a wide screen, and a compact callout's actions stood at the far edge.",
      "now": "The words are at most 65 characters wide and the actions stay with them; the box is as wide as before.",
      "keep": {
        "manual": "In your own stylesheet, outside a layer: `[data-slot=\"callout\"] > p, [data-slot=\"callout-head\"] > :last-child { max-width: none; }` and `[data-compact] > [data-slot=\"callout-head\"] { max-width: 100%; }`."
      },
      "story": "components-feedback-callout--full-width"
    },
    {
      "components": ["callout"],
      "look": "changed",
      "was": "The label of a ghost action started 13px inside the text above it.",
      "now": "The first label stands on the text's edge and its hover ground reaches out.",
      "keep": {
        "none": "defect",
        "why": "At rest the label stood on no edge at all."
      },
      "story": "components-feedback-callout--action-styles"
    },
    {
      "components": ["callout"],
      "look": "changed",
      "was": "A link action's label of two lines stood centred, a slim or compact callout broke a long word without a hyphen, and the actions of a compact callout left its sentence 8rem at least and, wrapped, stood at the far end, 4px apart. Two actions on two lines had two widths in every density.",
      "now": "The label starts on the text's edge, all three densities hyphenate words of 14 letters and more, and a compact callout keeps 10rem for its sentence; its actions stand 8px apart, 10px behind a sentence they share a line with, and, wrapped, start on the sentence's edge. Tinted or outlined actions that do not fit on one line fill their lines in every density.",
      "keep": {
        "none": "defect",
        "why": "The default density hyphenated already, a centred label and wrapped actions stood on no edge, and two targets for a finger need room between them."
      },
      "story": "components-feedback-callout--long-words"
    },
    {
      "components": ["result-balance"],
      "look": "changed",
      "was": "The head icon stood on a card-coloured tile, a black hole in Dark; a long subtitle was cut, counts had no grouping, and the last row had more room below than the first above.",
      "now": "The icon stands on the success tile, the subtitle wraps, a long word in the title or a row hyphenates, counts read in the locale, and the room is 16px on both sides.",
      "keep": {
        "none": "defect",
        "why": "The cut line names whom the action touched."
      },
      "story": "components-feedback-resultbalance--long-words"
    },
    {
      "components": ["field-messages"],
      "look": "changed",
      "was": "ErrorSummary and its echo wore a circle, every sentence was red, and under a finger the 44px rows had nothing between them.",
      "now": "They wear the octagon of the other critical parts, only the heading and the field names are red, and a hairline stands between two touch rows.",
      "keep": {
        "manual": "In your own stylesheet, outside a layer: `[data-slot=\"error-summary-link\"] { color: inherit; }` with `[data-slot=\"error-summary-link\"] [data-quiet] { color: var(--ink-700); }` for red sentences, and `[data-slot=\"error-summary\"] li { border-top: 0; }` for no hairline. The octagon and the padding of the touch rows have no switch."
      },
      "story": "components-feedback-errorsummary--all-variants",
      "design": ["forms"]
    },
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In Dark the critical tile was 1.13:1 against its tint, the weakest of all tones.",
      "now": "It is 1.36:1, a step like info's and success's; Light is unchanged.",
      "keep": {
        "css": ":where([data-aurora-brand], [data-theme]):not([data-aurora-tones=\"pop\"], [data-aurora-tones=\"custom\"], :is([data-aurora-tones=\"pop\"], [data-aurora-tones=\"custom\"]) *), [data-aurora-tones=\"classic\"] { --au-critical-tile: color-mix(in oklab, var(--au-critical-fill) 15%, transparent); }"
      },
      "story": "components-feedback-callout--states",
      "design": ["colour"]
    },
    {
      "components": ["tokens", "skeleton"],
      "look": "changed",
      "was": "A loading bar was 1.16:1 in Light and 1.23:1 in Dark against the card, so without the sweep a loading card looked empty.",
      "now": "It is about 1.3:1 in both.",
      "keep": {
        "css": ":where([data-aurora-brand], [data-theme]) { --au-skeleton: light-dark(color-mix(in oklab, var(--au-ink-1) 7%, transparent), color-mix(in oklab, var(--au-ink-1) 8%, transparent)); }"
      },
      "story": "components-feedback-skeleton--playground",
      "design": ["colour"]
    },
    {
      "components": ["callout"],
      "look": "changed",
      "was": "Beside a text of more than two lines the icon tile stood in the middle of the text's height.",
      "now": "It stands by the title, centred on the first two lines, in a compact callout as well; up to two lines nothing changed.",
      "keep": {
        "prop": {
          "component": "Callout",
          "name": "tilePlace",
          "value": "middle"
        }
      },
      "story": "components-feedback-callout--tall-notice",
      "design": ["status"]
    },
    {
      "components": ["toast"],
      "look": "same",
      "why": "A named pace is new; without one a toast stays as long as before."
    }
  ]
}
```
