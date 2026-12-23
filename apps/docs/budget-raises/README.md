# Budget raises

One file per pull request that grows past a size budget: `<slug>.json` (slug: `a-z`, `0-9` and
`-`). A budget is its base number plus the sum of the raises that name it, so two pull
requests that raise the same budget each add a file and never edit the same line.

```json
{
  "why": "The Dialog gains its drag handle and the shared close guard.",
  "entries": { "dialog": 640, "locales--de": 120 }
}
```

- `why`: the reason, not empty. The pull request's text repeats it.
- `entries`: bytes per public entry, keyed by the name of its base file in
  `apps/docs/kit-entry-budgets/` without `.json`. An entry with no base file is an error.
  `node scripts/kit-entry-size.mjs --raise <slug> --why "<reason>"` writes this part for every
  entry over its budget (measured plus 5 %, minus the budget without this file).
- `atlas`: no longer counted; do not add one. Atlas's and the Handbook's growing budgets are a
  baseline in `apps/docs/site-budgets.json` plus 10 % room (`apps/docs/scripts/site-budgets.mjs`),
  so a pull request that adds pages needs no raise. Files written before that may still carry
  the part (`js`, `cssShare`, `singleShare`); it is read, checked and listed as not counted,
  and removed once the pull requests that carry it have landed.
- At least one of `entries` and `atlas`; every number a positive whole number of bytes; no
  other key.

Folding raises into the base numbers is a pull request of its own. `scripts/budget-raises.mjs`
reads these files; `tests/unit/kit-entry-budgets.test.ts` fails a malformed one.
