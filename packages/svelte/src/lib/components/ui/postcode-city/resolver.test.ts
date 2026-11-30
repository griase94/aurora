import { describe, expect, it, vi } from "vitest";
import { POSTCODE_FIXTURE, fixtureResolver } from "./postcode-fixture.js";
import {
  cleanResolution,
  createPostcodeLookup,
  tableResolver,
  withLatency,
  type PostcodeResolution,
  type ResolvePostcode,
} from "./resolver.js";

const live = () => new AbortController().signal;

/** A resolver whose answers the test releases by hand. */
function manual() {
  const pending: Array<{
    code: string;
    signal: AbortSignal;
    answer: (r: PostcodeResolution) => void;
    fail: (e: unknown) => void;
  }> = [];
  const resolve: ResolvePostcode = (_country, code, signal) =>
    new Promise((answer, fail) => pending.push({ code, signal, answer, fail }));
  return { resolve, pending };
}

describe("the resolver contract", () => {
  it("the fixture answers every shape the field handles", async () => {
    expect(await fixtureResolver("DE", "80331", live())).toEqual(["München"]);
    expect(await fixtureResolver("DE", "01067", live())).toEqual(["Dresden"]);
    expect((await fixtureResolver("DE", "23730", live())).length).toBe(4);
    expect(
      (await fixtureResolver("DE", "24594", live())).length,
    ).toBeGreaterThan(4);
    expect(await fixtureResolver("DE", "99999", live())).toBe("unknown");
    expect(await fixtureResolver("AT", "1010", live())).toEqual(["Wien"]);
    expect(await fixtureResolver("CH", "8001", live())).toEqual(["Zürich"]);
    expect(await fixtureResolver("FR", "75001", live())).toBe("unsupported");
  });

  it("fixture keys are postcodes of the right length, as text", () => {
    const lengths = { DE: 5, AT: 4, CH: 4 } as const;
    for (const [country, table] of Object.entries(POSTCODE_FIXTURE))
      for (const code of Object.keys(table ?? {}))
        expect(code).toMatch(
          new RegExp(`^\\d{${lengths[country as keyof typeof lengths]}}$`),
        );
  });

  it("a table resolver rejects an already aborted signal", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      tableResolver({})("DE", "80331", controller.signal),
    ).rejects.toMatchObject({
      name: "AbortError",
    });
  });

  it("cleanResolution tidies names and maps nothing to 'unknown'", () => {
    expect(
      cleanResolution([" Bad  Aibling ", "Bad Aibling", "", "Lenggries"]),
    ).toEqual(["Bad Aibling", "Lenggries"]);
    expect(cleanResolution([])).toBe("unknown");
    expect(cleanResolution(["  "])).toBe("unknown");
    expect(cleanResolution("unknown")).toBe("unknown");
    expect(cleanResolution("unsupported")).toBe("unsupported");
    expect(cleanResolution(null as unknown as PostcodeResolution)).toBe(
      "unknown",
    );
  });
});

