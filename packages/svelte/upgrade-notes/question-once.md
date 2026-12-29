# A quick tap beside a dialog asks its question once

- A dialog that asks before typed input is lost could open its question again right after "Keep editing", if both taps, the one beside the dialog and the answer, were shorter than about 10 ms or fell on a busy page. The second answer held; nothing typed was lost. It asks once now. The same holds for a sheet and a popover that open something as they are asked to close.
- Find: nothing to look for in the app. In browser tests, a toast looked for across the page: `grep -rn "getByText" tests`. When a toast comes while a modal is open or has just closed, its words stand in the page a second time for a moment, to be read aloud.
- Do: look inside the Toaster, `page.locator('[data-slot="toaster"]').getByText("Saved")`.
- Check: a browser test that answers such a question twice after `touchscreen.tap`, to get past the second one: answer it once.

```json aurora-entry
{
  "changes": [
    {
      "components": ["overlay"],
      "look": "same",
      "why": "Only which press counts as one beside an open surface."
    }
  ]
}
```
