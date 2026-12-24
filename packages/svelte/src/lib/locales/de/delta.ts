/**
 * German pack of the delta family. Voice: quiet, no exclamation marks. The
 * period follows `als`, `wie` and `gegen`, so it stands in the accusative and
 * without a preposition: "letztes Jahr", "letzten Monat". `gegenüber` would
 * need another case than `als` does.
 */
import type {
  DeltaMessages,
  DeltaSaid,
} from "../../components/ui/delta/messages.js";

const VERDICT = { good: ", das ist besser", bad: ", das ist schlechter" };
const verdict = (judgement: DeltaSaid["judgement"]) =>
  judgement ? VERDICT[judgement] : "";
const SHORT = { good: ", besser", bad: ", schlechter" };

export const deltaMessagesDe: DeltaMessages = {
  more: ({ figure, period = "zuvor", judgement }) =>
    `${figure} mehr als ${period}${verdict(judgement)}`,
  less: ({ figure, period = "zuvor", judgement }) =>
    `${figure} weniger als ${period}${verdict(judgement)}`,
  unchanged: ({ period = "zuvor", exact }) =>
    `${exact ? "genauso viel" : "etwa so viel"} wie ${period}`,
  equal: "genauso viel",
  same: "etwa so viel",
  as: ({ period }) => `wie ${period}`,
  against: ({ period = "zuvor", judgement }) =>
    `gegen ${period}${judgement ? SHORT[judgement] : ""}`,
};
