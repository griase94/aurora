# Choices with a description stand closer on a phone

- Under a coarse pointer a choice of a `RadioGroup` in the list layout is 44 px high, or as high as
  its text. Before, a choice with a description, or with a label of two lines, got the padding of a
  one-line choice on top: about 20 px more for each one. One-line choices in `sm` and `md`, and
  cards, are unchanged; in `lg` and `xl` a one-line choice is 44 px too, where it was a little more.
- Find: `grep -rn "<RadioGroup" src`.
- Do: nothing, unless an own rule sets `padding-block` on `[data-slot="radio-group-item"]` to take
  that room away: remove it.
- Check: a group with descriptions at 390 px.
