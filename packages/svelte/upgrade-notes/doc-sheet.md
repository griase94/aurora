# DocSheet follows the text size and can name its heading

- A preview grows slightly: the eyebrow is 12px instead of 10px and no longer in capitals, the
  subtitle 12px. Type and padding follow the browser's text size, and the sides are tighter
  on a phone.
- The sheet has one edge, a fine ring with a soft shadow. The darker border is gone.
- Find: `grep -rn "<DocSheet" src`.
- Do: pass `headingLevel` where the title belongs in the page's outline. Without it the title
  stays a paragraph.
- Check: a print stylesheet that hid the sheet's shadow now prints without a frame. Give it a
  border there if the paper needs one.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "doc-sheet"
      ],
      "look": "changed",
      "was": "The sheet had a grey border, 34px of padding at the sides, and a small eyebrow in bold capitals.",
      "now": "It has a fine ring, less padding on a phone, and an eyebrow and a subtitle of 12px as written.",
      "keep": {
        "css": [
          ".doc-sheet[data-slot=\"doc-sheet\"][data-paper] { --au-elev-1: var(--au-elev-1-drop); border: 1px solid var(--dp-line2); padding: 1.875rem 2.125rem 1.625rem; }",
          ".doc-sheet[data-slot=\"doc-sheet\"] > * { --au-elev-1: var(--au-elev-1-lip), inset 0 0 0 1px var(--au-edge-hairline), var(--au-elev-1-surface), var(--au-elev-1-drop); }",
          ".doc-sheet[data-slot=\"doc-sheet\"] > .doc-eyebrow { font-size: 0.625rem; font-weight: 700; line-height: inherit; letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 0.625rem; }",
          ".doc-sheet[data-slot=\"doc-sheet\"] > .doc-subtitle { font-size: 0.71875rem; }"
        ]
      },
      "design": [
        "elevation",
        "type"
      ]
    }
  ]
}
```
