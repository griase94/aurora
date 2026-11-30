/**
 * The kit's Inbox def sums what is still to be paid back: a rejected
 * Auslage counts in the hits and in no sum, on the client matcher as
 * on the server's `columns.sum` (a CASE that is NULL for them).
 */
import { describe, it, expect } from "vitest";
import { buildIndex, runClientQuery, parse } from "@aurora/svelte/query";
import {
  KIT_INBOX_DEF,
  auslageGet,
  kitVerein,
} from "../../../apps/docs/src/lib/kit/fixtures/list-query/defs.js";

const rows = kitVerein().verein.auslagen;
const index = buildIndex(KIT_INBOX_DEF, rows, { get: auslageGet });

describe("KIT_INBOX_DEF sum", () => {
  it("is labelled „zu erstatten“", () => {
    expect(
      KIT_INBOX_DEF.sum && "label" in KIT_INBOX_DEF.sum
        ? KIT_INBOX_DEF.sum.label
        : "",
    ).toBe("zu erstatten");
  });

  it("counts rejected Auslagen in the hits and in no sum", () => {
    const rejected = runClientQuery(
      index,
      parse(KIT_INBOX_DEF, "status=abgelehnt"),
    );
    expect(rejected.total).toBeGreaterThan(0);
    expect(rejected.sumCents).toBe(0);
    const mixed = runClientQuery(
      index,
      parse(KIT_INBOX_DEF, "status=geprueft,abgelehnt"),
    );
    const geprueft = rows
      .filter((a) => a.status === "geprueft")
      .reduce((sum, a) => sum + a.betragCents, 0);
    expect(mixed.sumCents).toBe(geprueft);
  });
});
