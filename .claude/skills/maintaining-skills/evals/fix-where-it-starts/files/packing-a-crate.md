---
name: packing-a-crate
description: Packs a crate for shipping and checks it. Use when a crate's contents changed and it has to go out.
---

# Packing a crate

A crate ships as the archive `out/crate.tar`. The check reads that archive, never the folder
it was packed from.

## Steps

1. Change the contents under `contents/`.
2. Run the unit tests of the packing rules.
3. Check the archive against the shipping rules.

## Check your work

```sh
crate test            # the packing rules
crate check           # the archive against the shipping rules
crate pack            # writes out/crate.tar
```

All three exit 0.
