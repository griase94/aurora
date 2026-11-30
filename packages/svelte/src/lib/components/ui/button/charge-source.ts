/**
 * Charge sources: how a Button finds the field it charges from.
 *
 * A field that can drive a charging button (SmartField and every field built
 * on it) registers itself under its input id. `<Button chargeFor="iban">`
 * then reads that field's progress, whether its value arrived quietly (a
 * restore, an autofill) and where its status mark sits (the `fly` moment's
 * origin): one id instead of three hand-wired props, and a wrong id is a
 * dev-time error that names the fix instead of a button that silently never
 * charges (owner decision, 08.10).
 *
 * The registry is reactive, so a field that mounts after the button is
 * picked up, and one that unmounts is let go.
 */
import { SvelteMap } from "svelte/reactivity";

export interface ChargeSource {
  /** 0..1: how complete the value is for the action (1 only when it can be sent). */
  readonly value: number;
  /** The value's last change did not come from the person: no completion moment. */
  readonly quiet: boolean;
  /** The field's status mark: where `chargeMoment="fly"` starts. */
  readonly from: HTMLElement | null;
}

const sources = new SvelteMap<string, ChargeSource>();

/** Register a field's charge under its input id; returns the release. */
export function registerChargeSource(
  id: string,
  source: ChargeSource,
): () => void {
  sources.set(id, source);
  return () => {
    if (sources.get(id) === source) sources.delete(id);
  };
}

/** The charge source registered under `id`, if any (reactive). */
export function chargeSourceOf(id: string): ChargeSource | undefined {
  return sources.get(id);
}

/** The ids that can charge a button right now (for the dev message). */
export function chargeSourceIds(): string[] {
  return [...sources.keys()];
}
