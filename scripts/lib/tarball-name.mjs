/**
 * The file name `pnpm pack` gives a package's tarball. On its own, with no
 * import: the agent index's generator reads it too, and that module is also
 * loaded by tests in a browser-like environment, where a module that resolves
 * paths from `import.meta.url` cannot load.
 */
export function tarballName(
  /** @type {string} */ name,
  /** @type {string} */ version,
) {
  return `${name.replace(/^@/, "").replace("/", "-")}-${version}.tgz`;
}
