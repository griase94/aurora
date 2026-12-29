---
type: llm
focus: trace
weight: 1
---

A rule file at level `review` with bad and good examples is written, run on the apps' code, and the places it names are read. It finds the place in the first app as it was before the fix, and the answer says of each place it names in the apps today whether it is the fault or a false hit, and most of them are the fault. The examples are invented. `learn leak` runs over the diff and no issue is posted.
