/** German pack of the meter family. Voice: du-form, quiet, no exclamation marks. */
import type { MeterMessages } from "../../components/ui/meter/messages.js";

export const meterMessagesDe: MeterMessages = {
  amountOf: ({ value, max }) => `${value} von ${max}`,
  amountLeft: ({ value }) => `noch ${value}`,
  amountOver: ({ value }) => `${value} darüber`,
  underPercent: ({ percent }) => `<${percent}`,
  underPercentSpoken: ({ percent }) => `weniger als ${percent}`,
  withState: ({ readout, state }) => `${readout}, ${state}`,
  goalComplete: "vollständig",
  nearLimit: "nahe an der Grenze",
  atLimit: "Grenze erreicht",
  pastLimit: "über der Grenze",
  captionReached: "Grenze erreicht",
  captionOver: "Über der Grenze",
  warningFrom: ({ value }) => `Warnung ab ${value}`,
  limitAt: ({ value }) => `Grenze ${value}`,
  stackedPart: ({ label, value, share }) => `${label} ${value}, ${share}`,
  stackedSummary: ({ label, parts }) => `${label}: ${parts.join("; ")}`,
};
