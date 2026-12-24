/** German pack of the sparkline family. Voice: quiet, no exclamation marks. */
import type {
  SparklineMessages,
  SparklineSaid,
} from "../../components/ui/sparkline/messages.js";
import { plural } from "../plural.js";

const said = ({ label, value }: SparklineSaid) => `${value} (${label})`;

export const sparklineMessagesDe: SparklineMessages = {
  summary: ({ first, last, lowest, highest }) =>
    `Von ${said(first)} bis ${said(last)}. Tiefster Wert ${said(lowest)}, höchster Wert ${said(highest)}.`,
  single: (point) => `Ein Wert: ${said(point)}.`,
  flat: ({ value }) => `Unverändert bei ${value}.`,
  missing: ({ count, figure }) =>
    plural("de", count, {
      one: "1 Wert fehlt.",
      other: `${figure} Werte fehlen.`,
    }),
  empty: "Noch keine Werte",
};
