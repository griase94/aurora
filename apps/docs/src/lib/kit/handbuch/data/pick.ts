type Glob = Record<string, { default?: unknown }>;

/**
 * The one dataset a glob matched, or null when `kit:gen` has not run (see
 * ../generated.ts for why the datasets are read through `import.meta.glob`).
 */
export function pick<T>(hit: Glob): T | null {
  const mod = Object.values(hit)[0];
  return mod ? ((mod.default ?? mod) as T) : null;
}
