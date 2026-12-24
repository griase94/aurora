# MoneyField never reads an amount that was not typed

- `MoneyField`, `AmountField` and `parseMoneyText` read some texts as another amount than the one
  on screen or on the clipboard. A text with two readings is now refused with its reason, or the
  field takes nothing and asks, with the readings as chips.
- Refused, where it was an amount (German marks; English is the same with the marks swapped):
  - a grouping mark after a zero: `0.250` was 250,00, `0.005` was 5,00, `00.500` was 500,00,
    `01.234` was 1.234,00, `0.250,00` was 250,00, `4,50 × 0.250` was 1.125,00;
  - a point after a leading zero: `01.50` was 1,50, `01.09` was 1,09;
  - pasted or posted groups that are not threes: `1.2,50` was 12,50, `1.25,00` was 125,00,
    `12.50,13` was 1.250,13;
  - pasted or posted: `0 250` was 250,00, `1250 000` was 1,25 million, `3 x 12 50` was 3.750,00,
    `1250²` was 12.502,00, `12½ €` was 2,00, `1,5 Mio. €` was 1,50, `7,5 % 250` was 7,50; a day or a
    month (`09/01/2026` was 0,00), a time or what looks like one (`12:30` was 0,40, `2:10` was 0,20)
    and a phone number (`089/123456` was 0,00).
- Asked, where numbers were joined, summed or worked out:
  - a number or a day beside the amount: `Rechnung 4711 250,00 €` was over 4,7 million,
    `2026-09-01 12,50` was 1.904,50, `4711: 250,00` was 18,84, `15.10 250,00` was 265,10,
    `250,- 47` was 203,00, `1€ 250,00 €` was 1.250,00, a table row `4711`, `250,00` was 4.961,00. A
    text of that kind that was taken with a note (`16.12. Bakery 12,50`) is asked too;
  - several amounts of a sentence, where one was taken: `Rent 250,00, power 80,00` was 80,00;
  - what may be a sum or not: a whole number before an amount with a dash or a slash (`4711 – 250,00`
    was 4.461,00, `119 / 1,19` was 120,19, `100 - 20,50` was 79,50), a column of `4711` over `250,00`
    (was 4.961,00), whole numbers beside words in a table. The result is one of the chips, also where
    it was right;
  - a gap: `12, 50` was 62,00, `1. 250 €` was 250,00, `12⁵⁰ €` was 1.250,00.
- An open question about a paste stands in the field's line over its own sentence and the server's, also
  after a leave, and the first submit stops at it once. A field that could not be sent without the answer
  (required and empty) waits for it.
- The `text` of a `MoneyField` and the `value` of an `AmountField` are read as a paste is: `12:30` handed
  in is no amount (was 0,40).
- Read differently: `12,-` where negatives are allowed is 12,00 (was −12,00), `10 / 3` is 3,33 (was
  13,00), `Total 250,00.` with its full stop is 250,00 (was 25.000,00). In a pasted table a column of whole numbers beside a column with cents is left out.
- An edit keeps the number: `1.234,00` with four backspaces is 123,00 (was 1,23), `1.234,50` without its
  comma is 123.450,00 (was 1,23), `1.234` without its 1 is 234,00 (was 0,23), and a `+` typed into
  `1.234,50` before its 4 adds 123 and 4,50 (was 1,23 and 4,50). A raised `²` typed into an amount is
  refused (`12²` was 122,00).
- With `calculate={false}` an amount pasted beside a number is refused (`250,00` after `12` was
  12.250,00).
- The amount fields of a list's money filter refuse `0.250` and `01.234` in German as well.
- `parseMoneyText` returns `minor: null`, the verdict `malformed`, the issue `moneyUnreadable` and the
  posted text in `raw` for a text that is refused or would be asked about. The verdict was `empty`,
  which is left for a text without a digit or a letter.
- Find: `grep -rnE "parseMoneyText|evaluateMoney" src`.
- Do: where a server action takes `minor === null` or `empty` for "no amount entered", show the field's
  error instead when the posted text is not blank. Amounts saved from the texts above are worth a look.
- Check: paste `Rechnung 4711 250,00 €` into an amount field and take the offered 250,00 €; post
  `0.250` with JavaScript off and see the form come back with its error.

```json aurora-entry
{
  "changes": [
    {
      "components": ["money-field", "smart-field"],
      "look": "same",
      "why": "What a text is read as changed, and when a submit waits for an answer; markup, classes and styles did not."
    }
  ]
}
```
