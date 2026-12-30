# The input of an empty smart field ends where a plain input does

- SmartField, EmailField, IbanField, PostcodeCity and MoneyField kept room for a status even while they
  showed none, so their `<input>` ended further inside the frame than a plain Input's. A password manager
  places its icon by that box, and in an empty field it stood further in. The icon now lands where it does
  in a plain field. A status takes its room when it shows; the start of the text does not move then. An IBAN or a
  large value that fills its field to the end may take a slightly smaller size when a status joins it.
- Nothing to do in an app's code. A long value has the room of the status too until one shows.
- Find: CSS or a test of your own that reads the inner input or the status:
  `grep -rnE "smart-input|smart-status|smart-trail" src`, and the same in the test folders.
- Check: a browser test that compares the input's width, or expects room beside an empty field's text.

```json aurora-entry
{
  "changes": [
    {
      "components": ["smart-field", "money-field"],
      "look": "changed",
      "was": "A password manager's icon stood further inside an empty smart field than in a plain field.",
      "now": "It stands in the same place in every field, and the text starts where it did.",
      "keep": {
        "none": "defect",
        "why": "The room was kept for a status that was not there, and nothing an app shows needs it."
      },
      "design": ["forms"]
    }
  ]
}
```
