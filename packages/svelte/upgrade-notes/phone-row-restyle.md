# A page with Aurora's styles restyles less when something on it changes

- In Chromium, four rules for compact phone rows could make every element that came or went
  anywhere on a page restyle the whole page, at any width and also on a page without a list.
  Eight rules of the page frame did the same to everything in an `AppShell`'s column. They now
  name what they style, or find it without `:has()`. Nothing looks different.

```json aurora-entry
{
  "silent": true,
  "changes": [
    {
      "components": ["styles"],
      "look": "same",
      "why": "Four rules of the compact phone row ask for the row's body in their path instead of with :has(): the same rows, the same values."
    },
    {
      "components": ["_shared"],
      "look": "same",
      "why": "The page column's rules name the app frame's bar and main, its only two children, instead of every child: the same elements, the same values."
    }
  ]
}
```
