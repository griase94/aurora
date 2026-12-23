# A form's gaps lead to every kind of field

- `FormFooter missing` takes `{ label, target }` beside plain labels. The target is an id or a CSS
  selector, so a press now reaches a `MoneyField`, `DateField`, `EmailField` or `IbanField`, which
  cannot carry `data-missing="true"`. Plain labels and the marker work as before.
- In a form with a smart field, a press on the gated submit now shows every gap's sentence under
  its field, as a refused submit does. Before, focus moved and the fields stayed quiet.
- `smartSubmitGuard(form).gaps()` lists native controls too, in document order, with `key`,
  `message` and `target` beside `label` and `jump`. A control without an id is given one.
  Find: `grep -rn "gaps()" src`. Do: where the app adds its native gaps by hand, drop them, or they
  stand in the list twice.
- `subscribe(cb)` hands `cb` what the press came to: `"blocked"`, `"soft-stopped"`, `"passed"`, or
  `"lapsed"` for an edit that lifted a hold. A list fed by it skips `"lapsed"`.
- A press on a gated `FormFooter` whose `missing` turns out empty at the press (a list fed by the guard,
  everything filled in since) now sends the form; before, that press was lost.
- A native control named by its Field or by an `aria-label` alone has that name in `gaps()`.
- An `ErrorSummary` row that leads to a group of controls puts focus on its first one, and opens a
  closed `<details>` around its field. `onJump` is the name of `onjump`; the old one still works.
- On a phone the rows of an `ErrorSummary` stand closer: a sentence that wraps has 6 px above and below
  instead of 10. Every row stays at least 44 px tall. There is no value that keeps the old distance.
- `FormGateLine gaps` takes `{ label, target }` too, and a name then puts focus on its field without
  `onJump` (`onjump` before; the old name still works). The type `FormGateLineCountProps` is a union now,
  no interface. Find: `grep -rn "extends FormGateLineCountProps" src`.
- The submit of a `FormFooter` without a `secondary` is as wide as the form while the form is narrower
  than 28rem, and stands beside its reason from there up. Before, it followed the window (640 px), so it
  stayed short in a narrow panel or dialog on a wide screen.
- `FormFooter` takes `ref`, `class` and every other attribute. `class="mt-0"` drops its own distance
  of 24 px in a form that spaces its rows with `gap`.
- Check: the form with the most kinds of fields, sent empty.

```json aurora-entry
{
  "changes": [
    {
      "components": ["FormFooter"],
      "look": "changed",
      "was": "A submit without a second button was as wide as the form only while the window was narrower than 640px.",
      "now": "It is as wide as the form while the form itself is narrower than 28rem, in a panel on a wide screen too.",
      "keep": {
        "none": "defect",
        "why": "In a narrow panel or dialog on a wide screen the submit stayed short."
      },
      "design": ["forms"]
    },
    {
      "components": ["field-messages"],
      "look": "changed",
      "was": "Under a finger a sentence that wraps in an ErrorSummary had 10px above and below.",
      "now": "It has 6px, and every row stays at least 44px high.",
      "keep": {
        "manual": "In a stylesheet of the app, outside its layers: @media (pointer: coarse) { [data-slot=\"error-summary-link\"] { padding-block: 0.625rem; } }"
      },
      "design": ["forms"]
    },
    {
      "components": ["combobox", "form-footer", "gate-line", "smart-field"],
      "look": "same",
      "why": "They name their gaps, take a target for each and lead to it. No class or style changed."
    }
  ]
}
```
