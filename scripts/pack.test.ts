import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import {
  appendTarEntry,
  cleanupOnce,
  clearPacks,
  contentProblems,
  exportedFiles,
  rootFileProblem,
  placeLicence,
} from "./pack.mjs";

const rootFiles = ["package/LICENSE", "package/THIRD_PARTY_NOTICES.md"];

const manifest = {
  exports: {
    ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
    "./package.json": "./package.json",
  },
};

describe("contentProblems", () => {
  it("accepts a tarball that ships every exported file from dist", () => {
    const files = [
      "package/package.json",
      "package/LICENSE",
      "package/THIRD_PARTY_NOTICES.md",
      "package/dist/index.js",
      "package/dist/index.d.ts",
    ];
    expect(contentProblems(files, manifest)).toEqual([]);
  });

  it("names an exported file the tarball lacks", () => {
    const files = [
      "package/package.json",
      "package/LICENSE",
      "package/THIRD_PARTY_NOTICES.md",
      "package/dist/index.js",
    ];
    expect(contentProblems(files, manifest)).toEqual([
      "exports ./dist/index.d.ts, which is missing",
    ]);
  });

  it("refuses tests inside the tarball", () => {
    const files = [
      "package/package.json",
      "package/LICENSE",
      "package/THIRD_PARTY_NOTICES.md",
      "package/dist/index.js",
      "package/dist/index.d.ts",
      "package/dist/index.test.js",
    ];
    expect(contentProblems(files, manifest)).toEqual([
      "ships dist/index.test.js, which is not for consumers",
    ]);
  });

  it("refuses fonts without their licence beside them", () => {
    const base = [
      "package/package.json",
      "package/LICENSE",
      "package/THIRD_PARTY_NOTICES.md",
      "package/dist/index.js",
      "package/dist/index.d.ts",
      "package/dist/styles/fonts/inter-latin.woff2",
    ];
    expect(contentProblems(base, manifest)).toEqual([
      "ships fonts in dist/styles/fonts/ without LICENSE.txt beside them",
    ]);
    expect(
      contentProblems(
        [...base, "package/dist/styles/fonts/LICENSE.txt"],
        manifest,
      ),
    ).toEqual([]);
  });

  it("catches exports that still point at the sources", () => {
    const repoManifest = { exports: { ".": { default: "./src/index.ts" } } };
    const problems = contentProblems(
      [
        "package/package.json",
        "package/LICENSE",
        "package/THIRD_PARTY_NOTICES.md",
        "package/src/index.ts",
      ],
      repoManifest,
    );
    expect(problems).toEqual([
      "exports ./src/index.ts outside dist/: publishConfig.exports was not applied",
    ]);
  });

  it("matches wildcard exports against the files", () => {
    const wild = { exports: { "./*": "./dist/*.js" } };
    expect(contentProblems([...rootFiles, "package/dist/a.js"], wild)).toEqual(
      [],
    );
    expect(contentProblems([...rootFiles, "package/dist/a.css"], wild)).toEqual(
      ["exports ./dist/*.js, which matches no file"],
    );
  });

  it("requires an exports map", () => {
    expect(contentProblems(["package/package.json", ...rootFiles], {})).toEqual(
      ["has no exports map"],
    );
  });

  it("requires the LICENSE and the notices at the package root, not only a font's licence", () => {
    const shipped = [
      "package/package.json",
      "package/dist/index.js",
      "package/dist/index.d.ts",
      "package/dist/styles/fonts/inter-latin.woff2",
      "package/dist/styles/fonts/LICENSE.txt",
    ];
    expect(contentProblems(shipped, manifest)).toEqual([
      "ships no LICENSE at its root",
      "ships no THIRD_PARTY_NOTICES.md at its root",
    ]);
    expect(contentProblems([...shipped, "package/LICENSE"], manifest)).toEqual([
      "ships no THIRD_PARTY_NOTICES.md at its root",
    ]);
    expect(contentProblems([...shipped, ...rootFiles], manifest)).toEqual([]);
  });
});

describe("rootFileProblem", () => {
  const root = Buffer.from("GNU AFFERO GENERAL PUBLIC LICENSE\n");

  it("accepts the repository's file byte for byte", () => {
    expect(rootFileProblem("LICENSE", Buffer.from(root), root)).toBeNull();
  });

  it("refuses a missing or different file", () => {
    expect(rootFileProblem("LICENSE", null, root)).toBe(
      "ships no LICENSE at its root",
    );
    expect(
      rootFileProblem("THIRD_PARTY_NOTICES.md", Buffer.from("old\n"), root),
    ).toBe("ships a THIRD_PARTY_NOTICES.md that differs from the repository's");
  });
});

