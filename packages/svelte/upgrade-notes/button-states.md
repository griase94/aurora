# Buttons answer every press and say when they start working

- Before, only `ghost` + `critical` changed colour while held, and the shrink was all a
  touch screen showed. Now every look but the primary tints while held, a popup trigger
  too. A press never costs contrast: `critical` and `success` step darker, two critical
  looks take a weaker step, and `warn` and the neutral `link` press as they hover.
  `--button-press-mix` sets another step.
- Small IconButtons and CloseButtons shrink a little more. A DrillLink or QuietAction
  darkens its label one step and nudges its chevron.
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
      "now": "Every look but the primary tints while held, and a small icon alone shrinks a little more.",
      "keep": {
        "css": ":root { --button-press-mix: 0%; --press-scale-icon: 0.98; } [data-button-size][data-look=\"ghost-critical\"] { --button-press-mix: var(--au-state-press-mix); }"
      },
      "design": ["buttons", "motion"]
    },
    {
      "components": ["drill-link", "chevron-slide"],
      "look": "changed",
      "was": "A tap on a DrillLink or QuietAction showed nothing of its own.",
      "now": "A held link darkens its label one step and nudges its chevron.",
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
