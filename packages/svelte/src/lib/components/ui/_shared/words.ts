/**
 * A few keys of one message family, for a small control that must not pay
 * for the whole AuroraContext (`useMessages` brings its resolver, the date
 * engines and the router along: several kilobytes). It reads the context by
 * its well-known key, so this module imports nothing from Aurora at runtime.
 *
 * Resolution, last wins: `en` -> the packs in effect (the nearest provider's
 * merged packs, else the realm's fallback input) -> `own` (the component's
 * `messages` prop). Only the keys `en` names are read. Unlike `useMessages`
 * it reports no missing key in development.
 *
 *   const words = useWords("switch", switchMessagesEn, () => messages);
 *   const t = $derived(words());
 *
 * Call during component initialisation; read the getter in `$derived`, an
 * `$effect` or markup so it follows a locale switch.
 */
import { getContext } from "svelte";
import type { AuroraMessages, MessageFamily, MessagePack } from "../../../locales/types.js";

type Packs = MessagePack | readonly (MessagePack | null | undefined)[] | null | undefined;

export function useWords<F extends MessageFamily, W extends Partial<AuroraMessages[F]>>(
  family: F,
  en: W,
  own?: () => Partial<W> | null | undefined,
): () => W {
  const aurora = getContext<{ readonly messages: MessagePack } | undefined>(Symbol.for("aurora.context"));
  return () => {
    const packs: Packs = aurora
      ? aurora.messages
      : (globalThis as { [k: symbol]: { messages?: Packs } | undefined })[Symbol.for("aurora.fallback")]?.messages;
    const out = { ...en };
    for (const pack of [packs, { [family]: own?.() }].flat())
      for (const k in out) out[k] = (pack?.[family] as Partial<W> | null | undefined)?.[k] ?? out[k];
    return out;
  };
}
