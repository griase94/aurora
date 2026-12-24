# The connection pill fades away, InlineConfirm answers a press, a warning's way back is a button

- `ConnectionStatus` fades in, turns in place when the connection returns, and fades away. Under a
  pointer its edge deepens and its fill stays, unless the app sets `--conn-offline-hover`.
- `InlineConfirm` shrinks a little while it is pressed. With `reserveArmedWidth` the new label
  fades in.
- `ConfirmDialog` with `severity="warn"` and no `confirmVariant`: the way back is a `secondary`
  button beside the tinted act. Beside a filled act it stays bare text.
- Find: `grep -rnE "conn-offline-hover|severity=\"warn\"|<InlineConfirm" src`.
- Decide: `--conn-offline-hover` with a deeper fill needs the text on it measured again; the tone's
  own 20 % took it under 4.5:1 in Light.
- Check: screenshot tests with a warning dialog in them.

```json aurora-entry
{
  "changes": [
    {
      "components": ["connection-status"],
      "look": "changed",
      "was": "The pill blurred in, and two seconds after the connection was back it was gone at once.",
      "now": "It fades in, turns in place and fades away.",
      "keep": {
        "none": "defect",
        "why": "The all-clear vanished while people were still reading it."
      },
      "design": ["status", "motion"]
    },
    {
      "components": ["connection-status"],
      "look": "changed",
      "was": "Under a pointer the offline pill took a deeper fill.",
      "now": "The fill stays and the edge deepens.",
      "keep": {
        "none": "accessibility",
        "why": "On the deeper fill the text was 4.37:1 in Light, under the 4.5:1 it needs."
      },
      "story": "components-status-identity-connectionstatus--states",
      "design": ["status"]
    },
    {
      "components": ["inline-confirm"],
      "look": "changed",
      "was": "The button did not move under a press.",
      "now": "It shrinks to .98, as every button does.",
      "keep": {
        "none": "defect",
        "why": "It was the only button that did not answer a press."
      },
      "design": ["buttons", "motion"]
    },
    {
      "components": ["inline-confirm"],
      "look": "changed",
      "was": "With `reserveArmedWidth` the label switched at once.",
      "now": "The new label fades in.",
      "keep": {
        "css": "[data-slot=\"inline-confirm-label-stack\"] { --dur-fast: 0ms; }"
      },
      "design": ["motion"]
    },
    {
      "components": ["ConfirmDialog"],
      "look": "changed",
      "was": "Beside the tinted act of a warning the way back was bare text.",
      "now": "It is a `secondary` button.",
      "keep": {
        "none": "defect",
        "why": "The answer that loses something was the only one that looked like a button."
      },
      "design": ["buttons", "overlays"]
    },
    {
      "components": ["callout", "studio-looks"],
      "look": "same",
      "why": "A second place for the icon exists for comparison only; the shipped one is where it was."
    }
  ]
}
```
