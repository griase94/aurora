/** German pack of the time field. Voice: du-form, quiet, no exclamation marks. */
import type { TimeFieldMessages } from "../../components/ui/time-field/messages.js";

/** "14:30 Uhr", but "2:30 PM": the 12-hour clock has its own word. */
const uhr = (time: string) => (/\p{L}/u.test(time) ? time : `${time} Uhr`);

export const timeFieldMessagesDe: TimeFieldMessages = {
  words: {
    noon: ["Mittag", "mittags"],
    midnight: ["Mitternacht"],
    am: ["vorm.", "vormittags", "morgens"],
    pm: ["nachm.", "nachmittags", "abends"],
    hourSuffix: ["Uhr", "h"],
  },
  placeholder: "z. B. 930",
  typingHint: "Ziffern reichen: 930 ist 9:30 Uhr.",
  chooseTime: "Uhrzeit wählen",
  switchPeriod: ({ now, next }) => `${now}, zu ${next} wechseln`,
  notBefore: (time) => `Nicht vor ${uhr(time)}.`,
  notAfter: (time) => `Nicht nach ${uhr(time)}.`,
  afterStart: (start) => `Muss nach ${uhr(start)} liegen.`,
  inSteps: (step) => `In Schritten von ${step}`,
  noTimes: "Keine Uhrzeiten zur Auswahl. Tipp eine ein.",
  meant: "Meintest du",
  offers: ({ lead, times }) => `${lead}: ${times.join(" oder ")}?`,
  noSuchTime: "Diese Uhrzeit gibt es nicht.",
  notRead: "Noch keine Uhrzeit. Probier 930 oder 9:30.",
  onlyTimes: "Hier passt nur eine Uhrzeit.",
  alreadyWhole: "Die Uhrzeit ist vollständig.",
  leftOut: (text) => `Weggelassen: ${text}`,
  nextDay: "am nächsten Tag",
};
