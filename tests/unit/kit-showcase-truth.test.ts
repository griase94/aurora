/**
 * The meta Atlas prints about a component must be true ("an untrue claim about a component" is a hard gate):
 *
 *  1. Status is kit:gen's: every entry's mark is the status kit:gen measured
 *     for its folder, and every rung of the reason ladder has an English
 *     sentence, so German prose never leaks into EN chrome.
 *  2. Snippets: a control the usage snippet prints as a prop is a prop of the
 *     component (kit:gen's sourceFacts, the parser the Handbook uses) or an
 *     HTML attribute it forwards. A snippet can never invent an API.
 *  3. The light index (read from each entry's AST) and the lazy entry agree
 *     on the fields the chrome reads before the entry loads.
 *  4. Commit subjects are marked lang="de" by function words, not umlauts.
 *  5. Plurals come from the string layer, in both languages.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ViteDevServer } from "vite";
import { ensureKitGen } from "./helpers/ensure-kit-gen";
import { itApp } from "./helpers/scan-roots";
import {
  buildIndex,
  buildApi,
} from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index";
import { isGerman } from "../../apps/docs/src/lib/kit/showcase/lang";

const REPO = resolve(__dirname, "..", "..");
const CONFIG = join(REPO, "apps/docs/src/lib/kit/showcase/vite.config.ts");

/**
 * A Vite SSR load of every specimen makes this file take about 25 s on its own,
 * too slow for the lane people iterate with. It runs in the `atlas` CI
 * job and with `pnpm test:atlas:unit` (ATLAS_JOB=1); a plain
 * `pnpm test:fast` reports it skipped.
 */
const RUN = process.env["ATLAS_JOB"] === "1";

type Meta = typeof import("../../apps/docs/src/lib/kit/showcase/meta");
type Strings =
  typeof import("../../apps/docs/src/lib/kit/showcase/i18n/strings");
type Entry =
  import("../../apps/docs/src/lib/kit/showcase/contract").ShowcaseEntry;
let server: ViteDevServer;
let meta: Meta;
let strings: Strings;
let entries: Entry[] = [];

