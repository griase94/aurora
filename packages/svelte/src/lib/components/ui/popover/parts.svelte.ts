/** Count a part on its Content while it is mounted. Internal. */
import { untrack } from "svelte";
import { getPopoverSurface, type PopoverPart } from "./context.js";

/** Call during component initialisation; `id` is followed when it changes. */
export function countPart(part: PopoverPart, id?: () => string | undefined): void {
  const surface = getPopoverSurface();
  $effect.pre(() => {
    const own = id?.();
    return untrack(() => surface?.register(part, own));
  });
}
