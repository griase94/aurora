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
- A field says in the form's own words what an empty press misses: `requiredMessage`, on `Field.Root`,
  `FieldGroup`, `MoneyField`, `AmountField`, `DateField`, `IbanField`, `EmailField` and `SmartField`. The same
  words stand in `gaps()`. Without it the shared sentence stays (`smartFieldMessages.required`). An `Input`, a
  `CheckboxRow` or a `RadioGroup` in no field takes `data-required-message`, a `Combobox` needs a field around it, and
  `PostcodeCity` has `fieldMessages`. Find: `grep -rn "setCustomValidity" src`. Do: where it only words an empty
  field, use the prop.
- An `ErrorSummary` row that leads to a group of controls puts focus on its first one, and opens a
  closed `<details>` around its field. `onJump` is the name of `onjump`; the old one still works.
- On a phone the rows of an `ErrorSummary` stand closer: a sentence that wraps has 6 px above and below
  instead of 10. Every row stays at least 44 px tall. There is no value that keeps the old distance.
- `FormGateLine gaps` takes `{ label, target }` too, and a name then puts focus on its field without
  `onJump` (`onjump` before; the old name still works). The type `FormGateLineCountProps` is a union now,
  no interface. Find: `grep -rn "extends FormGateLineCountProps" src`.
- The submit of a `FormFooter` without a `secondary` fills the footer while that is 40rem wide or
  narrower (`--au-page-width-form`): pinned, in the flow, in a dialog and in a panel on a wide screen. In a wider footer it is as
  wide as its label, at least 12rem, at the end. What is missing stands on a line of its own above it.
  Before, it followed the window: from 640 px on it was as wide as its label, at the start, with the
  reason beside it, under fields that fill the form.
  - Find: `grep -rn "<FormFooter" src`. Do: drop a width of your own that made the button fill the form.
  - Keep: `submitWidth="label"`. In a footer narrower than 28rem the submit fills it with this value too;
    there it stayed short on a wide screen, which was a fault. In a window under 640 px a footer of 28rem
    or more was filled before, and with this value it is not.
- What is missing above that submit is no wider than a form (40rem, `--au-page-width-form`): a long list wraps there,
  and its lines start on one edge.
- A `FormFooter` with a `secondary` keeps its two buttons on one line where they and what is missing do not fit
  beside each other (a form of 28rem in a wide window): what is missing has the line above them. Before, the second
  button fell onto a line of its own.
- A pinned `FormFooter` over a phone's tab bar comes down onto the bar with 16 px under its buttons, and clear of an
  action that stands out of the bar. Before, it kept its place and grew by the room the shell leaves above the bar:
  40 px of nothing under the buttons, and more on a phone with a home indicator. One that is further down the page
  than the window finds the bar when it comes in; before, it lay on top of it until the first scroll inside the form.
  - Find: `grep -rn "sticky-overhang" src`. Do: drop it, `--sticky-bottom` alone moves the footer now.
- In an `AppShell` whose page scrolls as a whole (the default) a pinned `FormFooter` sits on the shell's bottom bar.
  Before, the bar covered its buttons until the end of the form.
- A form that is reset in the first seconds after the page has loaded puts every field back to its start. Before, a smart
  field could stay empty: it took the input the browser had just emptied for an edit.
- `FormFooter` takes `ref`, `class` and every other attribute.
- A `FormFooter` in the flow of a form (a direct child of `form-rows` or of a `Fieldset`) stands 28 px under the last
  field on a phone and 32 from 768 px on; it stood 40 and 44, twice as far as two fields from each other. A pinned one is
  as it was, and so is one in another parent: it brings 24 px on top of the parent's gap.
  - Find: `grep -rn "<FormFooter" src`, and look at the forms that space their rows with a `gap` of their own. Do:
    `class="mt-3"` there gives the same distance.
  - Keep: `class="mt-6"`.
- Check: the form with the most kinds of fields, sent empty.

```json aurora-entry
{
  "changes": [
    {
      "components": ["FormFooter"],
      "look": "changed",
      "was": "In a window from 640px on a submit without a second button was as wide as its label, at the start, with the reason beside it.",
      "now": "It fills the footer up to 40rem, and in a wider one it stands at the end, at least 12rem wide. What is missing stands on a line of its own above it.",
      "why": "Every control of a stacked form ends on the same line.",
      "keep": {
        "prop": {
          "component": "FormFooter",
          "name": "submitWidth",
          "value": "label",
          "unless": ["secondary", "submitWidth"]
        }
      },
      "design": ["forms"]
    },
    {
      "components": ["FormFooter", "field-group"],
      "look": "changed",
      "was": "A submit in the flow of a form stood 40px under the last field on a phone, twice as far as two fields.",
      "now": "It stands 28px under it, and 32px from 768px on.",
      "why": "One step more than between two fields is enough to set the button apart.",
      "keep": {
        "prop": {
          "component": "FormFooter",
          "name": "class",
          "value": "mt-6",
          "unless": ["class", "sticky"]
        }
      },
      "design": ["forms"]
    },
    {
      "components": ["FormFooter"],
      "look": "changed",
      "was": "With a second button and a gap to name, a footer of 28rem broke the two buttons onto two lines. Over a tab bar a pinned footer had 40px of empty room under its buttons, and in an AppShell the bar covered them.",
      "now": "The two buttons share a line and what is missing stands above them. A pinned footer sits on the bar with 16px under its buttons.",
      "why": "Both were faults of the layout.",
      "keep": {
        "none": "defect",
        "why": "The broken row and the empty strip were never meant."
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
      "components": ["sticky-action-bar"],
      "look": "same",
      "why": "The helper of a pinned FormFooter lives in its folder. The bar itself did not change."
    },
    {
      "components": ["combobox", "form-footer", "gate-line", "smart-field"],
      "look": "same",
      "why": "They name their gaps, take a target for each and lead to it. No class or style changed."
    }
  ]
}
```
