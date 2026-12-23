# A DateField with `size="row"` takes the row height of its scope

- It takes `--au-control-h-row`, as every other control in a toolbar does, in both engines:
  32 px in a compact scope. It was 40 px from `md` whatever stood beside it, and 44 px below
  `md` also with a mouse; now it is 40 there and 44 under a finger.
- Find: `grep -rn "<DateField" src | grep 'size="row"'`.
- Check: a toolbar with one, on a phone and in a compact table. A height of your own that made
  up for the difference can go.
