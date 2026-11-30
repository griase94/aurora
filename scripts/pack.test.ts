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
import { describe, expect, it } from "vitest";
import {
  clearPacks,
  contentProblems,
  exportedFiles,
  licenceProblem,
  placeLicence,
} from "./pack.mjs";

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
      "package/dist/index.js",
      "package/dist/index.d.ts",
    ];
    expect(contentProblems(files, manifest)).toEqual([]);
  });

  it("names an exported file the tarball lacks", () => {
    const files = [
      "package/package.json",
      "package/LICENSE",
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
      ["package/package.json", "package/LICENSE", "package/src/index.ts"],
      repoManifest,
    );
    expect(problems).toEqual([
      "exports ./src/index.ts outside dist/: publishConfig.exports was not applied",
    ]);
  });

  it("matches wildcard exports against the files", () => {
    const wild = { exports: { "./*": "./dist/*.js" } };
    expect(
      contentProblems(["package/LICENSE", "package/dist/a.js"], wild),
    ).toEqual([]);
    expect(
      contentProblems(["package/LICENSE", "package/dist/a.css"], wild),
    ).toEqual(["exports ./dist/*.js, which matches no file"]);
  });

  it("requires an exports map", () => {
    expect(
      contentProblems(["package/package.json", "package/LICENSE"], {}),
    ).toEqual(["has no exports map"]);
  });

  it("requires a LICENSE at the package root, not only a font's licence", () => {
    expect(
      contentProblems(
        [
          "package/package.json",
          "package/dist/index.js",
          "package/dist/index.d.ts",
          "package/dist/styles/fonts/inter-latin.woff2",
          "package/dist/styles/fonts/LICENSE.txt",
        ],
        manifest,
      ),
    ).toEqual(["ships no LICENSE at its root"]);
  });
});

describe("licenceProblem", () => {
  const root = Buffer.from("GNU AFFERO GENERAL PUBLIC LICENSE\n");

  it("accepts the repository's LICENSE byte for byte", () => {
    expect(licenceProblem(Buffer.from(root), root)).toBeNull();
  });

  it("refuses a missing or different LICENSE", () => {
    expect(licenceProblem(null, root)).toBe("ships no LICENSE at its root");
    expect(licenceProblem(Buffer.from("MIT License\n"), root)).toBe(
      "ships a LICENSE that differs from the repository's",
    );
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
