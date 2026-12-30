# The icon package's version 1.97.0 is left out

- `@lucide/svelte` 1.97.0 ships its files in another folder than its own `exports` name, so no icon
  import resolves and a build stops with "Failed to resolve import `@lucide/svelte/icons/…`". The
  peer range asks for a version before or after it. Aurora's components are unchanged.
- Find: `grep -n "@lucide/svelte@1.97.0" pnpm-lock.yaml`; with npm `npm ls @lucide/svelte`, with
  yarn `yarn why @lucide/svelte`.
- Do, where it names 1.97.0: write `"@lucide/svelte": "^1.16.0 <1.97.0 || ^1.97.1"` in the app's
  `package.json` and install again. A repaired 1.97.1 or a later version
  is taken as soon as it is out. An app whose lockfile names another version stays as it is until
  somebody updates the package.
- Check: `pnpm install` (or `npm install`) names no unmet peer, and the build finds the icons.
