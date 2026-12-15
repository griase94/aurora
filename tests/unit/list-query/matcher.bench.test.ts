// @vitest-environment node
/**
 * Budget: the client matcher answers a query over 2,000 members in at most
 * 8 ms at p95 (Node). The UI budget (keystroke to paint ≤ 50 ms p95 on a
 * throttled phone) is measured in e2e; this keeps the engine honest without a
 * browser. 30 realistic queries, each timed over several runs.
 *
 * Timed in CPU time, not wall-clock time. This runs in the gating
 * unit-fast job on a shared 2-vCPU runner, where the process waits for a core
 * now and then: a wall clock counted that wait as the matcher's (p95 8.4 ms on
 * a run whose median was a fraction of a millisecond). CPU time counts only
 * what this process computed, which is what the budget is about.
 */
import { describe, expect, it } from "vitest";
import { parse, buildIndex, runClientQuery } from "@aurora/svelte/query";
import type { ListQueryDef } from "@aurora/svelte/query";
import { largeVerein } from "../../../apps/docs/src/lib/kit/fixtures/list-query/large-verein.js";

const BUDGET_P95_MS = 8;

/** CPU milliseconds (user + system) this process spends running `fn`. */
function cpuMs(fn: () => unknown): number {
  const start = process.cpuUsage();
  fn();
  const { user, system } = process.cpuUsage(start);
  return (user + system) / 1000;
}

const DEF: ListQueryDef = {
  key: "bench-mitglieder",
  mode: "client",
  search: {
    fields: [
      { key: "name", label: "Name", kind: "text" },
      { key: "email", label: "E-Mail", kind: "text" },
      { key: "telefon", label: "Telefon", kind: "text" },
    ],
  },
  facets: [
    {
      kind: "enum",
      key: "beitrag",
      label: "Beitrag",
      options: [
        { value: "offen", label: "Offen" },
        { value: "ueberfaellig", label: "Überfällig" },
        { value: "bezahlt", label: "Bezahlt" },
        { value: "befreit", label: "Befreit" },
      ],
      quick: true,
    },
    {
      kind: "enum",
      key: "role",
      label: "Mitgliedsart",
      options: [
        { value: "mitglied", label: "Mitglied" },
        { value: "fördermitglied", label: "Fördermitglied" },
        { value: "vorstand", label: "Vorstand" },
        { value: "helfer", label: "Helfer" },
        { value: "kassenwart", label: "Kassenwart" },
        { value: "schriftfuehrer", label: "Schriftführer" },
      ],
    },
    {
      kind: "enum",
      key: "status",
      label: "Status",
      options: [
        { value: "aktiv", label: "Aktiv" },
        { value: "ausgetreten", label: "Ausgetreten" },
      ],
    },
    { kind: "date-range", key: "eintrittsDatum", label: "Eintritt" },
  ],
  sort: [{ key: "nachname", label: "Name" }],
  sum: { field: "offenCents" },
  pageSize: 100,
  noun: { one: "Mitglied", many: "Mitglieder" },
};

const QUERIES = [
  "q=a",
  "q=an",
  "q=ann",
  "q=anna",
  "q=anna+m",
  "q=anna+mu",
  "q=anna+mueller",
  "q=Müller",
  "q=Mueller",
  "q=weiss",
  "q=ö",
  "q=öz",
  "q=oeztuerk",
  "q=89",
  "q=99998",
  "q=example.org",
  "q=hohenzollern",
  "q=von+hohen",
  "q=maximiliane+von",
  "beitrag=offen",
  "beitrag=offen,ueberfaellig&status=aktiv",
  "q=mu&beitrag=offen",
  "role=vorstand,kassenwart",
  "eintrittsDatumFrom=2020-01-01",
  "q=zz",
  "q=xyzzy",
  "q=j%C3%B6rg&sort=nachname",
  "sort=nachname&dir=desc",
  "q=m&role=mitglied&status=aktiv",
  "q=gross+groß",
];

describe("matcher benchmark", () => {
  it(`answers each of ${QUERIES.length} queries over 2,000 members within ${BUDGET_P95_MS} ms p95`, () => {
    const { members } = largeVerein();
    const index = buildIndex(DEF, members);
    const states = QUERIES.map((q) => parse(DEF, q));
    // Warm up the JIT the way a session would after its first keystrokes.
    for (let i = 0; i < 3; i++)
      for (const s of states) runClientQuery(index, s);

    const samples: number[] = [];
    for (let round = 0; round < 5; round++) {
      for (const s of states) {
        samples.push(cpuMs(() => runClientQuery(index, s)));
      }
    }
    samples.sort((a, b) => a - b);
    const p95 = samples[Math.floor(samples.length * 0.95)]!;
    console.log(
      `[matcher.bench] p95 ${p95.toFixed(2)} ms CPU, median ${samples[Math.floor(samples.length / 2)]!.toFixed(2)} ms over ${samples.length} runs`,
    );
    expect(p95).toBeLessThanOrEqual(BUDGET_P95_MS);
  });

  it("builds the index for 2,000 members in well under a frame budget per load", () => {
    const { members } = largeVerein();
    const ms = cpuMs(() => buildIndex(DEF, members));
    console.log(`[matcher.bench] buildIndex ${ms.toFixed(1)} ms CPU`);
    expect(ms).toBeLessThan(250);
  });
});
