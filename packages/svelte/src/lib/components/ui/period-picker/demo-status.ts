/** Made-up states for the stories and the specimen; not part of the package. */
import Lock from "@lucide/svelte/icons/lock";
import type { PeriodStatus } from "./PeriodPicker.svelte";

/** Every period before `period` is closed, with a lock; the others have no state. */
export function closedBefore(
  period: string,
  word = "closed",
): (at: string) => PeriodStatus | undefined {
  return (at) =>
    at < period ? { tone: "neutral", label: word, icon: Lock } : undefined;
}
