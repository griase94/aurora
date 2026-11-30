/**
 * email-domains — the mail providers the EmailField knows.
 *
 * The list is German-weighted: the weights are rough German market shares and
 * are used for RANKING only (which ghost wins, which provider a bare "gmx"
 * means). They say nothing about whether an address is valid; an address at a
 * domain that is not listed here is exactly as good as one that is.
 *
 * `endings` is the complete set of endings a provider hands out, and only a
 * provider whose set is marked `verified` may ever have its ending "corrected"
 * (rule 4): for any other provider, "a wrong ending" would only mean "not the
 * one we happened to list". Sets were checked against each provider's own
 * address options on 29.09.2026 (sources beside each entry); a set that could
 * not be confirmed stays unverified and never fires rule 4.
 *
 * A product merges its own domains through the field's `domains` prop; they
 * rank above every provider.
 */

export interface MailProvider {
  /** The address domain, lower case ("gmail.com"). */
  domain: string;
  /** Ranking weight: higher wins a ghost or a bare-name lookup. */
  weight: number;
}

export interface ProviderEndings {
  /** Everything before the ending ("gmx" for gmx.de, gmx.net, gmx.co.uk). */
  base: string;
  /** Every ending the provider hands out (may have two labels: "co.uk"). */
  endings: readonly string[];
  /** The set is complete and was checked against the provider. Rule 4 needs it. */
  verified: boolean;
  /**
   * The name means this provider under EVERY ending, so a far ending is still
   * a slip ("gmail.de" → gmail.com). Without it, rule 4 only repairs an
   * ending one keyboard slip away ("web.dw" → web.de), because the same name
   * under another ending is often someone else's real mailbox (magenta.at is
   * Magenta Austria, not Telekom's magenta.de).
   */
  exclusive?: boolean;
}

/** Known mail domains with their ranking weight (the email-field spec, others 1). */
export const PROVIDERS: readonly MailProvider[] = [
  { domain: "web.de", weight: 24 },
  { domain: "gmx.de", weight: 22 },
  { domain: "gmail.com", weight: 20 },
  { domain: "t-online.de", weight: 12 },
  { domain: "gmx.net", weight: 8 },
  { domain: "icloud.com", weight: 3 },
  { domain: "outlook.de", weight: 3 },
  { domain: "outlook.com", weight: 3 },
  { domain: "hotmail.de", weight: 3 },
  { domain: "hotmail.com", weight: 2 },
  { domain: "yahoo.de", weight: 2 },
  { domain: "googlemail.com", weight: 2 },
  { domain: "freenet.de", weight: 2 },
  { domain: "live.de", weight: 1 },
  { domain: "yahoo.com", weight: 1 },
  { domain: "me.com", weight: 1 },
  { domain: "posteo.de", weight: 1 },
  { domain: "mailbox.org", weight: 1 },
  { domain: "aol.com", weight: 1 },
  { domain: "gmx.at", weight: 1 },
  { domain: "gmx.ch", weight: 1 },
  { domain: "proton.me", weight: 1 },
  { domain: "protonmail.com", weight: 1 },
  { domain: "tutanota.com", weight: 1 },
  { domain: "tuta.com", weight: 1 },
  { domain: "mail.de", weight: 1 },
  { domain: "email.de", weight: 1 },
  { domain: "magenta.de", weight: 1 },
  { domain: "arcor.de", weight: 1 },
];

/**
 * Real mail domains that are NOT in the list above but sit close to it
 * (another operator, or a provider's less common ending). Each one would
 * otherwise look like a typo of a listed domain; each is pinned by a
 * no-suggestion test.
 */
export const REAL_MAIL_DOMAINS: readonly string[] = [
  "mail.com",
  "web.com",
  "aol.de",
  "posteo.net",
  "posteo.at",
  "posteo.ch",
  "posteo.eu",
  "outlook.at",
  "live.at",
  "live.com",
  "yahoo.at",
  "gmx.eu",
  // Real mailboxes one or two slips from a listed domain (found by the
  // no-false-alarm sweep in email-suggest.test.ts).
  "mac.com",
  "ymail.com",
  // German, Austrian and Swiss ISP mailboxes (o2online.de was
  // "corrected" to t-online.de, magenta.at to magenta.de). Each is pinned by
  // the no-false-alarm sweep in email-suggest.test.ts.
  "o2online.de",
  "magenta.at",
  "vodafonemail.de",
  "vodafone.de",
  "kabelmail.de",
  "kabelbw.de",
  "unitybox.de",
  "mnet-online.de",
  "netcologne.de",
  "ewetel.net",
  "htp-tel.de",
  "osnanet.de",
  "versanet.de",
  "online.de",
  "onlinehome.de",
  "1und1.de",
  "alice.de",
  "nexgo.de",
  "aon.at",
  "a1.net",
  "chello.at",
  "liwest.at",
  "kabsi.at",
  "utanet.at",
  "inode.at",
  "tele2.at",
  "bluewin.ch",
  "sunrise.ch",
  "hispeed.ch",
];

