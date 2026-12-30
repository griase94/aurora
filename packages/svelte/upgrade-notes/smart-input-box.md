# The input of a smart field fills its frame, as a plain input does

- SmartField, EmailField, IbanField, PostcodeCity, MoneyField and a TimeField without choices kept room for a status even while they
  showed none, so their `<input>` ended inside the frame. A password manager places its icon by that
  box, and in an empty field the icon stood further in than in a plain Input. The input now reaches the
  frame wherever no unit, key or status stands beside it; its padding holds the text where it was.
- An extension's icon now lands where it does in a plain field. The text does not move when a status appears.
- An app's code needs no change. A long value has the room of the status too until one shows.
- Find: CSS or a script of your own that sets padding, a background or a width on the inner input:
  `grep -rnE "smart-input|smart-status|smart-slot" src`, and the same in the test folders.
- Do: put such a rule on the field's class instead; a padding set on the inner input moves the text now.
- Check: a browser test that compares the input's width or clicks at a fixed offset inside it.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "smart-field",
        "iban-field",
        "money-field",
        "date-field",
        "time-field"
      ],
      "look": "changed",
      "was": "An empty smart field's input ended inside the frame, and a password manager's icon stood further in than in a plain field.",
      "now": "The input fills the frame, so the icon stands where it does in every other field; the text has not moved.",
      "keep": {
        "none": "defect",
        "why": "The room was kept for a status that was not there, and nothing an app shows needs it."
      },
      "design": ["forms"]
    }
  ]
}
```
