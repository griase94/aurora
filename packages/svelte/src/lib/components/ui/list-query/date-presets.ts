/**
 * The DateRangeFacet's presets, resolved to ISO ranges. Pure date arithmetic
 * on ISO days through `Date.UTC`, so no local offset is ever consulted; "today"
 * and the Buchungsjahr come from the page (`ListQueryContext`), never from the
 * clock.
 *
 * A preset relative to today ("This month", "Last 30 days") is offered only
 * while today lies in the page's Buchungsjahr: on the 2025 ledger in 2026,
 * "This month" would select nothing, which reads like a broken filter.
 * The names come from the list family (`labels`); English without one.
 */

import type { DatePresetId, ListQueryContext } from "../../../engines/query/types.js";
import { listMessagesEn } from "./messages.js";

export interface DatePreset {
  id: DatePresetId;
  label: string;
  von: string;
  bis: string;
}

/**
 * The presets' English names.
 * @deprecated since 0.1, remove in 0.2: use `datePresets` of the list family (`useListFormat().messages`).
 */
export const DATE_PRESET_LABEL: Readonly<Record<DatePresetId, string>> =
  listMessagesEn.datePresets;

export const DEFAULT_DATE_PRESETS: readonly DatePresetId[] = [
  "this-month",
  "last-month",
  "quarter",
  "last-30",
  "year",
];

function iso(y: number, m: number, d: number): string {
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
}

function lastDay(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The presets a facet offers in this context, in the order asked for. */
export function resolveDatePresets(
  ids: readonly DatePresetId[] = DEFAULT_DATE_PRESETS,
  ctx: ListQueryContext = {},
  labels: Readonly<Record<DatePresetId, string>> = listMessagesEn.datePresets,
): DatePreset[] {
  const out: DatePreset[] = [];
  const today = ctx.today;
  const t = today?.split("-").map(Number) as
    | [number, number, number]
    | undefined;
  const todayInScope =
    t !== undefined && (ctx.scopeYear === undefined || t[0] === ctx.scopeYear);
  for (const id of ids) {
    const label = labels[id];
    if (id === "year") {
      const y = ctx.scopeYear ?? t?.[0];
      // Named by its year („2026“), never „Buchungsjahr“: under a heading
      // like „Eintritt“ a field name reads as a field, not a choice.
      if (y !== undefined)
        out.push({
          id,
          label: String(y),
          von: iso(y, 1, 1),
          bis: iso(y, 12, 31),
        });
      continue;
    }
    if (!todayInScope || !t) continue;
    const [y, m, d] = t;
    switch (id) {
      case "this-month":
        out.push({
          id,
          label,
          von: iso(y, m, 1),
          bis: iso(y, m, lastDay(y, m)),
        });
        break;
      case "last-month": {
        // January's last month lies in the year before, outside the scope.
        if (m === 1 && ctx.scopeYear !== undefined) break;
        const py = m === 1 ? y - 1 : y;
        const pm = m === 1 ? 12 : m - 1;
        out.push({
          id,
          label,
          von: iso(py, pm, 1),
          bis: iso(py, pm, lastDay(py, pm)),
        });
        break;
      }
      case "quarter": {
        const q0 = Math.floor((m - 1) / 3) * 3 + 1;
        out.push({
          id,
          label,
          von: iso(y, q0, 1),
          bis: iso(y, q0 + 2, lastDay(y, q0 + 2)),
        });
        break;
      }
      case "last-30": {
        let von = iso(y, m, d - 29);
        // Clamped to the Buchungsjahr: the ledger shows no other year.
        if (ctx.scopeYear !== undefined && von < iso(ctx.scopeYear, 1, 1)) {
          von = iso(ctx.scopeYear, 1, 1);
        }
        out.push({ id, label, von, bis: today! });
        break;
      }
    }
  }
  return out;
}

/** The preset a range is exactly equal to, if any (marks the chip as on). */
export function presetFor(
  presets: readonly DatePreset[],
  von?: string,
  bis?: string,
): DatePresetId | null {
  return presets.find((p) => p.von === von && p.bis === bis)?.id ?? null;
}
