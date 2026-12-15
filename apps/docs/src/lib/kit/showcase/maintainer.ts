// The maintainer half of the heavy meta: each
// target's callers and its git history, from kit:gen's changelog, usage and
// callers files. Internal builds only: the public build never imports this
// file (atlas-config.ts `publicStubs` swaps in maintainer-public.ts), so the
// history chunk is not in the public bundle at all.
import { REGISTER } from "./meta";

const GENERATED = import.meta.glob(
  [
    "../generated/kit-changelog.json",
    "../generated/kit-usage.json",
    "../generated/kit-callers.json",
  ],
  { eager: true, import: "default" },
);
function generated(name: string): unknown {
  const rows = GENERATED[`../generated/${name}.json`];
  if (rows === undefined)
    throw new Error(`${name}.json is missing: run \`pnpm kit:gen\` first`);
  return rows;
}
const changelogRows = generated("kit-changelog");
const usageRows = generated("kit-usage");
const callerRows = generated("kit-callers");

export interface HistoryEntry {
  date: string;
  subject: string;
  sha: string;
}

const REG_BY_FILE = new Map(REGISTER.map((r) => [r.file, r]));
const CALLERS = new Map(
  (usageRows as { component: string; callers: string[] }[]).map((r) => [
    r.component,
    r.callers,
  ]),
);
const HISTORY = new Map(
  (
    changelogRows as {
      folder: string;
      entries: HistoryEntry[];
      earlier?: number;
      unavailable?: boolean;
    }[]
  ).map((r) => [r.folder, r]),
);

/** kit:gen keys a folder target without its trailing slash. */
const folderOf = (file: string) =>
  (REG_BY_FILE.get(file)?.target ?? file).replace(/\/$/, "");

/** The app files that call a component (kit:gen's caller rule: no tests, stories, specimens or kit sites). */
export function usageFor(file: string): string[] {
  const row = REG_BY_FILE.get(file);
  // The same list the status counts (meta.ts statusFor): the component's own
  // callers in a shared folder, else its target's.
  if (row?.own) return row.own.callers;
  const target = folderOf(file);
  const byTarget = (callerRows as Record<string, string[]>)[target];
  if (byTarget) return byTarget;
  return (row?.name && CALLERS.get(row.name)) || [];
}

/** The shared history of the component's folder (kit:gen's changelog): the kit era's changes. */
export function historyFor(file: string): HistoryEntry[] {
  return (HISTORY.get(folderOf(file)) ?? HISTORY.get(file))?.entries ?? [];
}

/** How many changes came before the kit era, or did not fit the list. */
export function historyEarlier(file: string): number {
  return (HISTORY.get(folderOf(file)) ?? HISTORY.get(file))?.earlier ?? 0;
}

/** The build had no full git history (a shallow clone): there is nothing honest to list or count. */
export function historyUnavailable(file: string): boolean {
  return (
    (HISTORY.get(folderOf(file)) ?? HISTORY.get(file))?.unavailable === true
  );
}
