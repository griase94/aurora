import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REPO } from "./lib/packages.mjs";
import { NOTES_DIR } from "./upgrade-notes.mjs";
import { summarise } from "../packages/svelte/skills/aurora-upgrading/scripts/release-notes.mjs";
import {
  NOTES_LIMIT,
  atAGlance,
  commitsOfRelease,
  namesNewLook,
  highestLevel,
  latestTag,
  nextVersion,
  partsAdded,
  plan,
  releaseNotes,
  releasedManifest,
  section,
  sha256sums,
  visibleInApps,
  codemodsLine,
} from "./release.mjs";
import { parseCli, pin } from "./consumer/aurora-pin.mjs";

// Built from parts, so the scope check does not read these fixtures as real names.
const scoped = (scope: string, name: string) => `@${scope}/aurora-${name}`;

const pr = (
  number: number,
  labels: string[],
  body = "",
  title = `Change ${number}`,
) => ({
  number,
  title,
  body,
  labels,
});

describe("latestTag", () => {
  it("picks the highest version, not the last listed", () => {
    expect(latestTag(["v0.0.9", "v0.0.10", "v0.0.2"])).toBe("v0.0.10");
    expect(latestTag(["v0.2.0", "v0.10.0", "v1.0.0-rc.1"])).toBe("v0.10.0");
  });

  it("ignores other tags and returns null without a release", () => {
    expect(latestTag(["nightly", "0.3.0"])).toBeNull();
    expect(latestTag([])).toBeNull();
  });

  it("ignores versions with leading zeros", () => {
    expect(latestTag(["v0.1.0", "v0.2.0", "v00.3.0", "v0.03.0"])).toBe(
      "v0.2.0",
    );
  });
});

describe("nextVersion", () => {
  it("starts at 0.0.1 for a first patch release", () => {
    expect(nextVersion(null, "patch")).toBe("0.0.1");
  });

  it("treats minor as the breaking level while 0.x", () => {
    expect(nextVersion("v0.3.4", "minor")).toBe("0.4.0");
    expect(nextVersion("v0.3.4", "patch")).toBe("0.3.5");
  });

  it("refuses major while 0.x unless 1.0 is allowed", () => {
    expect(() => nextVersion("v0.3.4", "major")).toThrow(/--allow-1.0/);
    expect(nextVersion("v0.3.4", "major", { allow1: true })).toBe("1.0.0");
  });

  it("follows semver after 1.0", () => {
    expect(nextVersion("v1.2.3", "major")).toBe("2.0.0");
    expect(nextVersion("v1.2.3", "minor")).toBe("1.3.0");
    expect(nextVersion("v1.2.3", "patch")).toBe("1.2.4");
  });

  it("refuses an unknown level", () => {
    expect(() => nextVersion("v0.1.0", "skip")).toThrow(/unknown level/);
  });
});

describe("highestLevel", () => {
  it("takes the highest label across the merged pull requests", () => {
    expect(
      highestLevel([pr(1, ["aurora:patch"]), pr(2, ["aurora:minor"])]),
    ).toBe("minor");
    expect(highestLevel([pr(1, ["aurora:skip"]), pr(2, ["bug"])])).toBe("skip");
    expect(highestLevel([])).toBe("skip");
  });
});

