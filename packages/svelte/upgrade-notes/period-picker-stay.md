# PeriodPicker keeps the page's period when the person stays

- With `getHref`, a page that asks before it is left (unsaved input) and is not left: the control
  goes back to the period of the page. Before, it kept the name of the period that was asked for. A person who leaves sees
  the old period too, until the new page is there.
- Find: `grep -rnE "<PeriodPicker" src`.
- Do: nothing.
- Check: a page with unsaved input, a step of the picker, and "Stay" in the browser's question.

```json aurora-entry
{
  "changes": [
    {
      "components": ["period-picker"],
      "look": "same",
      "why": "Only the period it names after a stopped navigation changed."
    }
  ]
}
```