/**
 * Provider ending sets for rule 4 ("known provider, wrong ending").
 * Only `verified: true` sets ever fire it.
 */
export const PROVIDER_ENDINGS: readonly ProviderEndings[] = [
  // Google hands out @gmail.com only (@googlemail.com for old German accounts).
  { base: "gmail", endings: ["com"], verified: true, exclusive: true },
  { base: "googlemail", endings: ["com"], verified: true, exclusive: true },
  // WEB.DE: @web.de only; web.com is another operator (REAL_MAIL_DOMAINS).
  { base: "web", endings: ["de"], verified: true },
  // Telekom hands out @t-online.de only and holds the name under the other endings.
  { base: "t-online", endings: ["de"], verified: true, exclusive: true },
  { base: "freenet", endings: ["de"], verified: true },
  { base: "icloud", endings: ["com"], verified: true, exclusive: true },
  { base: "arcor", endings: ["de"], verified: true },
  { base: "magenta", endings: ["de"], verified: true },
  { base: "mailbox", endings: ["org"], verified: true },
  // gmx.net/produkte/premium/email-adress-endungen: FreeMail de/net/at/ch,
  // premium com/eu/org/info/biz/tm; GMX international hands out us, fr, es,
  // co.uk. Listing more than GMX offers only makes rule 4 quieter, never louder.
  {
    base: "gmx",
    endings: [
      "de",
      "net",
      "at",
      "ch",
      "com",
      "eu",
      "org",
      "info",
      "biz",
      "tm",
      "us",
      "fr",
      "es",
      "co.uk",
    ],
    verified: true,
  },
  // posteo.de/en/help/which-domains-are-available-for-posteo-alias-addresses
  {
    base: "posteo",
    endings: [
      "at",
      "au",
      "be",
      "ca",
      "ch",
      "cl",
      "co",
      "co.uk",
      "com",
      "com.br",
      "cr",
      "cz",
      "de",
      "dk",
      "ee",
      "es",
      "eu",
      "fi",
      "gl",
      "gr",
      "hn",
      "hr",
      "hu",
      "ie",
      "in",
      "is",
      "it",
      "jp",
      "la",
      "li",
      "lt",
      "lu",
      "me",
      "mx",
      "my",
      "net",
      "nl",
      "no",
      "nz",
      "org",
      "pe",
      "pl",
      "pm",
      "pt",
      "ro",
      "se",
      "sg",
      "si",
      "tn",
      "uk",
      "us",
    ],
    verified: true,
  },
  // Country sets not confirmed yet: these never correct an ending.
  { base: "outlook", endings: ["de", "com", "at"], verified: false },
  { base: "hotmail", endings: ["de", "com"], verified: false },
  { base: "live", endings: ["de", "com", "at"], verified: false },
  { base: "yahoo", endings: ["de", "com", "at"], verified: false },
  { base: "aol", endings: ["com", "de"], verified: false },
  { base: "mail", endings: ["de"], verified: false },
  { base: "email", endings: ["de"], verified: false },
  { base: "me", endings: ["com"], verified: false },
  { base: "proton", endings: ["me"], verified: false },
  { base: "protonmail", endings: ["com"], verified: false },
  { base: "tutanota", endings: ["com"], verified: false },
  { base: "tuta", endings: ["com"], verified: false },
];

/** Endings rule 6 may repair on an unknown provider ("verein.con" → "verein.com"). */
export const COMMON_TLDS: readonly string[] = [
  "de",
  "com",
  "net",
  "org",
  "eu",
  "at",
  "ch",
  "info",
  "io",
];

/** The three starter chips after a bare "@" on a touch screen. */
export const STARTER_DOMAINS: readonly string[] = [
  "gmail.com",
  "web.de",
  "gmx.de",
];
