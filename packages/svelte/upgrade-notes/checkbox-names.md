# Checkbox: `class` is the whole control

- `class` on a Checkbox styles the whole control now, as on every other component; before, it
  styled the drawn box. The box takes `boxProps={{ class }}`, the element around the words
  `labelProps={{ class }}`. `labelClass` and `contentClass` still work and warn in development.
- Find: `grep -rnE "<Checkbox( |$)" src`, and in tests and scripts
  `grep -rnE "labelClass|contentClass" src`.
- Do: `pnpm exec aurora-codemods --rule choice-controls --write src`, once, before anyone writes a
  `class` for the whole control. It moves `class` first, then the two old names, and lists what it
  leaves: tags with a spread, and tags with an old and a new name. A wrapper of your own that
  passes `class` on to a Checkbox needs a look by hand.
- Do: keep the comment `aurora-codemods choice-controls/checkbox` where the codemod writes it. It
  tells a later run that `class` in that file is the new one. A file written after the change gets
  the same line, or leave this rule out of later runs.
- Check: the size and the margins of every Checkbox that had a `class`. New beside the names:
  `invalid`, `description` and the sizes `lg` and `xl`.
