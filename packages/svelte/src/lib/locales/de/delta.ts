/**
 * German pack of the delta family. Voice: quiet, no exclamation marks. The
 * period follows `als` and `wie`: "im Vorjahr". Beside the figure people say it
 * in another form, "zum Vorjahr", which the `against` prop takes; without it the
 * period follows `gegen` and has to fit there too: "letztes Jahr".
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
  verdict: ({ judgement }) => SHORT[judgement],
  against: ({ period }) => `gegen ${period}`,
};
