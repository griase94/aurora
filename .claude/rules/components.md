---
paths:
  - "packages/svelte/src/lib/components/**"
  - "scripts/aurora-entries.mjs"
---

You are in a component or in the table of public entries. Open the skill `building-components` now, before
the next edit; it holds the list of what changes together.

One change a caller can see is all of these files, written by you in this change. One new prop is such a
change, and so is "just this component", which only keeps other components out of it:

1. the component and its unit test
2. its Handbook page (`*.mdx`) and a story
3. its Atlas specimen (`*.showcase.svelte`), so that the new value can be seen
4. the Changelog line for the pull request, and an upgrade note with its `aurora-entry` block when
   `node scripts/ci/look-check.mjs`, run after the commit, names the component; expect it for a new prop
   (`"look": "same"` and why, when nothing looks different)

They need no install and no browser. Write them before you check anything; a list of them under "not done"
is unfinished work. A step with nothing to do gets its reason in the pull request. A new part or family has
more files: steps 2 and 7 of the skill.

A behaviour with a range (a delay, a lifetime, a density, a threshold) takes named values plus a custom
one, per app and per use, never a bare number.

Done is: `pnpm verify --browser`, one whole run on the final commit, ends with `verify: all … green` and no
`not run:`.
