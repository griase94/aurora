---
paths:
  - "**/*.svelte"
---

<!-- Written by aurora-skills; the next install replaces it. -->

For screens that use Aurora (`@aurora/svelte`); a file in a package without it is not meant. Open the skill `aurora-building-screens` now, before the next
edit, also for a small change; it leads to the page about lists, forms, dialogs or pinned bars.

- Take what exists: `pnpm exec aurora-skills choose <words>` names the part, `component <Name>` prints its
  card. No own button, field, dialog, table or list.
- A search, filter, sort or page of a list lives in the address, through Aurora's list query, never through
  `URLSearchParams` by hand.
- What Aurora lacks, does wrong or sets to a default that looks wrong to the person is a gap, also when it
  works as designed: open `aurora-reporting-gaps` and write the record first, then build the way round it.
  That skill says who allows an issue to be filed.
- The wish goes against one of Aurora's rules? Say which rule and why, then do what the person decides. Where
  `check-screen` reports it, put `aurora-check-ignore <id>: <what they decided>` in a comment on the line
  before; where it does not, a plain comment says what they decided. No answer yet: keep to the rule and say so.
- Asked how a screen looks: `aurora-reviewing-screens`.

Done is: `pnpm exec aurora-skills check-screen <changed files>` is clean, and the app's own checks are green.