beforeAll(async () => {
  if (!RUN) return;
  ensureKitGen(REPO);
  const { createServer } = await import("vite");
  process.env["SHOWCASE_MANIFEST_PASS"] = "1";
  server = await createServer({
    configFile: CONFIG,
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  meta = (await server.ssrLoadModule(
    join(REPO, "apps/docs/src/lib/kit/showcase/meta.ts"),
  )) as Meta;
  strings = (await server.ssrLoadModule(
    join(REPO, "apps/docs/src/lib/kit/showcase/i18n/strings.ts"),
  )) as Strings;
  entries = (
    (await server.ssrLoadModule(
      join(REPO, "apps/docs/src/lib/kit/showcase/registry-eager.ts"),
    )) as { ENTRIES: Entry[] }
  ).ENTRIES;
}, 120_000);

afterAll(async () => {
  await server?.close();
  delete process.env["SHOWCASE_MANIFEST_PASS"];
});

describe.skipIf(!RUN)("status is kit:gen's [atlas job only]", () => {
  it("every entry's mark is the status kit:gen measured for its folder", () => {
    const rows = JSON.parse(
      readFileSync(
        join(REPO, "apps/docs/src/lib/kit/generated/kit-status.json"),
        "utf8",
      ),
    ) as { folder: string; status: "stable" | "gap" | "unverified" }[];
    const byFolder = new Map(rows.map((r) => [r.folder, r.status]));
    const MARK = { stable: "stable", gap: "gap", unverified: "unreviewed" };
    const off: string[] = [];
    for (const i of meta.INDEX) {
      if (!i.meta) continue;
      const s = meta.statusFor(i.file, true);
      const target = (
        meta.REGISTER.find((r) => r.file === i.file)?.target ?? i.file
      ).replace(/\/$/, "");
      const kit = byFolder.get(target) ?? byFolder.get(i.file);
      if (!kit) {
        if (s.kind !== "unlisted")
          off.push(`${i.id}: no kit row, says ${s.kind}`);
        continue;
      }
      // A deprecated alias says what to use instead; it is never graded.
      if (i.meta.deprecated) {
        if (s.mark !== "deprecated")
          off.push(`${i.id}: deprecated, shows ${s.mark}`);
        continue;
      }
      // A folder of several components (RegisterRow.own) is graded per
      // component on kit:gen's ladder: the folder's tests and guards, the
      // component's own story, callers and dated gaps.
      const row = meta.REGISTER.find((r) => r.file === i.file);
      const full = meta.KIT_STATUS.find((r) => r.folder === target);
      const own = row?.own;
      const want =
        own && full && "guards" in full
          ? (() => {
              const k = meta.reasonKind({
                ...full,
                hasStory: own.story,
                gaps: own.gaps,
                // Apps' call sites from the adoption snapshot count too.
                callers: own.callers.length + (own.adopted ?? 0),
              });
              return k === "gaps"
                ? "gap"
                : k === "local" || k === "full"
                  ? "stable"
                  : "unreviewed";
            })()
          : MARK[kit];
      if (s.mark !== want)
        off.push(
          `${i.id}: kit:gen says ${want}${row?.own ? " (own rung)" : ""}, Atlas shows ${s.mark}`,
        );
    }
    expect(off).toEqual([]);
  });
  it("every rung has an English sentence, with no German word in it", () => {
    for (const kind of [
      "noStory",
      "noTest",
      "fewCallers",
      "gaps",
      "local",
      "full",
      "unlisted",
    ] as const) {
      const en = meta.reasonText(kind, {
        guards: ["a", "b"],
        callers: 1,
        gaps: 2,
      });
      expect(en, kind).not.toMatch(/Aufrufer|Wächter|Story fehlt|kein/);
      expect(en.length, kind).toBeGreaterThan(3);
    }
  });
  it("no status reason on the index falls through untranslated", () => {
    for (const i of meta.INDEX) {
      const s = meta.statusFor(i.file, true);
      expect(s.reason, i.id).not.toMatch(
        /Aufrufer|Wächter|kein Test|keine Story/,
      );
    }
  });
  // The callers are an application's imports: a tree without one has none to count.
  itApp(
    "callers are measured, never a default 0 for a component that has callers",
    () => {
      // Route-independent: the component with the most callers in kit:gen's own
      // count, whichever that is today (a routes-only PR does not run this job,
      // so the test must not pin a route's import).
      const callers = JSON.parse(
        readFileSync(
          join(REPO, "apps/docs/src/lib/kit/generated/kit-callers.json"),
          "utf8",
        ),
      ) as Record<string, string[]>;
      const top = Object.entries(callers)
        .sort((a, b) => b[1].length - a[1].length)
        .map(([folder, list]) => ({
          list,
          item: meta.INDEX.find(
            (i) => i.meta && i.file.startsWith(`${folder}/`),
          ),
        }))
        .find((x) => x.item);
      expect(top?.list.length).toBeGreaterThan(0);
      expect(meta.statusFor(top!.item!.file, true).callers).toBeGreaterThan(0);
    },
  );
  it("the reason sentence counts exactly the guards the page lists", () => {
    const off: string[] = [];
    for (const i of meta.INDEX) {
      const s = meta.statusFor(i.file, true);
      if (s.kind !== "full") continue;
      const said = Number(/(\d+) guard tests?/.exec(s.reason)?.[1] ?? NaN);
      if (said !== s.guards.length)
        off.push(`${i.id}: says ${said}, lists ${s.guards.length}`);
    }
    expect(off).toEqual([]);
  });
});

describe.skipIf(!RUN)(
  "the usage snippet names real props [atlas job only]",
  () => {
    // An entry without its own `code()` prints its controls as props of the
    // component (snippetFor; `label` becomes the children). Each one must be a
    // prop kit:gen's parser finds on the component, or an HTML attribute the
    // component forwards. An entry that drives the stage some other way (a row
    // count, a sub-part's prop) writes its own `code()`.
    const HTML = new Set([
      "disabled",
      "readonly",
      "placeholder",
      "value",
      "rows",
      "name",
      "id",
      "type",
      "required",
    ]);
    it("every control printed as a prop exists", () => {
      const idx = buildIndex(REPO);
      const api = buildApi(REPO, idx.entries);
      const invented: string[] = [];
      for (const e of entries) {
        const a = api[e.source];
        if (!a || e.code) continue;
        const names = new Set(a.props.map((p) => p.name));
        for (const k of Object.keys(e.controls ?? {})) {
          if (k === "label" || names.has(k) || (a.forwards && HTML.has(k)))
            continue;
          invented.push(`${e.id}: control "${k}" is not a prop of ${e.source}`);
        }
      }
      expect(invented).toEqual([]);
    }, 120_000);
  },
);

describe.skipIf(!RUN)("index and entry agree [atlas job only]", () => {
  it("the AST index matches every loaded entry", () => {
    const idx = buildIndex(REPO);
    const byId = new Map(idx.entries.map((m) => [m.id, m]));
    for (const e of entries) {
      const m = byId.get(e.id);
      expect(m, e.id).toBeDefined();
      expect(
        [m!.title, m!.group, m!.source, m!.importFrom, m!.summary?.en],
        e.id,
      ).toEqual([e.title, e.group, e.source, e.importFrom, e.summary?.en]);
    }
    expect(idx.entries.length).toBe(entries.length);
  });
});

describe.skipIf(!RUN)("language of source text [atlas job only]", () => {
  it("reads function words, not umlauts", () => {
    expect(
      isGerman("G3 DSGVO – die Auskunft zählt, das PDF kommt vom Endpoint"),
    ).toBe(true);
    expect(isGerman("ELEVATION-PASS – die Nacht war gegen die Karte")).toBe(
      true,
    );
    expect(isGerman("The Prüfmaske makes a missing Beleg the loud case")).toBe(
      false,
    );
    expect(
      isGerman("A donation can be collected from people nobody recorded"),
    ).toBe(false);
  });
});

describe.skipIf(!RUN)("plurals [atlas job only]", () => {
  it("one and many, in English and German", () => {
    const s = "{n, plural, =0 {no callers} one {# caller} other {# callers}}";
    expect(strings.format(s, "en", { n: 0 })).toBe("no callers");
    expect(strings.format(s, "en", { n: 1 })).toBe("1 caller");
    expect(strings.format(s, "en", { n: 7 })).toBe("7 callers");
    expect(
      strings.format("{n, plural, one {# Treffer} other {# Treffer}}", "de", {
        n: 1,
      }),
    ).toBe("1 Treffer");
  });
  it("the component page's caller count uses a plural form", () => {
    expect(strings.STRINGS["cp.callers"].en).toContain("plural");
  });
});
