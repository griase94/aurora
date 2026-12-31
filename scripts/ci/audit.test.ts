// @vitest-environment node
/** The nightly's audit (scripts/ci/audit.mjs), on answers as pnpm and npm give them. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { listPackages, REPO } from "../lib/packages.mjs";
import {
  appFindings,
  appManifest,
  audit,
  due,
  EXCEPTIONS,
  lockFindings,
} from "./audit.mjs";

const lock = (...list: [string, string, string, string][]) => ({
  advisories: Object.fromEntries(
    list.map(([module_name, version, severity, github_advisory_id], i) => [
      i,
      {
        module_name,
        severity,
        github_advisory_id,
        findings: [{ version }, { version }],
      },
    ]),
  ),
});
const via = (name: string, severity: string, id: string) => ({
  name,
  severity,
  range: "<2.0.0",
  url: `https://github.com/advisories/${id}`,
});
const apps = {
  vulnerabilities: {
    inner: {
      via: [
        via("inner", "critical", "GHSA-a1"),
        via("inner", "low", "GHSA-b2"),
      ],
    },
    outer: { via: ["inner"] },
  },
};

describe("the findings", () => {
  it("name what is high or critical in the lockfile, once and on one line", () => {
    expect(
      lockFindings(
        lock(
          ["vite", "8.1.6", "critical", "GHSA-a1"],
          ["@x/y", "1.0.0\nfound=none`", "high", "GHSA-b2"],
          ["cookie", "0.6.0", "low", "GHSA-c3"],
        ),
      ),
    ).toEqual([
      "`@x/y 1.0.0found=none` high GHSA-b2",
      "`vite 8.1.6` critical GHSA-a1",
    ]);
  });

  it("name what an app would install, but not an excepted advisory", () => {
    expect(appFindings(apps, [])).toEqual(["`inner <2.0.0` critical GHSA-a1"]);
    const excepted = { id: "GHSA-a1", reason: "", again: "2999-01-01" };
    expect(appFindings(apps, [{ ...excepted, apps: true }])).toEqual([]);
    // One made for the tools here says nothing about an app.
    expect(appFindings(apps, [excepted])).toHaveLength(1);
  });
});

describe("the audit", () => {
  const ask = (...answers: string[]) => ({
    ask: () => answers.shift() ?? "",
    waits: [0, 0, 0],
    today: "2000-01-01",
  });

  it("stops the release for what an app would install, not for the lockfile", async () => {
    const found = JSON.stringify(lock(["ws", "8.0.0", "high", "GHSA-a1"]));
    expect(await audit("lock", ask(found))).toEqual({
      code: 0,
      found: "`ws 8.0.0` high GHSA-a1",
    });
    expect((await audit("apps", ask(JSON.stringify(apps)))).code).toBe(1);
  });

  it("asks again when the registry does not answer, and does not call that clean", async () => {
    const clean = JSON.stringify(lock());
    expect(await audit("lock", ask("", '{"error":{}}', clean))).toEqual({
      code: 0,
      found: "none",
    });
    for (const mode of ["lock", "apps"]) {
      const { code, found } = await audit(mode, ask("", "no", '{"error":{}}'));
      expect(code).toBe(0);
      // The verdict looks for these words.
      expect(found).toMatch(/could not be read$/);
    }
  });

  it("refuses a mode it does not know", async () => {
    expect((await audit(undefined)).code).toBe(2);
  });
});

describe("the app it asks about", () => {
  it("has the released packages' own dependencies, without the packages and the peers", () => {
    const { dependencies } = appManifest();
    const names = Object.keys(dependencies);
    const manifests = listPackages().map((p) => p.manifest);
    expect(names).toContain("bits-ui");
    for (const { name, peerDependencies = {} } of manifests) {
      expect(names).not.toContain(name);
      for (const peer of Object.keys(peerDependencies))
        expect(names).not.toContain(peer);
    }
    expect(Object.values(dependencies).join()).not.toContain("workspace:");
  });
});

describe("the exceptions", () => {
  it("each have a reason and a day, and are the ones pnpm leaves out", () => {
    for (const { reason, again } of EXCEPTIONS) {
      expect(reason.length).toBeGreaterThan(20);
      expect(again).toMatch(/^\d{4}-\d\d-\d\d$/);
    }
    const { pnpm } = JSON.parse(
      readFileSync(join(REPO, "package.json"), "utf8"),
    );
    expect(EXCEPTIONS.map((e) => e.id).sort()).toEqual(
      [...pnpm.auditConfig.ignoreGhsas].sort(),
    );
  });

  it("come up in the lockfile's audit from their day on", async () => {
    const one = [{ id: "GHSA-a1", reason: "", again: "2030-01-02" }];
    expect(due("2030-01-01", one)).toEqual([]);
    expect(due("2030-01-02", one)).toEqual([
      "the exception for GHSA-a1 is due for another look",
    ]);
    const { found } = await audit("lock", {
      ask: () => JSON.stringify(lock()),
      today: "2999-01-01",
    });
    expect(found).toContain("is due for another look");
  });
});
