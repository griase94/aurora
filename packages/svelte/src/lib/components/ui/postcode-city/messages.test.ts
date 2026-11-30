import { describe, expect, it } from "vitest";
import {
  postcodeMessages,
  postcodeMessagesEn,
  type PostcodeMessages,
} from "./messages.js";
import { POSTCODE_COUNTRIES } from "./postcode.js";
import { postcodeMessagesDe } from "../../../locales/de/index.js";

const TOWNS = [
  "Hohenwestedt",
  "Grauel",
  "Heinkenborstel",
  "Jahrsdorf",
  "Meezen",
];

/** Every string of a pack, rendered with fixed arguments. */
function render(p: PostcodeMessages) {
  return {
    plzDigits: POSTCODE_COUNTRIES.map((c) => p.plzDigits(c)),
    plzTooLong: [p.plzTooLong(5), p.plzTooLong(4)],
    plzLeadingZero: POSTCODE_COUNTRIES.map((c) => p.plzLeadingZero(c)),
    plzCountrySwitch: POSTCODE_COUNTRIES.map((c) => p.plzCountrySwitch(c)),
    plzShort: [p.plzShort(1, 5), p.plzShort(2, 5), p.plzShort(4, 4)],
    plzUnknown: [p.plzUnknown, p.plzUnknownFilled, p.plzUnknownShort],
    plzOtherCountry: [p.plzOtherCountry("AT", "DE"), p.plzOtherCountry("DE", "CH")],
    plzConfusable: [p.plzConfusable("O", "0"), p.plzConfusable("l", "1")],
    labels: [p.labelPostcode, p.labelCity, p.cityList("24594")],
    citySource: p.citySource,
    cityPick: [p.cityPick, p.cityPickShort],
    cityPickSay: [p.cityPickSay(TOWNS.slice(0, 4)), p.cityPickSay(TOWNS)],
    cityMore: [p.cityMore, p.cityShowAll(4)],
    cityMismatchLead: [p.cityMismatchLead("80331", 1), p.cityMismatchLead("23730", 4), p.cityMismatchShort],
    cityMismatchAsk: [p.cityMismatchAsk("Sylt"), p.cityMismatchAskShort("Sylt"), p.cityMismatchDismiss],
    cityMismatch: [
      p.cityMismatch("80331", ["München"]),
      p.cityMismatch("23730", TOWNS.slice(0, 2)),
      p.cityMismatch("23730", TOWNS.slice(0, 4)),
      p.cityMismatch("24594", TOWNS),
    ],
    cityOffer: p.cityOffer("Berlin"),
    citySuggest: [p.citySuggest("München"), p.citySuggestShort("Frankfurt am Main"), p.cityOfferShort("Frankfurt am Main")],
    cityFilled: [p.cityFilled("München"), p.cityFilled("Neustadt i. H.")],
  };
}

