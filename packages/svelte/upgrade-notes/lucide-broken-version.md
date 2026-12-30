# One version of the icon package is left out, because its icons cannot be imported

- `@lucide/svelte` published a version that ships its files in another folder than its own `exports`
  name. No icon import resolves, and a build stops with "Failed to resolve import
  `@lucide/svelte/icons/…`". The peer range leaves out exactly that version. Aurora's components are
  unchanged.
- Find the version an app has, by its package manager:

  ```sh
  grep -n "@lucide/svelte@1.97.0" pnpm-lock.yaml
  npm ls @lucide/svelte
  yarn why @lucide/svelte
  ```

- Do, in every app that lists the package itself: give it the same range and install again. A plain
  caret range takes the broken version at the next update; a lockfile that names another one keeps
  the app safe until then.

  ```json
  "@lucide/svelte": "^1.16.0 <1.97.0 || ^1.97.1"
  ```

- Check: the install names no unmet peer, and the build finds the icons.
