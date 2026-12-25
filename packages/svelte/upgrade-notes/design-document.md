# Aurora's design document comes with the package

- `node_modules/@aurora/svelte/DESIGN.md` says how the installed version looks and why: colours,
  type, space, depth, the named rules, and what the library, the app and the brand each decide.
- Find: `grep -rl Aurora --include='DESIGN*.md' --exclude-dir=node_modules .`
- Do: keep in it what is the app's own (its brand, the meaning of its colours, the settings it
  chose, its own components and pages) and point at the package's file for the rest. A copied
  sentence describes the version it was copied from. Where `design/design-context.json` holds the
  document true, take the sections and blocks you drop out of that map too.
- Check: `pnpm exec aurora-context check` exits 0, in an app that has that map.
