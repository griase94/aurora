/**
 * German pack of the delta family. Voice: quiet, no exclamation marks. `als`,
 * `wie` and `gegen` take the period as people say it: "letztes Jahr",
 * "letzten Monat", "Vorjahr".
 */
import type {
  DeltaMessages,
  DeltaSaid,
} from "../../components/ui/delta/messages.js";

const VERDICT = { good: ", das ist besser", bad: ", das ist schlechter" };
const verdict = (judgement: DeltaSaid["judgement"]) =>
  judgement ? VERDICT[judgement] : "";

export const deltaMessagesDe: DeltaMessages = {
  more: ({ figure, period = "zuvor", judgement }) =>
    `${figure} mehr als ${period}${verdict(judgement)}`,
  less: ({ figure, period = "zuvor", judgement }) =>
    `${figure} weniger als ${period}${verdict(judgement)}`,
  unchanged: ({ period = "zuvor" }) => `etwa gleich wie ${period}`,
  same: "etwa gleich",
  as: ({ period }) => `wie ${period}`,
  against: ({ period }) => `gegen ${period}`,
  better: ({ period }) => (period ? `besser als ${period}` : "besser"),
  worse: ({ period }) => (period ? `schlechter als ${period}` : "schlechter"),
};
