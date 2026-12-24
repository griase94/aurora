# MoneyField never reads an amount that was not typed

- `MoneyField`, `AmountField` and `parseMoneyText` read some texts as another amount than the one
  on screen or on the clipboard. Such a text is now refused with its reason, or the field asks and
  offers the readings. Every text with one clear reading reads as before.
- Refused where it was an amount before (German marks; English is the same with the marks swapped):
  - a grouping mark after a zero: `0.250` was 250,00, `0.005` was 5,00, `00.500` was 500,00,
    `01.234` was 1.234,00, `0.250,00` was 250,00, `4,50 × 0.250` was 1.125,00;
  - a point after a leading zero: `01.50` was 1,50, `01.09` was 1,09;
  - groups that are not threes: `1.2,50` was 12,50, `1.25,00` was 125,00, `12.50,13` was 1.250,13;
  - pasted: `0 250` was 250,00, `1250 000` was 1.250.000,00, `3 x 12 50` was 3.750,00, `1250²` was
    12.502,00, `12½ €` was 2,00, a date (`09/01/2026` was 0,00), a time (`12:30` was 0,40), a phone
    number (`089/123456` was 0,00).
- Asked with the amount as the answer, where numbers were joined or summed before:
  `01.09.2026 250,00` was 1.092.026.250,00, `Rechnung 4711 250,00 €` was 4.711.250,00,
  `2026-09-01 12,50` was 1.904,50, `4711 -250,00` was 4.461,00, a row `4711`, `250,00` was 4.961,00,
  `1€ 250,00 €` was 1.250,00, `12⁵⁰ €` was 1.250,00. A text with another number beside the one amount
  (`01.09.2026 Bakery 12,50`) was taken with a note and is asked too.
- Read differently: `12,-` where negatives are allowed is 12,00 (was −12,00), `10 / 3` is 3,33 (was
  13,00).
- An edit keeps the number: `1.234,00` with four backspaces is 123,00 (was 1,23), `1.234,50` without its
  comma is 123.450,00 (was 1,23), `1.234` without its 1 is 234,00 (was 0,23). A raised `²` typed
  into an amount is refused (`12²` was 122,00).
- The amount fields of a list's money filter refuse `0.250` and `01.234` as well.
- `parseMoneyText` returns `minor: null`, the verdict `malformed`, the issue `moneyUnreadable` and the
  posted text in `raw` for a text that is refused or would be asked about. The verdict was `empty`.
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
      "why": "Only what a text is read as changed; markup, classes and styles did not."
    }
  ]
}
```
