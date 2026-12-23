# Budget raises

One file per pull request that grows past a size budget: `<slug>.json` (slug: `a-z`, `0-9` and
`-`). A budget is its base number plus the sum of the raises that name it, so two pull
requests that raise the same budget each add a file and never edit the same line.

```json
{
  "why": "The Dialog gains its drag handle and the shared close guard.",
  "entries": { "dialog": 640, "locales--de": 120 },
  "atlas": { "cssShare": 300 }
}
```

- `why`: the reason, not empty. The pull request's text repeats it.
- `entries`: bytes per public entry, keyed by the name of its base file in
  `apps/docs/kit-entry-budgets/` without `.json`. An entry with no base file is an error.
  `node scripts/kit-entry-size.mjs --raise <slug> --why "<reason>"` writes this part for every
  entry over its budget (measured plus 5 %, minus the budget without this file).
- `atlas`: bytes per Atlas budget of `apps/docs/scripts/check-atlas-budgets.mjs`: `js` (initial
  JS), `cssShare` (Atlas's CSS share) and `singleShare` (the single file's share).
- At least one of `entries` and `atlas`; every number a positive whole number of bytes; no
  other key.

Folding raises into the base numbers is a pull request of its own. `scripts/budget-raises.mjs`
reads these files; `tests/unit/kit-entry-budgets.test.ts` fails a malformed one.
