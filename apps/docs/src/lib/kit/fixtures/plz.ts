/**
 * A small postcode table for the PostcodeCity specimens: about twenty codes,
 * typed by hand. Most rows are real code-to-town pairs, public facts a person
 * can look up (München, Berlin, the towns of 23730 and 24594, the AT and CH
 * codes); only 86999 (Wolkenstein, the Handbuch's fabricated club) is
 * invented. It is NOT a dataset: nothing here is authoritative, and no
 * specimen or test may treat it as one.
 * A product loads its own table (any source, any country) and keeps that
 * source's licence and attribution.
 *
 * The rows cover every shape the field has to handle:
 *
 *  - one town ............... 80331, 10115, 86999 (the Handbuch's fabricated club)
 *  - leading zero ........... 01067, 06108
 *  - several towns (4) ...... 23730: the chips
 *  - many towns (11) ........ 24594: three chips and the list; ordered, so the
 *                             second town is Meezen
 *  - a very long name ....... 93453, 92660, 54636
 *  - unknown ................ any other code, e.g. 99999 (unassigned)
 *  - AT and CH (4 digits) ... 1010, 1200, 6020, 5020 / 8001, 8033, 3011, 1003
 *  - unsupported ............ any other country
 *
 * It answers like a real resolver: the towns for a code (most likely first),
 * `"unknown"` for a code the table lacks, `"unsupported"` for another country.
 */
import {
  tableResolver,
  type PostcodeTables,
  type ResolvePostcode,
} from "@aurora/svelte/postcode-city";

export const PLZ_FIXTURE: PostcodeTables = {
  DE: {
    "80331": ["München"],
    "10115": ["Berlin"],
    "20095": ["Hamburg"],
    "50667": ["Köln"],
    "60311": ["Frankfurt am Main"],
    "01067": ["Dresden"],
    "06108": ["Halle (Saale)"],
    "86999": ["Wolkenstein"],
    "23730": [
      "Neustadt in Holstein",
      "Altenkrempe",
      "Schashagen",
      "Sierksdorf",
    ],
    "24594": [
      "Hohenwestedt",
      "Meezen",
      "Grauel",
      "Heinkenborstel",
      "Jahrsdorf",
      "Mörel",
      "Nindorf",
      "Rade",
      "Remmels",
      "Tackesdorf",
      "Wapelfeld",
    ],
    "93453": ["Neukirchen beim Heiligen Blut"],
    "92660": ["Neustadt an der Waldnaab"],
    "54636": ["Niederweis an der Prüm"],
  },
  AT: {
    "1010": ["Wien"],
    "1200": ["Wien"],
    "6020": ["Innsbruck"],
    "5020": ["Salzburg"],
  },
  CH: {
    "8001": ["Zürich"],
    "8033": ["Zürich"],
    "3011": ["Bern"],
    "1003": ["Lausanne"],
  },
};

/** The table as PostcodeCity's resolver. */
export const resolvePlz: ResolvePostcode = tableResolver(PLZ_FIXTURE);

/**
 * `prepare` for PostcodeCity: a real product starts loading a country's table
 * here, on the PLZ field's first focus. The fixture is already in memory, so
 * this only answers whether the country is known.
 */
export function preparePlz(country: string): Promise<void> | null {
  return country in PLZ_FIXTURE ? Promise.resolve() : null;
}
