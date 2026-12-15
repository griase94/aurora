// @vitest-environment node
/**
 * Every preset the list filter offers is expressible with the date engine's
 * `rangePresets`: the same days for every today of a leap year and a common
 * one. The filter keeps its own presets for now; this holds the arithmetic
 * of both together until it maps onto the engine.
 */
import { describe, expect, it } from "vitest";
import { addDays, rangePresets, weekRulesOf, type RangePreset } from "../../../engines/date/index.js";
import type { DatePresetId } from "../../../engines/query/types.js";
import { resolveDatePresets } from "./date-presets.js";

const ENGINE: Record<DatePresetId, RangePreset> = {
  "this-month": rangePresets.thisMonth(),
  "last-month": rangePresets.lastMonth(),
  quarter: rangePresets.thisQuarter(),
  "last-30": rangePresets.lastDays(30),
  year: rangePresets.thisYear(),
};

const IDS = Object.keys(ENGINE) as DatePresetId[];
const rules = weekRulesOf("de-DE");

describe("the list filter's presets rebuilt from rangePresets", () => {
  for (const year of [2026, 2028]) {
    it(`agree on every day of ${year}`, () => {
      let checked = 0;
      for (let today = `${year}-01-01`; today <= `${year}-12-31`; today = addDays(today, 1)) {
        for (const p of resolveDatePresets(IDS, { today })) {
          const r = ENGINE[p.id].range(today, rules);
          expect({ id: p.id, today, von: p.von, bis: p.bis }).toEqual({
            id: p.id,
            today,
            von: r.start,
            bis: r.end,
          });
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(365 * IDS.length - 1);
    });
  }
});
