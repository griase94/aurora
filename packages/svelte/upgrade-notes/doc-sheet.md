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
