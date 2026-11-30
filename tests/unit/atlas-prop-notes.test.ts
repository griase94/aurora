// @vitest-environment node
/**
 * Every required prop on an Atlas page says what it takes (22 required rows ended in "—": ConfirmDialog.title, GateLine.label, the
 * `year` of three charts). The note comes from the prop's JSDoc in the
 * component source (the one place kit:gen, kit.json and the Handbook read),
 * from the entry's own `props` notes, or from a name every kit component
 * shares the meaning of (children, class, on…). A literal union counts too:
 * the page prints "One of …".
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildApi,
  buildIndex,
} from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "../..");
ensureKitGen(REPO);
const entries = buildIndex(REPO).entries;
const api = buildApi(REPO, entries);

/** Mirrors ComponentPage's conventionalNote: names with one meaning kit-wide. */
const CONVENTIONAL =
  /^(class|data-testid|testId|id|children|disabled|required|placeholder|name|aria-.+|on[A-Z].*)$/;

describe("Atlas prop notes", () => {
  it("reads the API of every entry", () => {
    expect(Object.keys(api).length).toBeGreaterThan(80);
  });

  it("gives every required prop a note", () => {
    const missing: string[] = [];
    for (const e of entries) {
      const own = readFileSync(join(REPO, e.file), "utf8");
      for (const p of api[e.source]?.props ?? []) {
        if (p.optional || p.name === "ref") continue;
        if (p.description?.trim()) continue;
        if (CONVENTIONAL.test(p.name)) continue;
        if (p.values?.length) continue;
        if (new RegExp(`name:\\s*"${p.name}(\\s*/|")`).test(own)) continue;
        missing.push(`${e.title}.${p.name} (${e.source})`);
      }
    }
    expect(missing).toEqual([]);
  });
});