describe("postcode messages", () => {
  it("German pack (the default), every string", () => {
    expect(render(postcodeMessagesDe)).toEqual({
      plzDigits: [
        "In Deutschland hat die PLZ nur Ziffern.",
        "In Österreich hat die PLZ nur Ziffern.",
        "In der Schweiz hat die PLZ nur Ziffern.",
      ],
      plzTooLong: [
        "5 Ziffern – mehr hat keine PLZ.",
        "4 Ziffern – mehr hat keine PLZ.",
      ],
      plzLeadingZero: [
        "Deutsche PLZ fangen nicht mit 00 an.",
        "Österreichische PLZ fangen nicht mit 0 an.",
        "Schweizer PLZ fangen nicht mit 0 an.",
      ],
      plzCountrySwitch: [
        "PLZ für Deutschland neu eintragen.",
        "PLZ für Österreich neu eintragen.",
        "PLZ für die Schweiz neu eintragen.",
      ],
      plzShort: [
        "Noch eine Ziffer – eine PLZ hat 5.",
        "Noch 2 Ziffern – eine PLZ hat 5.",
        "Noch 4 Ziffern – eine PLZ hat 4.",
      ],
      plzUnknown: [
        "Die PLZ kennen wir (noch) nicht – trag den Ort ein.",
        "Die PLZ kennen wir (noch) nicht – prüf sie kurz.",
        "Die PLZ kennen wir (noch) nicht.",
      ],
      plzOtherCountry: [
        "Das ist eine PLZ aus Österreich.",
        "Das ist eine PLZ aus Deutschland.",
      ],
      plzConfusable: [
        "Aus „O“ haben wir eine 0 gemacht.",
        "Aus „l“ haben wir eine 1 gemacht.",
      ],
      labels: ["PLZ", "Ort", "Orte zur PLZ 24594"],
      citySource: "aus der PLZ",
      cityPick: ["Welcher Ort gehört dazu?", "Welcher Ort?"],
      cityPickSay: [
        "Welcher Ort gehört dazu? Hohenwestedt, Grauel, Heinkenborstel oder Jahrsdorf.",
        "Welcher Ort gehört dazu? Hohenwestedt, Grauel, Heinkenborstel oder einer von 2 weiteren.",
      ],
      cityMore: ["weitere …", "4 Orte zeigen"],
      cityMismatchLead: ["Meintest du", "Meintest du", "Meintest du"],
      cityMismatchAsk: ["Meintest du Sylt?", "Sylt?", "Nein, passt so"],
      cityMismatch: [
        "Meintest du München?",
        "Meintest du Hohenwestedt oder Grauel?",
        "Meintest du Hohenwestedt, Grauel, Heinkenborstel oder Jahrsdorf?",
        "Meintest du Hohenwestedt, Grauel, Heinkenborstel oder einer von 2 weiteren?",
      ],
      cityOffer: "Neue PLZ – Berlin übernehmen?",
      citySuggest: ["München übernehmen?", "Frankfurt am Main?", "Neue PLZ – Frankfurt am Main?"],
      cityFilled: ["Ort ergänzt: München.", "Ort ergänzt: Neustadt i. H."],
    });
  });

  it("English pack, every string", () => {
    expect(render(postcodeMessagesEn)).toEqual({
      plzDigits: [
        "Postcodes in Germany are digits only.",
        "Postcodes in Austria are digits only.",
        "Postcodes in Switzerland are digits only.",
      ],
      plzTooLong: ["5 digits is the maximum.", "4 digits is the maximum."],
      plzLeadingZero: [
        "German postcodes don't start with 00.",
        "Austrian postcodes don't start with 0.",
        "Swiss postcodes don't start with 0.",
      ],
      plzCountrySwitch: [
        "Enter the postcode for Germany again.",
        "Enter the postcode for Austria again.",
        "Enter the postcode for Switzerland again.",
      ],
      plzShort: [
        "1 more digit; postcodes have 5.",
        "2 more digits; postcodes have 5.",
        "4 more digits; postcodes have 4.",
      ],
      plzUnknown: [
        "This postcode isn't in the list yet; type the town.",
        "This postcode isn't in the list yet; check the town.",
        "This postcode isn't in the list yet.",
      ],
      plzOtherCountry: [
        "That's a postcode from Austria.",
        "That's a postcode from Germany.",
      ],
      plzConfusable: ['Read “O” as 0.', 'Read “l” as 1.'],
      labels: ["Postcode", "Town", "Towns for postcode 24594"],
      citySource: "from the postcode",
      cityPick: ["Which town?", "Which town?"],
      cityPickSay: [
        "Which town? Hohenwestedt, Grauel, Heinkenborstel, or Jahrsdorf.",
        "Which town? Hohenwestedt, Grauel, Heinkenborstel, or one of 2 more.",
      ],
      cityMore: ["more…", "Show 4 towns"],
      cityMismatchLead: ["Did you mean", "Did you mean", "Did you mean"],
      cityMismatchAsk: ["Did you mean Sylt?", "Sylt?", "No, keep it"],
      cityMismatch: [
        "Did you mean München?",
        "Did you mean Hohenwestedt or Grauel?",
        "Did you mean Hohenwestedt, Grauel, Heinkenborstel, or Jahrsdorf?",
        "Did you mean Hohenwestedt, Grauel, Heinkenborstel, or one of 2 more?",
      ],
      cityOffer: "New postcode: use Berlin?",
      citySuggest: ["Use München?", "Frankfurt am Main?", "New postcode: Frankfurt am Main?"],
      cityFilled: ["Town filled in: München.", "Town filled in: Neustadt i. H."],
    });
  });

  it("both packs have the same keys", () => {
    expect(Object.keys(postcodeMessagesEn).sort()).toEqual(
      Object.keys(postcodeMessagesDe).sort(),
    );
  });

  it("German copy is du-form and never says Sie", () => {
    const all = JSON.stringify(render(postcodeMessagesDe));
    expect(all).not.toMatch(/\b(Sie|Ihr|Ihre|Ihren)\b/);
  });

  it("resolves English, then the packs in effect, then own keys on top", () => {
    expect(postcodeMessages.resolve(null).cityPick).toBe("Which town?");
    expect(postcodeMessages.resolve({ messages: postcodeMessagesDe }).cityPick).toBe(
      "Welcher Ort gehört dazu?",
    );
    const own = postcodeMessages.resolve(
      { messages: postcodeMessagesDe },
      { citySource: "aus der Postleitzahl" },
    );
    expect(own.citySource).toBe("aus der Postleitzahl");
    expect(own.cityPick).toBe(postcodeMessagesDe.cityPick);
  });
});
