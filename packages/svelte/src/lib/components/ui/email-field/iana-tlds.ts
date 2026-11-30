/**
 * The IANA top-level-domain check, with its list as a lazy chunk.
 *
 * The list (iana-tld-list.ts, generated) is about 11 KB of text that only an
 * email field needs, so it is its own chunk: the first EmailField that mounts
 * starts `loadIanaTlds()`, and the field reads its verdicts again once the
 * list is there. Until then `isIanaTld` makes no claim about an ending: it
 * answers true, so no address is called „unknown ending" before the field
 * can know, and nothing is refused (the TLD check is a soft hint at rest, never a keystroke refusal).
 */
let set: Set<string> | null = null;
let pending: Promise<void> | null = null;

/** True once the list has loaded (or `useIanaTlds` set one). */
export function ianaTldsReady(): boolean {
  return set !== null;
}

/**
 * Start loading the list (idempotent; a failed load is forgotten, so the next
 * call tries again). Resolves when `isIanaTld` answers from the list.
 */
export function loadIanaTlds(): Promise<void> {
  pending ??= import("./iana-tld-list.js").then(
    (m) => {
      set = new Set(m.IANA_TLD_LIST.split(" "));
    },
    (error: unknown) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}

/**
 * Is `tld` (without the dot, any case, ASCII/xn-- form) a delegated IANA
 * top-level domain? Before the list has loaded: true (no claim, see above).
 */
export function isIanaTld(tld: string): boolean {
  return set ? set.has(tld.toLowerCase()) : true;
}
