/**
 * One message key, read without the messages machinery: the AuroraContext's
 * merged packs, else the realm's fallback input, else the English default.
 * The whole `useMessages` path would cost an entry several kilobytes for one
 * word. Call during component initialisation; call the returned getter in
 * markup or a `$derived`, so a pack swap reaches it.
 */
import { getContext } from "svelte";

type Pack = Record<string, Record<string, unknown> | undefined>;
type Packs = Pack | readonly (Pack | null | undefined)[] | null | undefined;

export function messageKey<T>(family: string, key: string, fallback: T): () => T {
  const aurora = getContext<{ readonly messages: Packs } | undefined>(Symbol.for("aurora.context"));
  return () => {
    const packs: Packs = aurora
      ? aurora.messages
      : (globalThis as { [k: symbol]: { messages?: Packs } | undefined })[Symbol.for("aurora.fallback")]
          ?.messages;
    let value = fallback;
    for (const pack of [packs].flat()) value = (pack?.[family]?.[key] as T | undefined) ?? value;
    return value;
  };
}
