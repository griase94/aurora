#!/usr/bin/env tsx
// gen-iban-registry.ts — writes the ISO 13616 country registry the IbanField
// refuses characters and counts places against.
//
//   pnpm tsx scripts/gen-iban-registry.ts --schwifty <dir> --examples <registry.txt>
//
// SOURCE. The SWIFT IBAN Registry (release 103, Sep 2026) is the definition.
// swift.com answers scripted downloads with 403, so the registry arrives
// through two open transcriptions of it, pinned:
//
//   --schwifty  the `schwifty/iban_registry/` directory of the Python package
//               schwifty 2026.7.3 (`pip download schwifty==2026.7.3 --no-deps`,
//               unzip the wheel). Its `generated.json` is parsed from SWIFT's
//               registry file: lengths, BBAN structures, bank-code positions.
//   --examples  php-iban's `registry.txt` at upstream commit ad2dca24 (12 Sep 2026),
//               https://raw.githubusercontent.com/globalcitizen/php-iban/ad2dca2406efc977ab43fe93883eadb7f5b7ebdf/registry.txt
//               for the registry's example IBANs (schwifty keeps none).
//
// Registry changes newer than schwifty's generated file are applied below in
// RELEASE_DELTAS, each with the release that made it. KEEP ONLY REGISTRY
// COUNTRIES: schwifty's generated file also lists territories under their own
// codes (GF, JE, AX, …) although their IBANs use the state's code (FR, GB, FI),
// and its overwrite file adds "experimental" non-registry IBANs (AO, DZ, …);
// neither is an IBAN country code, so both are dropped.
//
// Every row is checked before anything is written: the BBAN structure adds up
// to the length, and the example has that length, matches the structure and
// passes mod-97. A failed check aborts with the country named.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const RELEASE = 103;
const RELEASE_DATE = "Sep 2026";
const OUT = fileURLToPath(
  new URL(
    "../packages/svelte/src/lib/components/ui/iban-field/iban-registry.ts",
    import.meta.url,
  ),
);

interface SchwiftyRow {
  country: string;
  bban_spec: string;
  iban_spec: string;
  iban_length: number;
  positions?: Record<string, [number, number]>;
}

interface Row {
  code: string;
  length: number;
  bban: string;
  /** Bank identifier in RAW IBAN positions, end exclusive. */
  bankCode: [number, number] | null;
  example: string;
}

/**
 * Registry changes after the schwifty snapshot. Only full rows or the fields
 * that changed; `bankCode` here is in BBAN positions like schwifty's.
 */
const RELEASE_DELTAS: Record<
  string,
  {
    release: number;
    note: string;
    row: Partial<SchwiftyRow> & { bank?: [number, number] };
  }
> = {
  // r99 (Dec 2024): "HN added". schwifty carries it only in overwrite.json.
  HN: {
    release: 99,
    note: "Honduras added",
    row: {
      country: "HN",
      bban_spec: "4!a20!n",
      iban_spec: "HN2!n4!a20!n",
      iban_length: 28,
      bank: [0, 4],
    },
  },
  // Yemen, effective Jul 2024, in the registry by r99. Also overwrite-only upstream.
  YE: {
    release: 99,
    note: "Yemen in the registry (effective Jul 2024)",
    row: {
      country: "YE",
      bban_spec: "4!a4!n18!c",
      iban_spec: "YE2!n4!a4!n18!c",
      iban_length: 30,
      bank: [0, 4],
    },
  },
  // r103 (Sep 2026): "BR updated": the bank code became alphanumeric (8!c)
  // and the account-type character 1!c, effective Aug 2026.
  BR: {
    release: 103,
    note: "bank code 8!c, account type 1!c",
    row: { bban_spec: "8!c5!n10!n1!c1!c", iban_spec: "BR2!n8!c5!n10!n1!c1!c" },
  },
};

/** Example IBANs for registry countries php-iban does not carry (from the SWIFT registry PDF). */
const EXTRA_EXAMPLES: Record<string, string> = {
  FK: "FK88SC123456789012",
  LY: "LY83002048000020100120361",
  MN: "MN121234123456789123",
  SO: "SO211000001001000100141",
};

function arg(name: string): string {
  const i = process.argv.indexOf(name);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  if (!v) {
    console.error(
      `missing ${name}; see the header of scripts/gen-iban-registry.ts`,
    );
    process.exit(64);
  }
  return v;
}

function structureRe(bban: string): RegExp {
  let out = "";
  for (const m of bban.matchAll(/(\d+)!([nac])/g)) {
    const cls = m[2] === "n" ? "[0-9]" : m[2] === "a" ? "[A-Z]" : "[A-Z0-9]";
    out += `${cls}{${m[1]}}`;
  }
  return new RegExp(`^${out}$`);
}