describe("plan", () => {
  const tags = [{ name: "v0.0.1", sha: "aaa" }];

  it("is a no-op for a commit that already carries a release tag", () => {
    expect(
      plan({
        tags,
        head: "aaa",
        prs: [pr(1, ["aurora:patch"])],
        packagesChanged: true,
      }),
    ).toEqual({ release: false, reason: "aaa is already released as v0.0.1" });
  });

  it("skips when nothing under packages/ changed", () => {
    const result = plan({
      tags,
      head: "bbb",
      prs: [pr(2, ["aurora:patch"])],
      packagesChanged: false,
    });
    expect(result).toMatchObject({ release: false });
  });

  it("skips on aurora:skip when nothing under packages/ changed", () => {
    expect(
      plan({
        tags,
        head: "bbb",
        prs: [pr(2, ["aurora:skip"])],
        packagesChanged: false,
      }),
    ).toMatchObject({ release: false });
  });

  it("fails when packages/ changed but no pull request asks for a release", () => {
    for (const labels of [["aurora:skip"], [], ["bug"]])
      expect(() =>
        plan({
          tags,
          head: "bbb",
          prs: [pr(2, labels)],
          packagesChanged: true,
        }),
      ).toThrow(/no merged pull request since then carries.*#2/);
  });

  it("releases nothing for a head that is not after the latest release, even at a level given by hand", () => {
    const older = [
      { name: "v0.0.1", sha: "aaa" },
      { name: "v0.0.2", sha: "ccc" },
    ];
    for (const level of [undefined, "patch"])
      expect(
        plan({
          tags: older,
          head: "bbb",
          prs: [],
          packagesChanged: true,
          headAfterLast: false,
          level,
        }),
      ).toEqual({ release: false, reason: "head bbb is not after v0.0.2" });
  });

  it("fails when packages/ changed and no merged pull request was found", () => {
    expect(() =>
      plan({ tags, head: "bbb", prs: [], packagesChanged: true }),
    ).toThrow(/no merged pull request was found/);
  });

  it("releases at the level given by hand, whatever the labels say", () => {
    expect(
      plan({
        tags,
        head: "bbb",
        prs: [],
        packagesChanged: true,
        level: "minor",
      }),
    ).toMatchObject({ release: true, version: "0.1.0", level: "minor" });
    expect(() =>
      plan({ tags, head: "bbb", prs: [], packagesChanged: true, level: "x" }),
    ).toThrow(/unknown level/);
  });

  it("releases the next version and marks 0.0.x as a pre-release", () => {
    expect(
      plan({
        tags,
        head: "bbb",
        prs: [pr(2, ["aurora:patch"])],
        packagesChanged: true,
      }),
    ).toEqual({
      release: true,
      version: "0.0.2",
      tag: "v0.0.2",
      level: "patch",
      prerelease: true,
    });
  });

  it("releases the first version without any tag", () => {
    expect(
      plan({
        tags: [],
        head: "ccc",
        prs: [pr(3, ["aurora:patch"])],
        packagesChanged: true,
      }),
    ).toMatchObject({
      release: true,
      version: "0.0.1",
    });
  });

  it("does not mark 0.1.0 as a pre-release", () => {
    expect(
      plan({
        tags,
        head: "bbb",
        prs: [pr(2, ["aurora:minor"])],
        packagesChanged: true,
      }),
    ).toMatchObject({
      version: "0.1.0",
      prerelease: false,
    });
  });
});

const body = [
  "## Why",
  "Because.",
  "",
  "## Changelog",
  "<!-- One or two sentences for app developers. -->",
  "- `chirp` trims the name.",
  "",
  "Visible in apps: **fix**",
  "",
  "## Not checked by CI",
  "Nothing.",
].join("\n");

describe("section and visibleInApps", () => {
  it("reads the Changelog section without template comments", () => {
    expect(section(body, "Changelog")).toBe(
      "- `chirp` trims the name.\n\nVisible in apps: **fix**",
    );
  });

  it("does not end the section at a # inside a code fence", () => {
    expect(
      section(
        "## Changelog\n```sh\n# comment\n```\nafter\n## Tests\nno",
        "Changelog",
      ),
    ).toBe("```sh\n# comment\n```\nafter");
    expect(
      section("## Changelog\n~~~\n## not a heading\n~~~\n# Next", "Changelog"),
    ).toBe("~~~\n## not a heading\n~~~");
  });

  it("closes a fence the section leaves open", () => {
    expect(section("## Changelog\n````md\n# x\n```\n", "Changelog")).toBe(
      "````md\n# x\n```\n````",
    );
  });

  it("returns an empty string for a missing section", () => {
    expect(section("no headings", "Changelog")).toBe("");
  });

  it("reads the Visible in apps answer", () => {
    expect(visibleInApps(body)).toBe("fix");
    expect(visibleInApps("Visible in apps: improvement")).toBe("improvement");
    expect(visibleInApps("Visible in apps: fix | improvement | none")).toBe(
      "fix",
    );
    expect(visibleInApps("")).toBeNull();
  });

  it("ignores the answer inside a template comment", () => {
    expect(visibleInApps("<!-- Visible in apps: none -->")).toBeNull();
  });
});

describe("codemodsLine", () => {
  it("reads a stated answer", () => {
    expect(codemodsLine("Codemods: `card-tone`, `old-prop`")).toBe(
      "`card-tone`, `old-prop`",
    );
    expect(codemodsLine("- Codemods: none")).toBe("none");
  });

  it("is null for an empty answer or a template comment", () => {
    expect(codemodsLine("Codemods: <!-- none, or ids -->")).toBeNull();
    expect(codemodsLine("Codemods:   \nnext")).toBeNull();
    expect(codemodsLine("<!-- Codemods: none -->")).toBeNull();
  });

  it("is null when the line is missing", () => {
    expect(codemodsLine("")).toBeNull();
    expect(codemodsLine("nothing here")).toBeNull();
  });
});

// A release a day quotes many pull requests.
describe("the notes of a whole day", () => {
  const says = (answer: string, changelog = "One sentence.") =>
    `## Changelog\n\n${changelog}\n\nVisible in apps: ${answer}\n\nCodemods: none\n`;
  const day = [
    pr(1, ["aurora:patch"], says("fix"), "Table: the head stays"),
    pr(2, ["aurora:minor"], says("improvement"), "Tabs: calmer"),
    pr(3, ["aurora:patch"], says("none"), "Types only"),
    pr(4, ["aurora:skip"], says("none"), "Docs"),
    pr(5, ["aurora:patch"], says("none"), "Comments"),
  ];
  const write = (
    prs: Parameters<typeof releaseNotes>[0]["prs"],
    upgradeNotes?: Parameters<typeof releaseNotes>[0]["upgradeNotes"],
  ) =>
    releaseNotes({
      version: "0.9.0",
      repository: "someone/aurora",
      packages: [scoped("example", "tokens")],
      prs,
      upgradeNotes,
    });

  it("begin with what was wrong, what is new on purpose and what nobody sees", () => {
    const notes = write(day);
    expect(notes.slice(0, notes.indexOf("## Changes"))).toBe(
      [
        "## At a glance",
        "",
        "**It was wrong and is fixed**",
        "",
        "- Table: the head stays (#1)",
        "",
        "**It looks or behaves differently on purpose**",
        "",
        "- Tabs: calmer (#2)",
        "",
        "**Nothing to see in an app:** #3, #5",
        "",
        "",
      ].join("\n"),
    );
    expect(atAGlance(day.slice(0, 1))).toEqual([]);
  });

  it("name a new part first, once, with what an app imports", () => {
    const bars = pr(7, ["aurora:minor"], says("none"), "BarList: amounts");
    const steps = pr(8, ["aurora:minor"], says("fix"), "Stepper: steps");
    const glance = atAGlance([
      ...day,
      { ...bars, newParts: ["bar-list"] },
      { ...steps, newParts: ["stepper", "templates/import"] },
    ]).join("\n");
    expect(glance).toMatch(/^## At a glance\n\n\*\*New\*\*\n\n- BarList/);
    expect(glance).toContain("- BarList: amounts (#7): `bar-list`\n");
    expect(glance).toContain(
      "- Stepper: steps (#8): `stepper`, `templates/import`; changes something that was there, too\n",
    );
    expect(glance).toContain("**Nothing to see in an app:** #3, #4, #5\n");
    expect(glance.match(/#8/g)).toHaveLength(1);
    const silent = { ...pr(9, ["aurora:minor"]), newParts: ["dial"] };
    expect(atAGlance([...day, silent]).join("\n")).toContain(
      "(#9): `dial`; does not say what else changes, read its entry\n",
    );
  });

  it("know a new part from the entries and the templates", () => {
    const manifest = (...keys: string[]) =>
      JSON.stringify({
        exports: Object.fromEntries(keys.map((k) => [k, "x"])),
      });
    expect(
      partsAdded(
        { manifest: manifest(".", "./tabs"), templates: ["overview"] },
        {
          manifest: manifest(".", "./tabs", "./meter", "./meter/meter.css"),
          templates: ["overview", "review-queue"],
        },
      ),
    ).toEqual(["meter", "templates/review-queue"]);
    // An entry that goes is no new part.
    expect(
      partsAdded(
        { manifest: manifest("./tabs"), templates: [] },
        { manifest: manifest(), templates: [] },
      ),
    ).toEqual([]);
  });

  it("keep what an app's own reader of the notes looks for", () => {
    const { changes, act } = summarise(write(day));
    expect(changes).toMatch(/^### Table: the head stays \(#1\)/);
    expect(changes).not.toContain("At a glance");
    expect(act).toEqual([
      "#1 Table: the head stays (visible: fix)",
      "#2 Tabs: calmer (visible: improvement)",
    ]);
  });

  it("take a missing answer from the pull request's own upgrade note", () => {
    const silent = pr(6, ["aurora:patch"], "## Changelog\n\nText.\n", "Card");
    const notes = write([...day, { ...silent, newLook: true }]);
    expect(notes).toContain("- Card (#6)");
    expect(notes).not.toContain("Visible in apps: not stated");
    const unknown = write([...day, silent]);
    expect(unknown).toContain("**Does not say, read its entry:** #6");
    expect(unknown).toContain("Visible in apps: not stated");
  });

  it("keep a break and close no open code block when a Changelog is cut short", () => {
    const long = "word ".repeat(2000).trim();
    const cut = (changelog: string) => {
      const prs = Array.from({ length: 14 }, (_, i) =>
        pr(i + 1, ["aurora:minor"], says("improvement", changelog)),
      );
      const notes = write(prs);
      expect(notes.length).toBeLessThanOrEqual(NOTES_LIMIT);
      expect(notes).not.toContain(long);
      return notes;
    };
    const breaking = cut(
      `Intro.\n\nBreaking: rename \`a\` to \`b\`.\n\n${long}`,
    );
    expect(breaking).toContain(
      "Intro.\n\nBreaking: rename `a` to `b`.\n\nThe rest is in #3.\n",
    );
    for (const line of summarise(breaking).act)
      expect(line).toContain("(Breaking: rename `a` to `b`; visible:");
    for (const opening of ["~~~sh\nrun", "```sh\nrun", "### Head"])
      expect(cut(`${opening}\n\nmore\n\n${long}`)).not.toContain(opening);
    // No paragraph to cut at: only the link is left.
    expect(cut(`- ${long}\n- ${long}`)).toContain(
      "(#3)\n\nThe rest is in #3.\n",
    );
  });

  it("fail the build when nothing makes them fit", () => {
    const prs = Array.from({ length: 1500 }, (_, i) =>
      pr(i + 1, ["aurora:patch"], says("fix", "word ".repeat(60).trim())),
    );
    expect(() => write(prs)).toThrow(/1500 pull requests are over/);
  });

  it("look up every merge since the last release, however many", () => {
    expect(commitsOfRelease("v0.1.0", "abc")).toEqual([
      "rev-list",
      "--first-parent",
      "v0.1.0..abc",
    ]);
    expect(commitsOfRelease(null, "abc")).toContain("--max-count=50");
  });

  it("read from an upgrade note whether a look changed", () => {
    const dir = join(REPO, NOTES_DIR);
    const looks = readdirSync(dir)
      .filter((f) => f.endsWith(".md") && f !== "README.md")
      .map((f) => {
        const text = readFileSync(join(dir, f), "utf8");
        return [namesNewLook(text, f), /"look":\s*"changed"/.test(text)];
      });
    expect(looks.some(([names]) => names)).toBe(true);
    for (const [names, said] of looks) expect(names).toBe(said);
  });

  it("stay within what GitHub takes: first the upgrade notes become links, then the Changelogs their first paragraph", () => {
    const long = "word ".repeat(1200).trim();
    const prs = Array.from({ length: 12 }, (_, i) =>
      pr(i + 1, ["aurora:patch"], says("fix", `First ${i + 1}.\n\n${long}`)),
    );
    const upgradeNotes = Array.from({ length: 12 }, (_, i) => ({
      slug: `note-${i + 1}`,
      title: `Note ${i + 1}`,
      body: long,
    }));
    const links = write(prs, upgradeNotes);
    expect(links.length).toBeLessThanOrEqual(NOTES_LIMIT);
    expect(links).toContain(
      "- [Note 3](https://github.com/someone/aurora/blob/v0.9.0/packages/svelte/upgrade-notes/note-3.md)",
    );
    expect(links).toContain(long);

    const many = write([...prs, ...prs, ...prs], upgradeNotes);
    expect(many.length).toBeLessThanOrEqual(NOTES_LIMIT);
    expect(many).toContain("First 3.\n\nThe rest is in #3.\n");
    expect(many.match(/^Visible in apps: fix$/gm)).toHaveLength(36);
    expect(many).toContain("## Install");
  });
});

describe("releaseNotes", () => {
  const notes = releaseNotes({
    version: "0.0.2",
    repository: "someone/aurora",
    packages: [scoped("example", "tokens")],
    prs: [
      pr(7, ["aurora:patch"], body, "Trim the name"),
      pr(8, ["aurora:skip"], "", "Docs only"),
    ],
  });

  it("flags 0.0.x as a pipeline proof", () => {
    expect(notes).toContain("Pipeline proof");
  });

  it("lists released pull requests with their changelog and leaves skipped ones out", () => {
    expect(notes).toContain("### Trim the name (#7)");
    expect(notes).toContain("- `chirp` trims the name.");
    expect(notes).toContain("Visible in apps: fix");
    expect(notes.match(/Visible in apps/g)).toHaveLength(1);
    expect(notes).not.toContain("Docs only");
  });

  it("links the pin script and the contract at the tag and shows the app-side command", () => {
    const at = "https://github.com/someone/aurora/blob/v0.0.2";
    expect(notes).toContain(`(${at}/scripts/consumer/aurora-pin.mjs)`);
    expect(notes).toContain(`(${at}/docs/CONSUMING.md)`);
    expect(notes).toContain(
      "node scripts/aurora-pin.mjs 0.0.2 --owner someone --add tokens\n",
    );
    expect(notes).toContain("node scripts/aurora-pin.mjs 0.0.2\n");
    expect(notes).toContain(
      "gh attestation verify <file> --repo someone/aurora --signer-workflow someone/aurora/.github/workflows/release.yml --source-ref refs/heads/main",
    );
  });

  it("prints a first-pin command that pins an app with no Aurora dependency yet", () => {
    const two = releaseNotes({
      version: "0.1.0",
      repository: "someone/aurora",
      packages: [scoped("example", "core"), scoped("example", "widgets")],
      top: [scoped("example", "widgets")],
      prs: [],
    });
    const line = two
      .split("\n")
      .find(
        (l) =>
          l.startsWith("node scripts/aurora-pin.mjs") && l.includes("--add"),
      );
    expect(line).toBeDefined();
    const cli = parseCli((line ?? "").split(" ").slice(2));
    if (cli.verify) throw new Error("expected a pin command");
    const pinned = pin(
      { name: "app", private: true, type: "module" },
      {
        version: cli.version,
        owner: cli.owner,
        add: cli.add,
        scope: "example",
        packages: ["core", "widgets"],
      },
    );
    expect(Object.keys(pinned["dependencies"])).toEqual(["@aurora/widgets"]);
    expect(Object.keys(pinned["pnpm"]["overrides"])).toEqual([
      scoped("example", "core"),
      scoped("example", "widgets"),
    ]);
  });

  it("shows the asset URLs under the neutral key and as the override", () => {
    const url = `https://github.com/someone/aurora/releases/download/v0.0.2/${["example", "aurora", "tokens", "0.0.2.tgz"].join("-")}`;
    expect(notes).toContain(`"@aurora/tokens": "${url}"`);
    expect(notes).toContain(`"${scoped("example", "tokens")}": "${url}"`);
  });

  it("prints the stated Codemods answer once", () => {
    const n = releaseNotes({
      version: "0.1.0",
      repository: "a/b",
      packages: [],
      prs: [pr(1, ["aurora:minor"], "## Changelog\nx\nCodemods: card-tone")],
    });
    expect(n).toContain("Codemods: card-tone");
    expect(n.match(/Codemods:/g)).toHaveLength(1);
  });

  it("says when a pull request has no changelog", () => {
    const bare = releaseNotes({
      version: "0.1.0",
      repository: "a/b",
      packages: [],
      prs: [pr(1, ["aurora:minor"])],
    });
    expect(bare).toContain("No changelog entry.");
    expect(bare).toContain("Visible in apps: not stated");
    expect(bare).toContain("Codemods: not stated");
    expect(bare).not.toContain("Pipeline proof");
    expect(bare).not.toContain("## Upgrade notes");
  });

  it("lists the upgrade notes between the changes and the install section", () => {
    const n = releaseNotes({
      version: "0.1.0",
      repository: "a/b",
      packages: [],
      prs: [pr(1, ["aurora:minor"])],
      upgradeNotes: [
        { title: "Toasts close sooner", body: "- Find: `grep`.\n" },
        { title: "Dialogs drag", body: "- Decide per site." },
      ],
    });
    const at = (s: string) => n.indexOf(s);
    expect(at("## Changes")).toBeLessThan(at("## Upgrade notes"));
    expect(at("## Upgrade notes")).toBeLessThan(at("## Install"));
    expect(n).toContain(
      "## Upgrade notes\n\n### Toasts close sooner\n\n- Find: `grep`.\n\n### Dialogs drag\n\n- Decide per site.\n\n## Install",
    );
  });
});

describe("sha256sums", () => {
  it("writes sorted sha256sum lines", () => {
    expect(
      sha256sums([
        { name: "b.tgz", data: "b" },
        { name: "a.tgz", data: "" },
      ]),
    ).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  a.tgz\n" +
        "3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d  b.tgz\n",
    );
  });
});

describe("releasedManifest", () => {
  it("sets the version, drops private and names the repository", () => {
    expect(
      releasedManifest(
        { name: scoped("example", "tokens"), version: "0.0.0", private: true },
        {
          version: "0.0.3",
          repository: "someone/aurora",
          directory: "packages/tokens",
        },
      ),
    ).toEqual({
      name: scoped("example", "tokens"),
      version: "0.0.3",
      repository: {
        type: "git",
        url: "git+https://github.com/someone/aurora.git",
        directory: "packages/tokens",
      },
    });
  });

  it("refuses a malformed version or repository", () => {
    expect(() =>
      releasedManifest(
        {},
        { version: "1.0", repository: "a/b", directory: "x" },
      ),
    ).toThrow();
    expect(() =>
      releasedManifest(
        {},
        { version: "1.0.0", repository: "a b", directory: "x" },
      ),
    ).toThrow();
  });
});
