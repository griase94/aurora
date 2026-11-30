/**
 * The quick picks, once — shared by the field's inline chips and the calendar
 * foot so the two can never mean different days.
 *
 * Three hand-built "Heute" buttons in two anatomies is what this replaces
 * (SelectionBar, BeitragCellDialog, SendReminderBulkSheet).
 */
import { addDays } from "../../../engines/date/calendar.js";

export type DateQuickPick = "heute" | "gestern";

/**
 * The chip's two layers, once, for both date engines (the mask core and the
 * smart engine): a 44px button under a finger at every width, 36px from sm
 * only for a fine pointer (a coarse tablet must not get 36px from
 * the breakpoint), around a 32px pill (28px from sm). Disabled is quiet ink on the well, never opacity;
 * focus is the shared outline on the button.
 */
export const QUICK_PICK_BUTTON =
  "group/quick flex min-h-11 items-center rounded-full focus-visible:focus-ring disabled:cursor-not-allowed sm:pointer-fine:min-h-9";
export const QUICK_PICK_CHIP =
  "flex h-8 items-center rounded-full border border-hairline bg-background px-3 text-body font-semibold text-ink-700 transition-colors group-enabled/quick:hover:bg-secondary group-enabled/quick:hover:text-ink-900 group-disabled/quick:bg-secondary group-disabled/quick:text-ink-500 sm:h-7";

/**
 * The ISO date a chip stands for, counted from `today` (ISO, in the zone the
 * caller counts in: `useAurora().today()` in a component; the reference app's
 * zone is Europe/Berlin). The day arithmetic is the date engine's,
 * on calendar dates, so no local offset is ever consulted.
 */
export function quickPickIso(key: DateQuickPick, today: string): string {
  return key === "heute" ? today : addDays(today, -1);
}
