# An email address in a facts table breaks after its "@"

- In `FactsTable`, a value with `variant: "email"` that needs two lines breaks after the "@", and its domain goes to the next line whole. It used to break before the last dot that fitted, which could leave ".org" alone on a line. Only a domain wider than the line still breaks, before a dot.
- An address reads from left to right in a right-to-left page too.
- Nothing to do in an app.

```json aurora-entry
{
  "changes": [
    {
      "components": ["facts-table"],
      "look": "changed",
      "was": "An address that needed two lines could break inside its domain and leave its ending alone on a line.",
      "now": "It breaks after the \"@\", and the domain stays whole where it fits on a line.",
      "keep": {
        "none": "defect",
        "why": "The break stood inside the domain although the domain fits on a line of its own."
      }
    }
  ]
}
```
