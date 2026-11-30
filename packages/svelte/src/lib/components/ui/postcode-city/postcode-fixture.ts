/**
 * A SMALL postcode table for tests, stories and the Decision Lab. Not a
 * dataset: a product's full table is a lazy chunk in its own layer, with the
 * licence and attribution of its source.
 *
 * These entries were typed by hand to cover every shape the field has to
 * handle; they are believed to be correct but are not authoritative, and
 * nothing outside tests and specimens may read them.
 *
 *  - one town ................ 80331 München, 10115 Berlin, 60311 Frankfurt am Main
 *  - leading zero ............ 01067 Dresden, 06108 Halle (Saale)
 *  - several towns (≤ 4) ..... 23730 (four: chips)
 *  - many towns (> 4) ........ 01945 (six), 24594 (eleven: three chips + list)
 *  - unknown ................. anything else in DE, e.g. 99999 or a Postfach code
 *  - AT / CH (4 digits) ...... 1010 Wien, 6020 Innsbruck, 8001 Zürich, 3011 Bern
 *  - unsupported ............. any other country
 */
import { tableResolver, type PostcodeTables } from "./resolver.js";

export const POSTCODE_FIXTURE: PostcodeTables = {
  DE: {
    "80331": ["München"],
    "10115": ["Berlin"],
    "20095": ["Hamburg"],
    "50667": ["Köln"],
    "60311": ["Frankfurt am Main"],
    "01067": ["Dresden"],
    "06108": ["Halle (Saale)"],
    "23730": [
      "Neustadt in Holstein",
      "Altenkrempe",
      "Schashagen",
      "Sierksdorf",
    ],
    "01945": [
      "Ruhland",
      "Grünewald",
      "Guteborn",
      "Hermsdorf",
      "Hohenbocka",
      "Schwarzbach",
    ],
    "24594": [
      "Hohenwestedt",
      "Grauel",
      "Heinkenborstel",
      "Jahrsdorf",
      "Meezen",
      "Mörel",
      "Nindorf",
      "Rade",
      "Remmels",
      "Tackesdorf",
      "Wapelfeld",
    ],
  },
  AT: {
    "1010": ["Wien"],
    "6020": ["Innsbruck"],
    "5020": ["Salzburg"],
  },
  CH: {
    "8001": ["Zürich"],
    "3011": ["Bern"],
    "1003": ["Lausanne"],
  },
};

/** The fixture as a resolver (DE, AT and CH known; every other country unsupported). */
export const fixtureResolver = tableResolver(POSTCODE_FIXTURE);
