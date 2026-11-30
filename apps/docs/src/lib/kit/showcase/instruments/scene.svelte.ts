// Plate I's one shared state. Both halves of the dusk line read it, so a
// press on Freigeben shows in Day and Night at once.
import { SALDO_HEUTE } from "../../fixtures/verein";

export const AUSLAGE_CENTS = 2_380;
/** Today's Saldo (fixtures TODAY): the last month booked, as every Saldo tile shows it. */
export const SALDO_CENTS = SALDO_HEUTE[SALDO_HEUTE.length - 1]!;

/**
 * How long the Saldo answers a fresh Freigeben (WS-3 B's delta chip, C's
 * pulse) before it rests: long enough to find it in the other half.
 */
export const FRESH_MS = 4_200;

export const scene = $state({ approved: false, rejected: false, fresh: false });

let freshTimer: ReturnType<typeof setTimeout> | undefined;

export function approve() {
  scene.rejected = false;
  scene.approved = true;
  scene.fresh = true;
  clearTimeout(freshTimer);
  freshTimer = setTimeout(() => (scene.fresh = false), FRESH_MS);
}
/** Ablehnen: the Auslage leaves the queue; the Saldo does not move. */
export function reject() {
  scene.approved = false;
  scene.rejected = true;
  scene.fresh = false;
  clearTimeout(freshTimer);
}
export function resetScene() {
  scene.approved = false;
  scene.rejected = false;
  scene.fresh = false;
  clearTimeout(freshTimer);
}
export function saldoCents(): number {
  return scene.approved ? SALDO_CENTS - AUSLAGE_CENTS : SALDO_CENTS;
}
/**
 * The month-end balances plus one point for today. Freigeben moves only that
 * last point, by exactly 23,80 € (about 2 % of the year's range, so it barely
 * dips): the chart tells the same truth as the figure above it. The domain
 * stays put because today's point lies inside the year's range either way.
 */
export function saldoSeries(): number[] {
  return [...SALDO_HEUTE, saldoCents()];
}