describe("appendTarEntry", () => {
  it("adds a file to a packed tarball and keeps the entries it had", () => {
    const dir = mkdtempSync(join(tmpdir(), "aurora-pack-append-"));
    try {
      mkdirSync(join(dir, "package", "dist"), { recursive: true });
      writeFileSync(join(dir, "package", "package.json"), '{"name":"x"}\n');
      writeFileSync(
        join(dir, "package", "dist", "a.js"),
        "export const a = 1;\n",
      );
      const tgz = join(dir, "x.tgz");
      execFileSync("tar", ["-czf", tgz, "-C", dir, "package"]);
      const notices = Buffer.from("# Notices\n\nü and more\n".repeat(40));
      writeFileSync(
        tgz,
        appendTarEntry(
          readFileSync(tgz),
          "package/THIRD_PARTY_NOTICES.md",
          notices,
        ),
      );
      const listed = execFileSync("tar", ["-tzf", tgz], { encoding: "utf8" })
        .split("\n")
        .filter(Boolean);
      expect(listed).toContain("package/package.json");
      expect(listed).toContain("package/dist/a.js");
      expect(listed.at(-1)).toBe("package/THIRD_PARTY_NOTICES.md");
      const read = (f: string) => execFileSync("tar", ["-xzOf", tgz, f]);
      expect(read("package/THIRD_PARTY_NOTICES.md").equals(notices)).toBe(true);
      expect(read("package/dist/a.js").toString()).toBe(
        "export const a = 1;\n",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses something that is not a tar archive", () => {
    expect(() =>
      appendTarEntry(
        gzipSync(Buffer.alloc(1024)),
        "package/x",
        Buffer.from("x"),
      ),
    ).toThrow(/empty tar archive/);
  });
});

describe("placeLicence", () => {
  it("copies the licence into a package without one and leaves an own one alone", () => {
    const dir = mkdtempSync(join(tmpdir(), "aurora-pack-licence-"));
    try {
      const source = join(dir, "ROOT-LICENSE");
      writeFileSync(source, "root licence\n");
      const pkg = join(dir, "pkg");
      const own = join(dir, "own");
      for (const d of [pkg, own]) mkdirSync(d);
      writeFileSync(join(own, "LICENSE"), "own licence\n");
      const placed = placeLicence(pkg, source);
      expect(placed).toBe(join(pkg, "LICENSE"));
      expect(readFileSync(join(pkg, "LICENSE"), "utf8")).toBe("root licence\n");
      expect(placeLicence(own, source)).toBeNull();
      expect(readFileSync(join(own, "LICENSE"), "utf8")).toBe("own licence\n");
      rmSync(join(pkg, "LICENSE"));
      expect(existsSync(join(pkg, "LICENSE"))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("the tokens package's data files", () => {
  const tokens = JSON.parse(
    readFileSync(
      new URL("../packages/tokens/package.json", import.meta.url),
      "utf8",
    ),
  );
  const published = tokens.publishConfig.exports;

  it("are exported from dist, and a tarball that ships them passes", () => {
    expect(published["./deprecated.json"]).toBe("./dist/deprecated.json");
    expect(published["./custom-properties.json"]).toBe(
      "./dist/custom-properties.json",
    );
    expect(tokens.exports["./deprecated.json"]).toBe(
      "./src/lib/deprecated.json",
    );
    expect(tokens.exports["./custom-properties.json"]).toBe(
      "./src/lib/custom-properties.json",
    );
    const files = [
      ...rootFiles,
      "package/dist/deprecated.json",
      "package/dist/custom-properties.json",
    ];
    expect(
      contentProblems(files.slice(0, -1), {
        exports: { "./deprecated.json": published["./deprecated.json"] },
      }),
    ).toEqual([]);
    expect(
      contentProblems(files.slice(0, -1), { exports: published }).filter((p) =>
        p.includes("custom-properties"),
      ),
    ).toEqual(["exports ./dist/custom-properties.json, which is missing"]);
    expect(
      contentProblems(files, {
        exports: {
          "./deprecated.json": published["./deprecated.json"],
          "./custom-properties.json": published["./custom-properties.json"],
        },
      }),
    ).toEqual([]);
  });
});

describe("exportedFiles", () => {
  it("collects every target once", () => {
    expect(exportedFiles(manifest.exports)).toEqual([
      "./dist/index.d.ts",
      "./dist/index.js",
      "./package.json",
    ]);
  });
});

describe("clearPacks", () => {
  it("removes earlier tarballs and SHA256SUMS and keeps other files", () => {
    const dir = mkdtempSync(join(tmpdir(), "aurora-pack-out-"));
    // Built from parts, so the scope check does not read it as a real name.
    const old = ["old", "aurora", "tokens", "0.0.0.tgz"].join("-");
    try {
      for (const f of [old, "SHA256SUMS", "notes.md"])
        writeFileSync(join(dir, f), "");
      expect(clearPacks(dir).sort()).toEqual(["SHA256SUMS", old]);
      expect(readdirSync(dir)).toEqual(["notes.md"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("cleanupOnce", () => {
  it("runs every step once, past a step that throws, however often it is called", () => {
    const ran: string[] = [];
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const cleanup = cleanupOnce([
      () => ran.push("licence"),
      () => {
        throw new Error("busy");
      },
      () => ran.push("dist"),
    ]);
    cleanup();
    cleanup();
    error.mockRestore();
    expect(ran).toEqual(["licence", "dist"]);
  });
});
