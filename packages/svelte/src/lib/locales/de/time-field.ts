/** German pack of the time field. Voice: du-form, quiet, no exclamation marks. */
import type { TimeFieldMessages } from "../../components/ui/time-field/messages.js";

export const timeFieldMessagesDe: TimeFieldMessages = {
  words: {
    noon: ["Mittag", "mittags"],
    midnight: ["Mitternacht"],
    am: ["vorm.", "vormittags", "morgens"],
    pm: ["nachm.", "nachmittags", "abends"],
    hourSuffix: ["Uhr", "h"],
  },
  placeholder: "hh:mm",
  typingHint: "Ziffern reichen: 930 ist 9:30 Uhr.",
  chooseTime: "Uhrzeit wählen",
  switchPeriod: ({ now, next }) => `${now}, zu ${next} wechseln`,
  notBefore: (time) => `Nicht vor ${time} Uhr.`,
  notAfter: (time) => `Nicht nach ${time} Uhr.`,
  afterStart: (start) => `Muss nach ${start} Uhr liegen.`,
  inSteps: (step) => `In Schritten von ${step}`,
  meant: "Meintest du",
  offers: ({ lead, times }) => `${lead}: ${times.join(" oder ")}?`,
  noSuchTime: "Diese Uhrzeit gibt es nicht.",
  notRead: "Noch keine Uhrzeit. Probier 930 oder 9:30.",
  onlyTimes: "Hier passt nur eine Uhrzeit.",
  alreadyWhole: "Die Uhrzeit ist vollständig.",
  leftOut: (text) => `Weggelassen: ${text}`,
  nextDay: "am nächsten Tag",
};
