import { beforeAll, describe, expect, it } from "vitest";
import { loadIbanRegistry } from "./iban.js";
import { createBankLookup, type ResolveBank } from "./bank-lookup.js";
import type { BankLookup } from "./iban.js";

type Answer = Awaited<ReturnType<ResolveBank>>;

/** A resolver whose calls resolve only when the test says so. */
function manual() {
  const calls: {
    cc: string;
    code: string;
    signal: AbortSignal;
    answer: (a: Answer) => void;
    fail: () => void;
  }[] = [];
  const resolve: ResolveBank = (cc, code, signal) =>
    new Promise((res, rej) => {
      calls.push({
        cc,
        code,
        signal,
        answer: res,
        fail: () => rej(new Error("offline")),
      });
    });
  return { calls, resolve };
}

const tick = () => new Promise((r) => setTimeout(r, 0));


// The bank code range comes from the registry, a lazy chunk.
beforeAll(() => loadIbanRegistry());

describe("bank lookup", () => {
  it("asks only once the bank code is complete, and once per code", async () => {
    const r = manual();
    const seen: BankLookup[] = [];
    const lookup = createBankLookup(r.resolve, (s) => seen.push(s));
    lookup.update("DE893704004");
    expect(r.calls).toHaveLength(0);
    lookup.update("DE8937040044");
    lookup.update("DE89370400440");
    lookup.update("DE893704004405");
    expect(r.calls).toHaveLength(1);
    expect(r.calls[0]).toMatchObject({ cc: "DE", code: "37040044" });
    expect(lookup.state).toEqual({ status: "pending" });
    r.calls[0]!.answer({ name: "Commerzbank", bic: "COBADEFFXXX" });
    await tick();
    expect(lookup.state).toEqual({
      status: "found",
      name: "Commerzbank",
      bic: "COBADEFFXXX",
    });
    expect(seen.map((s) => s.status)).toEqual(["pending", "found"]);
  });

  it("aborts the call for an old code, and its late answer never counts", async () => {
    const r = manual();
    const lookup = createBankLookup(r.resolve, () => {});
    lookup.update("DE8937040044");
    lookup.update("DE893704004"); // backspace into the code
    expect(r.calls[0]!.signal.aborted).toBe(true);
    expect(lookup.state).toEqual({ status: "idle" });
    lookup.update("DE8937040045");
    expect(r.calls).toHaveLength(2);
    r.calls[0]!.answer({ name: "Commerzbank" });
    await tick();
    expect(lookup.state).toEqual({ status: "pending" });
    r.calls[1]!.answer("unknown");
    await tick();
    expect(lookup.state).toEqual({ status: "unknown" });
  });

  it("remembers answers per code: retyping the same code asks nobody", async () => {
    const r = manual();
    const lookup = createBankLookup(r.resolve, () => {});
    lookup.update("DE8937040044");
    r.calls[0]!.answer({ name: "Commerzbank" });
    await tick();
    lookup.update("DE89370400");
    lookup.update("DE8937040044");
    expect(r.calls).toHaveLength(1);
    expect(lookup.state).toEqual({ status: "found", name: "Commerzbank" });
  });

  it("an error is quiet (status error), unsupported is its own answer", async () => {
    const r = manual();
    const lookup = createBankLookup(r.resolve, () => {});
    lookup.update("DE8937040044");
    r.calls[0]!.fail();
    await tick();
    expect(lookup.state).toEqual({ status: "error" });
    lookup.update("AT611904300234573201");
    r.calls[1]!.answer("unsupported");
    await tick();
    expect(lookup.state).toEqual({ status: "unsupported" });
  });

  it("without a resolver nothing is asked; dispose aborts what is in flight", () => {
    const none = createBankLookup(undefined, () => {});
    none.update("DE8937040044");
    expect(none.state).toEqual({ status: "idle" });
    const r = manual();
    const lookup = createBankLookup(r.resolve, () => {});
    lookup.update("DE8937040044");
    lookup.dispose();
    expect(r.calls[0]!.signal.aborted).toBe(true);
  });
});
