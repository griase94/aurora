/**
 * The meter family: the words around the figures of Meter and StackedMeter.
 * English defaults; packs come through AuroraContext
 * (`useMessages(meterMessages, () => messages)`). Every figure arrives
 * formatted.
 */
import { defineFamily } from "../../../locales/types.js";

export interface MeterMessages {
  /** A part and its whole: "18 of 24". */
  amountOf: (p: { value: string; max: string }) => string;
  /** What is left of the whole: "6 left". */
  amountLeft: (p: { value: string }) => string;
  /** What goes past the whole: "1,200 over". */
  amountOver: (p: { value: string }) => string;
  /** A share above zero that rounds to none: "<1%". */
  underPercent: (p: { percent: string }) => string;
  /** The same for a screen reader: "less than 1%". */
  underPercentSpoken: (p: { percent: string }) => string;
  /** The readout and how it stands, for a screen reader. */
  withState: (p: { readout: string; state: string }) => string;
  /** Spoken after a goal's readout when it is full. */
  goalComplete: string;
  /** Spoken after a limit's readout from the warning mark on. */
  nearLimit: string;
  /** Spoken after a limit's readout exactly at the limit. */
  atLimit: string;
  /** Spoken after a limit's readout past the limit. */
  pastLimit: string;
  /** Under the bar, exactly at the limit. */
  captionReached: string;
  /** Under the bar, past the limit, where the amount already stands above. */
  captionOver: string;
  /** Under the bar: where the warning starts. */
  warningFrom: (p: { value: string }) => string;
  /** Under the bar: the limit. */
  limitAt: (p: { value: string }) => string;
  /** One part of a StackedMeter, for a screen reader: "Paid 800, 62%". */
  stackedPart: (p: { label: string; value: string; share: string }) => string;
  /** All parts of a StackedMeter without a legend, for a screen reader. */
  stackedSummary: (p: { label: string; parts: string[] }) => string;
}

export const meterMessagesEn: MeterMessages = {
  amountOf: ({ value, max }) => `${value} of ${max}`,
  amountLeft: ({ value }) => `${value} left`,
  amountOver: ({ value }) => `${value} over`,
  underPercent: ({ percent }) => `<${percent}`,
  underPercentSpoken: ({ percent }) => `less than ${percent}`,
  withState: ({ readout, state }) => `${readout}, ${state}`,
  goalComplete: "complete",
  nearLimit: "close to the limit",
  atLimit: "limit reached",
  pastLimit: "over the limit",
  captionReached: "Limit reached",
  captionOver: "Over the limit",
  warningFrom: ({ value }) => `Warning from ${value}`,
  limitAt: ({ value }) => `Limit ${value}`,
  stackedPart: ({ label, value, share }) => `${label} ${value}, ${share}`,
  stackedSummary: ({ label, parts }) => `${label}: ${parts.join("; ")}`,
};

/** The meter family: its name and English defaults. */
export const meterMessages = /* @__PURE__ */ defineFamily(
  "meter",
  meterMessagesEn,
);