function bbanLength(bban: string): number {
  let n = 0;
  for (const m of bban.matchAll(/(\d+)!([nac])/g)) n += Number(m[1]);
  if (bban.replace(/\d+![nac]/g, "") !== "")
    throw new Error(`unparsable BBAN ${bban}`);
  return n;
}

function mod97(iban: string): number {
  let r = 0;
  for (const ch of iban.slice(4) + iban.slice(0, 4)) {
    const v = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of v) r = (r * 10 + Number(d)) % 97;
  }
  return r;
}

const dir = arg("--schwifty");
const generated = JSON.parse(
  readFileSync(join(dir, "generated.json"), "utf8"),
) as Record<string, SchwiftyRow>;

const examples = new Map<string, string>();
{
  const lines = readFileSync(arg("--examples"), "utf8").split("\n");
  const head = (lines[0] ?? "").split("|");
  const cc = head.indexOf("country_code");
  const ex = head.indexOf("iban_example");
  if (cc < 0 || ex < 0) throw new Error("examples file: unexpected header");
  for (const line of lines.slice(1)) {
    const f = line.split("|");
    if (f[cc] && f[ex]) examples.set(f[cc], f[ex]);
  }
}
for (const [k, v] of Object.entries(EXTRA_EXAMPLES))
  if (!examples.has(k)) examples.set(k, v);

const source: Record<string, SchwiftyRow & { bank?: [number, number] }> = {};
for (const [code, row] of Object.entries(generated)) {
  // A territory listed under its own code but with its state's IBAN prefix.
  if (!row.iban_spec.startsWith(code)) continue;
  source[code] = { ...row };
}
for (const [code, d] of Object.entries(RELEASE_DELTAS)) {
  source[code] = { ...(source[code] ?? {}), ...d.row } as SchwiftyRow;
}

const rows: Row[] = [];
for (const code of Object.keys(source).sort()) {
  const s = source[code]!;
  const len = s.iban_length;
  if (bbanLength(s.bban_spec) + 4 !== len)
    throw new Error(`${code}: BBAN ${s.bban_spec} does not add up to ${len}`);
  const bank = s.bank ?? s.positions?.bank_code ?? null;
  const example = examples.get(code);
  if (!example) throw new Error(`${code}: no example IBAN`);
  if (example.length !== len)
    throw new Error(`${code}: example ${example} is not ${len} long`);
  if (!structureRe(s.bban_spec).test(example.slice(4)))
    throw new Error(
      `${code}: example ${example} does not match ${s.bban_spec}`,
    );
  if (mod97(example) !== 1)
    throw new Error(`${code}: example ${example} fails mod-97`);
  rows.push({
    code,
    length: len,
    bban: s.bban_spec,
    bankCode: bank && bank[1] > bank[0] ? [bank[0] + 4, bank[1] + 4] : null,
    example,
  });
}
if (rows.length < 85)
  throw new Error(`suspiciously few countries: ${rows.length}`);

const deltaLines = Object.entries(RELEASE_DELTAS)
  .map(([k, d]) => `//   ${k}: r${d.release}, ${d.note}`)
  .join("\n");

const body = `// GENERATED by scripts/gen-iban-registry.ts — do not edit by hand.
// SWIFT IBAN Registry release ${RELEASE} (${RELEASE_DATE}), ${rows.length} countries.
// Transcribed via schwifty 2026.7.3 (generated from SWIFT's registry file) and
// php-iban ad2dca24 (example IBANs); later registry changes applied by the script:
${deltaLines}
//
// Per country: the IBAN length, the BBAN structure in SWIFT notation (n digit,
// a upper-case letter, c either; "8!n" = exactly 8), the bank identifier in
// raw IBAN positions (end exclusive; null where the registry names none) and
// the registry's example IBAN. Territories use their state's code, so there
// is no GF or JE row.

export interface IbanCountrySpec {
  code: string;
  length: number;
  bban: string;
  bankCode: readonly [number, number] | null;
  example: string;
}

export const IBAN_REGISTRY_RELEASE = ${RELEASE};

export const IBAN_REGISTRY: Readonly<Record<string, IbanCountrySpec>> = Object.freeze({
${rows
  .map(
    (r) =>
      `  ${r.code}: { code: "${r.code}", length: ${r.length}, bban: "${r.bban}", bankCode: ${
        r.bankCode ? `[${r.bankCode[0]}, ${r.bankCode[1]}]` : "null"
      }, example: "${r.example}" },`,
  )
  .join("\n")}
});
`;
writeFileSync(OUT, body);
console.log(`wrote ${rows.length} countries (release ${RELEASE}) to ${OUT}`);
