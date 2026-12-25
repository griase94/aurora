# Filter pills take their height from the pointer, not from the window's width

- FilterChips, TogglePill and FacetTrigger: the pill one sees is 34px tall under a finger and 30px under
  a mouse, at every width. Before, a tablet got the mouse's 30px and a narrow window with a mouse the
  finger's 34px. The target around it stays as it was: 44px under a
  finger, 40px under a mouse.
- Find: `grep -rnE "<(FilterChips|TogglePill|FacetTrigger|FacetRail)" src`.
- Do: nothing.
- Check: a list's filters on a tablet.

```json aurora-entry
{
  "changes": [
    {
      "components": ["FilterChips", "list-query", "pill-class"],
      "look": "changed",
      "was": "A filter pill was 34px tall in a window under 48rem and 30px in a wider one.",
      "now": "It is 34px under a finger and 30px under a mouse, whatever the window's width.",
      "keep": {
        "none": "defect",
        "why": "A tablet is touched like a phone, so its pills get the phone's height."
      },
      "story": "components-choice-filterchips--multiple",
      "design": ["lists"]
    }
  ]
}
```