describe("createPostcodeLookup", () => {
  it("resolves to an outcome, cleaned", async () => {
    const lookup = createPostcodeLookup(
      tableResolver({ DE: { "80331": ["München", "München"] } }),
    );
    expect(await lookup.lookup("DE", "80331")).toEqual({
      status: "resolved",
      country: "DE",
      code: "80331",
      result: ["München"],
    });
  });

  it("aborts the lookup in flight when the next one starts", async () => {
    const m = manual();
    const lookup = createPostcodeLookup(m.resolve);
    const first = lookup.lookup("DE", "80331");
    const second = lookup.lookup("DE", "10115");
    expect(m.pending[0]?.signal.aborted).toBe(true);
    expect(m.pending[1]?.signal.aborted).toBe(false);
    m.pending[1]?.answer(["Berlin"]);
    m.pending[0]?.fail(
      Object.assign(new Error("aborted"), { name: "AbortError" }),
    );
    expect(await first).toMatchObject({ status: "aborted", code: "80331" });
    expect(await second).toMatchObject({
      status: "resolved",
      result: ["Berlin"],
    });
  });

  it("an answer that ignores its signal and arrives late is still reported as aborted", async () => {
    const m = manual();
    const lookup = createPostcodeLookup(m.resolve);
    const first = lookup.lookup("DE", "80331");
    const second = lookup.lookup("DE", "10115");
    m.pending[0]?.answer(["München"]);
    expect(await first).toMatchObject({ status: "aborted" });
    m.pending[1]?.answer(["Berlin"]);
    expect(await second).toMatchObject({ status: "resolved" });
    // …but the late answer was still true for its code, so it is cached.
    expect(lookup.peek("DE", "80331")).toEqual(["München"]);
  });

  it("cancel() aborts (the person typed on, or the field unmounted)", async () => {
    const m = manual();
    const lookup = createPostcodeLookup(m.resolve);
    const pending = lookup.lookup("DE", "80331");
    lookup.cancel();
    expect(m.pending[0]?.signal.aborted).toBe(true);
    m.pending[0]?.answer(["München"]);
    expect(await pending).toMatchObject({ status: "aborted" });
  });

  it("an error or offline becomes 'failed', never a throw and never 'unknown'", async () => {
    const offline = new TypeError("Failed to fetch");
    const lookup = createPostcodeLookup(() => Promise.reject(offline));
    expect(await lookup.lookup("DE", "80331")).toEqual({
      status: "failed",
      country: "DE",
      code: "80331",
      error: offline,
    });
    expect(lookup.peek("DE", "80331")).toBeUndefined();
  });

  it("settled answers are cached per country and code; errors are not", async () => {
    const resolve = vi.fn(tableResolver({ DE: { "80331": ["München"] } }));
    const lookup = createPostcodeLookup(resolve);
    await lookup.lookup("DE", "80331");
    await lookup.lookup("DE", "80331");
    await lookup.lookup("DE", "99999");
    await lookup.lookup("DE", "99999");
    expect(resolve).toHaveBeenCalledTimes(2);
    expect(lookup.peek("DE", "80331")).toEqual(["München"]);
    expect(lookup.peek("DE", "99999")).toBe("unknown");
    expect(lookup.peek("AT", "80331")).toBeUndefined();
  });

  it("the cache is bounded, oldest first out", async () => {
    const lookup = createPostcodeLookup(tableResolver({ DE: {} }), {
      cacheSize: 2,
    });
    await lookup.lookup("DE", "11111");
    await lookup.lookup("DE", "22222");
    await lookup.lookup("DE", "33333");
    expect(lookup.peek("DE", "11111")).toBeUndefined();
    expect(lookup.peek("DE", "33333")).toBe("unknown");
  });

  it("a cache hit also supersedes the lookup in flight", async () => {
    const m = manual();
    const lookup = createPostcodeLookup(m.resolve);
    const first = lookup.lookup("DE", "80331");
    m.pending[0]?.answer(["München"]);
    await first;
    const slow = lookup.lookup("DE", "10115");
    const hit = lookup.lookup("DE", "80331");
    expect(m.pending[1]?.signal.aborted).toBe(true);
    m.pending[1]?.answer(["Berlin"]);
    expect(await slow).toMatchObject({ status: "aborted" });
    expect(await hit).toMatchObject({
      status: "resolved",
      result: ["München"],
    });
  });
});

describe("withLatency", () => {
  it("delays the answer and honours abort", async () => {
    vi.useFakeTimers();
    try {
      const slow = withLatency(fixtureResolver, 300);
      const ok = slow("DE", "80331", live());
      await vi.advanceTimersByTimeAsync(300);
      expect(await ok).toEqual(["München"]);

      const controller = new AbortController();
      const gone = slow("DE", "80331", controller.signal);
      controller.abort();
      await expect(gone).rejects.toMatchObject({ name: "AbortError" });
    } finally {
      vi.useRealTimers();
    }
  });
});
