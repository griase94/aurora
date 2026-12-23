# Toast lifetimes have names

- `duration` on a toast also takes `"short"`, `"long"` and `"off"`; numbers still work. An app
  that sets nothing keeps every lifetime. `toastLifetimes` on `AuroraRoot` sets them once for
  the app and per tone.
- Find: `grep -rnE "FEEDBACK_TOAST_MS|toast.*duration|duration:.*(Infinity|[0-9]_?000)" src`.
- Do: replace the app's lifetime constant (12 s) with `duration: "long"`, and
  `duration: Infinity` with `"off"`. A lifetime repeated for a whole tone moves to
  `toastLifetimes.tone`.
- `duration: 0`, a negative number and `NaN` are ignored now, with a warning in development.
- Check: a failure of the person's own input closes itself or stands at the field; only a
  failure they must know about stays until closed.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "toast"
      ],
      "look": "same",
      "why": "The lifetimes got names and one setting for the app; each tone keeps the time it had, and markup, classes and styles are untouched."
    }
  ]
}
```
