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
- An `ErrorSummary` row that leads to a group of controls puts focus on its first one.
- Check: the form with the most kinds of fields, sent empty.
