# The submit guard says why a plain input, a checkbox or a radio group stopped the form

- In a form with a smart field, the sentence now stands under the control in `Field.Root`,
  `CheckboxRow` and `RadioGroup` too; before, only a `FieldGroup` showed it.
- Find: `grep -rn "setCustomValidity" src`. Do: a control that uses it as a flag
  (`setCustomValidity("invalid")`) needs a sentence there, because the text is shown and spoken.
- Find: `grep -rn "fieldproblem" src`. Do: drop a listener that draws its own text around one of
  these three. The event's `message` is `null` when the sentence is to go.
- Check: the English pack says "We still need this." instead of "Fill this in."; other packs are
  unchanged.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "field",
        "checkbox",
        "radio-group"
      ],
      "look": "changed",
      "was": "A form with a smart field stopped at a plain input, a checkbox or a radio group and showed no reason there.",
      "now": "The reason stands under the control, in the colour of a problem.",
      "keep": {
        "none": "accessibility",
        "why": "Without the sentence nobody could see or hear why the form did not go."
      },
      "design": [
        "fields",
        "forms"
      ]
    },
    {
      "components": [
        "field-messages"
      ],
      "look": "changed",
      "was": "An empty ErrorSummary took one gap of a form that spaces its children with `gap`.",
      "now": "It takes no room until it lists something.",
      "keep": {
        "none": "defect",
        "why": "The gap stood for nothing a person could see."
      },
      "design": [
        "forms"
      ]
    },
    {
      "components": [
        "smart-field"
      ],
      "look": "changed",
      "was": "The English sentence for an empty required field was \"Fill this in.\".",
      "now": "It is \"We still need this.\".",
      "keep": {
        "manual": "In an app with English messages set the message `required` of the smart fields to \"Fill this in.\"."
      },
      "design": [
        "forms"
      ]
    },
    {
      "components": [
        "field-group",
        "_shared"
      ],
      "look": "same",
      "why": "The group shows its sentence as before and leaves it to a control inside that shows its own; the shared part only listens."
    }
  ]
}
```
