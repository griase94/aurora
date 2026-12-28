# A quick tap beside a dialog asks its question once

- A dialog that asks before typed input is lost opened its question again after "Keep editing", if the finger had touched the page beside it for less than 10 ms or the page was busy at that moment. The second answer held; nothing typed was lost. It asks once now. The same holds for a sheet and a popover that open something as they are asked to close.
- Find: nothing to look for.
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
