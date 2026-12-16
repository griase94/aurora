// The registries' glob keys (registry.ts, registry-eager.ts): Vite keys the
// files of virtual:atlas-specimens by their path relative to the Atlas root
// (plugins/atlas-specimens.ts), and the index names them by repo path. Apart from the registries so a unit test can hold
// the two against each other without Atlas's virtual modules.

/** From this folder up to the repository (apps/docs/src/lib/kit/showcase, app#663). */
export const TO_REPO = "../../../../../../";

/** The glob's key of an entry file: relative to this folder. */
export function globKey(file: string): string {
  return TO_REPO + file;
}

/** The repo path of a glob key: the inverse of `globKey`. */
export function keyFile(key: string): string {
  return key.startsWith(TO_REPO) ? key.slice(TO_REPO.length) : key;
}
