/**
 * Where an app hands Aurora the page's address, a plain `URL` and
 * SvelteKit 3's `page.url` (a read-only URL: its `searchParams` has no
 * `append`, `delete`, `set` or `sort`) must both type-check. The probe below
 * is compiled with the real sources; its own diagnostics must be empty.
 * (The Atlas snippet check proves the same against an installed SvelteKit 3;
 * this one runs on the default lane, with no SvelteKit 3 installed.)
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { asURL } from "./readonly-url.js";

const LIB = join(import.meta.dirname, "../../..");
const at = (path: string) => JSON.stringify(join(LIB, path));

// SvelteKit 3's type of `page.url`, as its types/index.d.ts declares it.
const PROBE = `
import { createListQuery, type ListQueryController } from ${at("components/ui/list-query/controller.ts")};
import { createServerList } from ${at("components/ui/list-query/server-list.ts")};
import { isCountOnly, parse, withState } from ${at("engines/query/codec.ts")};
import { matchNav } from ${at("nav/match.ts")};
import type { NavMatch } from ${at("nav/types.ts")};

type KitReadonlyURLSearchParams = Omit<URLSearchParams, "set" | "append" | "delete" | "sort">;
type KitReadonlyURL = Readonly<Omit<URL, "searchParams"> & { searchParams: KitReadonlyURLSearchParams }>;
type KitPageUrl = KitReadonlyURL & { readonly pathname: string };

declare const kit: KitPageUrl;
declare const plain: URL;

for (const url of [kit, plain]) {
  const a: Parameters<typeof createListQuery>[1] = url;
  const b: Parameters<ListQueryController<unknown>["update"]>[0] = url;
  const c: Parameters<typeof parse>[1] = url;
  const h: Parameters<typeof withState>[2] = url;
  const i: Parameters<typeof isCountOnly>[0] = url;
  const d: Parameters<typeof matchNav>[1] = url;
  type List = ReturnType<typeof createServerList<unknown>>;
  const e: Parameters<List["load"]>[0] = url;
  const f: Parameters<List["accept"]>[0] = url;
  const g: Parameters<List["attach"]>[2] = url;
  void [a, b, c, d, e, f, g, h, i];
}

// What an app writes against URL keeps fitting: the callbacks Aurora calls.
const match: NavMatch = (u: URL) => u.searchParams.has("x");
const fetchResult: Parameters<typeof createServerList<unknown>>[0]["fetchResult"] =
  async (u: URL) => { u.searchParams.sort(); return null as never; };
void [match, fetchResult];
`;

describe("a URL Aurora only reads", () => {
  it("accepts a plain URL and SvelteKit 3's read-only page.url", () => {
    const dir = mkdtempSync(join(tmpdir(), "aurora-readonly-url-"));
    try {
      const probe = join(dir, "probe.ts");
      writeFileSync(probe, PROBE);
      const program = ts.createProgram([probe], {
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        allowImportingTsExtensions: true,
        lib: ["lib.esnext.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
        types: [],
      });
      const errors = ts
        .getPreEmitDiagnostics(program, program.getSourceFile(probe))
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
      expect(errors).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("hands a callback the same URL, and a read-only one as a copy", () => {
    const url = new URL("https://example.test/a?b=1");
    expect(asURL(url)).toBe(url);
    const readOnly = {
      href: url.href,
      origin: url.origin,
      protocol: url.protocol,
      host: url.host,
      hostname: url.hostname,
      port: url.port,
      pathname: url.pathname,
      search: url.search,
      hash: url.hash,
      searchParams: url.searchParams,
      toString: () => url.href,
    };
    const copy = asURL(readOnly);
    expect(copy).toBeInstanceOf(URL);
    expect(copy.href).toBe(url.href);
  });
});
