# A page with Aurora's styles no longer restyles itself for every change

- In Chromium, four rules for compact phone rows could make every element that came or went
  anywhere on a page restyle the whole page, at any width and also on a page without a list. They
  now find their row without `:has()`. Rows look the same.

```json aurora-entry
{
  "silent": true,
  "changes": [
    {
      "components": ["styles"],
      "look": "same",
      "why": "Four rules of the compact phone row ask for the row's body in their path instead of with :has(): the same rows, the same values."
    }
  ]
}
```
