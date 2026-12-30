# MoneyField can take the amount beside a number, and ask about a cut group; the pill of a question stands free

- `MoneyField` and `AmountField` have two new props. Both defaults are what the fields do today.
  - `pasteBeside`: a paste with other numbers beside its one amount (`Invoice 4711 250.00`). `ask` (default) offers
    the amount as a chip; `take` takes it and says in the line what it left out, where every other number is a date or
    a reference (`Invoice 4711`, `invoice no. 12`, `#12`). Everything else (`48.90 of which 7.81`, `Room 214 $80.00`,
    `3 x 12.50`) is asked about either way.
  - `groupCut`: a grouped amount cut by a deletion (`1,234.00` without its last four characters). `digits` (default)
    keeps the digits (`123`); `ask` leaves the text (`1,23`) and offers 123.00 and 1.23 as chips. Until one is taken
    there is no amount, and a submit waits. The bound `text` and a post past the submit guard then say `1,23?`: a
    field seeded with it asks again, and on the server `parseMoneyText` gives no amount for it (`minor: null`), as
    for `1,234` in German.
- Decide: `pasteBeside="take"` in a form people fill from invoices or statements all day. A server action that reads the
  same field with `parseMoneyText` then passes `moneyConfig({ pasteBeside: "take" })`.
- A pasted `Invoice 4711 €250.00` offers 250.00 alone. It offered 4711 as well: a currency belongs to the number it
  touches now.
- Brackets around an amount and its currency are a minus in a text too: `Refund (250.00 €)` is -250.00 with
  `allowNegative`, and 250.00 with a word about the minus without it. It was refused. A server action that reads such
  a text finds the lost minus in the `notes` of `parseMoneyText` (`moneySignDropped`).
- A disabled `MoneyField` that holds a text with two readings (`1,234` in German) no longer shows chips nobody can press.
- The pill of a question and of a suggestion under a smart field ("Did you mean [€250.00]?") is drawn anew, for amounts,
  dates, e-mail addresses and towns. It began at the edge of the field's focus ring and had more air below than above.
  Now it is 20 px high and stands about 4 px under the ring, never nearer to what follows. In the question of an amount, a
  date or an e-mail address a word's space stands before it and before the mark after it.
- On a touch screen the rows of a question or of suggestions that wraps stand further apart, so that each pill has
  its own 44 px. One row stays where it was.
- The words before the days a date asks about (`Did you mean: [Fri 2 Oct]`) are as large as the days, 13 px instead of 12,
  and stand on their baseline.
- Over the ready periods of a `DateRangeField` it stands nearer to its field than to them.
- In a form nothing under the field moves by it. Outside one the row of a question is 1 px higher.
- Find: `grep -rnE "<(MoneyField|AmountField)|parseMoneyText|smart-chip|money-(ask|chip)" src tests`.
- Check: styles of your own that reach `.smart-chip` or `.money-ask`.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "money-field",
        "smart-field",
        "date-field",
        "date-range-field",
        "field-group",
        "postcode-city"
      ],
      "look": "changed",
      "was": "The pill of a question began at the edge of the field's focus ring, with more air below than above; the mark after it touched it, the word before it stood 6 px away.",
      "now": "The pill is 20 px high and stands about 4 px under the focus ring, never nearer to what follows; its words and its mark stand 4 px from it. A finger's 44 px start at the frame and no longer reach over the field; wrapped rows of pills stand 44 px apart under a finger.",
      "why": "The pill touched the ring and took taps from the field.",
      "keep": {
        "none": "defect",
        "why": "The pill touched the focus ring of its field, and its target lay over the field's lower edge."
      },
      "story": "components-fields-moneyfield--paste-beside",
      "design": ["fields"]
    },
    {
      "components": ["hero-field"],
      "look": "same",
      "why": "AmountField hands two new props on to MoneyField."
    }
  ]
}
```
