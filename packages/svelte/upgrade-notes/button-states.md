# Buttons answer every press and say when they start working

- Before, only `ghost` + `critical` changed colour while held, and the shrink was all a
  touch screen showed. Now every look but the primary answers while held, a popup trigger
  too. A press never costs contrast: `critical` and `success` step darker, two critical
  looks take a weaker step, and `warn` and `link` show their hover look under a finger too.
  `--button-press-mix` sets another step.
- Small IconButtons and CloseButtons shrink a little more. A DrillLink or QuietAction
  takes one ink step on its label and nudges its chevron, and so does the arrow of a
  `link` action in a Callout.
- The tint belongs to `Button`. An element of your own in `buttonVariants` does not get it;
  render a link as `<Button href>`.
- A screen reader hears "Working…" when `pending` starts on a Button or IconButton that
  was just pressed or holds focus. An `announce()` of your own in the click handler is
  silenced by it: give the button your words, `messages={{ pending: "…" }}`, and drop the
  call. FormFooter speaks the word its button shows. A message pack of your own needs the
  form family's `pending`.
- The `xl` Button and IconButton follow the brand's surface radius, as `lg` does. The `sm`
  and `md` CloseButton take the inner radius, and an off CloseButton has the ink of other
  off buttons.
- CloseButton now carries `data-button-size="sm"` instead of `"icon-sm"`.
- A `disabled` Button with `href` looks off now, like a disabled button, and no longer runs its
  `onclick`. It wore its full look and only had no address.
- A `pending` Button without an icon no longer grows while it works: the spinner takes its room from the button's own padding.
  Nor does it stand past its column when a phone is turned meanwhile.
  Take out a fixed width you gave a button for that reason. A pending button with `px-0` or a gap of its own needs an icon, or the
  spinner stands over its edge: `grep -rnE "<Button[^>]*(pending|loading)" src`.
- A `doneLabel` with a word of 16 letters or more no longer widens the page while it is hidden: that
  word may break.
- Under reduced motion IconSwap cross-fades and DrillLink colours fade.
- Find: `grep -rnE "announce\(|icon-sm|\[data-slot=.?close-button|buttonVariants" src`.
- Do: move an announcement of your own for a pending Button into `messages`. Key a style or
  a test of the close button on `[data-slot="close-button"]`.
- Check by eye: an `xl` button in a brand of your own, a dialog's close button on hover,
  and a tap on each kind of button on a phone.

```json aurora-entry
{
  "changes": [
    {
      "components": ["button", "icon-button", "close-button"],
      "look": "changed",
      "was": "A held button only shrank, ghost critical also filled, and a popup trigger showed nothing.",
      "now": "A held button tints its ground, critical and success darker, and a small icon alone shrinks a little more.",
      "keep": {
        "css": ":root { --button-press-mix: 0%; --press-scale-icon: 0.98; } [data-button-size][data-look=\"ghost-critical\"]:active { --button-press-mix: var(--au-state-press-mix); --au-state-hover-mix: 0%; }"
      },
      "design": ["buttons", "motion"]
    },
    {
      "components": ["button", "callout"],
      "look": "changed",
      "was": "A finger on a warn or link button, or on a link action in a Callout, changed no colour or line.",
      "now": "They show their hover look while held: the ring, the underline, the arrow.",
      "keep": {
        "none": "defect",
        "why": "A tap never hovers, so these buttons gave no answer but a small shrink on a touch screen."
      }
    },
    {
      "components": ["drill-link", "chevron-slide"],
      "look": "changed",
      "was": "A tap on a DrillLink or QuietAction showed nothing of its own.",
      "now": "A held link takes one ink step on its label and nudges its chevron.",
      "keep": {
        "none": "defect",
        "why": "A tap never hovers, so the link gave no answer on a touch screen."
      }
    },
    {
      "components": ["button", "icon-button"],
      "look": "changed",
      "was": "The xl size had a fixed corner.",
      "now": "The xl size follows the brand's surface radius.",
      "keep": {
        "none": "defect",
        "why": "A fixed corner ignored the radius a brand sets."
      }
    },
    {
      "components": ["button", "icon-button"],
      "look": "changed",
      "was": "A disabled button with an address wore its full look.",
      "now": "It looks off, like every disabled button.",
      "keep": {
        "none": "defect",
        "why": "It looked live and led nowhere."
      }
    },
    {
      "components": ["button"],
      "look": "changed",
      "was": "A pending button without an icon grew by the spinner and its gap, 24px at md.",
      "now": "It keeps its width: the spinner takes its room from the padding on both sides, below xl a step smaller.",
      "keep": {
        "none": "defect",
        "why": "What stood beside the button moved as the work began and again as it ended."
      }
    },
    {
      "components": ["close-button"],
      "look": "changed",
      "was": "The sm and md close buttons took the control radius, and an off one had a fainter ink.",
      "now": "They take the inner radius, and an off one has the ink of other off buttons.",
      "keep": {
        "none": "defect",
        "why": "A small square inside a surface takes the inner corner, and off controls share one ink."
      }
    },
    {
      "components": ["icon-swap", "drill-link"],
      "look": "changed",
      "was": "Under reduced motion both changed with no fade.",
      "now": "Under reduced motion they keep the fade and drop the movement.",
      "keep": {
        "none": "accessibility",
        "why": "A fade is not motion, and it shows that something changed."
      }
    },
    {
      "components": ["FormFooter", "form-messages", "styles"],
      "look": "same",
      "why": "FormFooter passes its submitting word on to be spoken, a press knob for small squares and comments joined the styles, and a message pack gained a word."
    }
  ]
}
```
