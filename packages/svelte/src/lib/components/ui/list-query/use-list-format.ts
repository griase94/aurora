/**
 * The list format in effect for a component: AuroraContext's locale and
 * currency and the list family's words.
 */
import { useAurora, useMessages } from "../_shared/aurora-context.js";
import type { ListFormat } from "./list-format.js";
import { listMessages, type ListMessages } from "./messages.js";

/**
 * The list format in effect for the calling component: `own` over the packs
 * in effect, AuroraContext's locale and currency. It follows a runtime
 * switch; read it inside `$derived` or markup, never destructure it.
 * Call during component initialisation.
 */
export function useListFormat(
  own?: () => Partial<ListMessages> | null | undefined,
): ListFormat {
  const ctx = useAurora();
  const messages = useMessages(listMessages, own);
  return {
    messages,
    get locale() {
      return ctx.locale;
    },
    get currency() {
      return ctx.currency;
    },
  };
}
