// @vitest-environment node
/**
 * Can a fresh agent, starting from llms.txt, find a component, import it and
 * use three of its props correctly? The rules are `llm-readiness.ts` (the same
 * ones `pnpm llm:check` applies to the built files); this holds them over a
 * fresh in-process index, so a component without an example, a prop without a
 * description or an install section that lost its CSS import fails in the
 * fast lane, not in the site build.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { kitTargets } from "../../apps/docs/scripts/kit-gen";
import {
  componentFacts,
  docPages,
  pageMd,
  componentMd,
  componentRows,
  destructuredByDocsId,
  kitIndex,
  llmsFullTxt,
  llmsTxt,
  publicNames,
  withoutStudioKnobs,
} from "../../apps/docs/scripts/kit-index";
import {
  DECISION_CODE,
  checkReadiness,
  loadAllowlist,
  type KitJson,
} from "../../apps/docs/scripts/llm-readiness";
import { RULES } from "../../apps/docs/scripts/kit-api";

const REPO = resolve(__dirname, "..", "..");
const ALLOW = join(REPO, "apps/docs/scripts/llm-readiness.allowlist.txt");

// What the public build publishes: the Studio knobs are out of it, and so are
// provenance, caller counts and the app's own components.
const all = componentFacts(kitTargets(), []).map(withoutStudioKnobs);
const components = all;
const PUBLIC = {
  publicBuild: true,
  base: "/handbook",
  known: publicNames(components),
};
const rows = componentRows(components, {
  status: [],
  usage: [],
  changelog: [],
});
const kit = JSON.parse(JSON.stringify(kitIndex(components, PUBLIC))) as KitJson;
const llms = llmsTxt(components, "/handbook", PUBLIC);
const llmsFull = llmsFullTxt("/handbook", PUBLIC);
const destructured = destructuredByDocsId();
const md = (slug: string) => {
  const row = rows.find((r) => r.slug === slug);
  return row ? componentMd(row, "/handbook", PUBLIC) : null;
};
const pages = docPages();
const page = (slug: string) => {
  const p = pages.find((x) => x.slug === slug);
  return p ? pageMd(p, "/handbook", PUBLIC) : null;
};
const KNOBS = readFileSync(
  join(REPO, "packages/svelte/src/lib/components/ui/list-query/knobs.ts"),
  "utf8",
);
const studioTypes = new Set(
  [...KNOBS.matchAll(/export (?:type|\{[^}]*type)\s+(\w+)/g)].map((m) => m[1]!),
);
const run = (over: Partial<Parameters<typeof checkReadiness>[0]> = {}) =>
  checkReadiness({
    kit,
    llms,
    md,
    page,
    allow: loadAllowlist(ALLOW),
    studioTypes,
    llmsFull,
    destructured,
    ...over,
  });

describe("agent readiness of the emitted index", () => {
  it("states every charter rule's text where llms.txt sends an agent", () => {
    const charter = { rules: RULES.map(({ id, title }) => ({ id, title })) };
    const withCharter = { ...kit, charter };
    const twin = page("start-api-charter") ?? "";
    expect(twin).toContain("### C-VALUE-1:");
    expect(twin).toContain("## A reference component");
    const ok = run({ kit: withCharter }).problems.filter((p) =>
      /charter rule/.test(p),
    );
    expect(ok).toEqual([]);
    // A twin that lost the rules' text fails, naming the ids.
    const bare = run({
      kit: withCharter,
      page: (s) =>
        s === "start-api-charter"
          ? twin.replace(/### C-VALUE-1:[^\n]*/, "")
          : page(s),
    }).problems.join("\n");
    expect(bare).toMatch(
      /p\/start-api-charter.md does not state the charter rule C-VALUE-1/,
    );
  });

  it("every core component can be found, imported and used from llms.txt", () => {
    const { problems, stats } = run();
    expect(problems).toEqual([]);
    expect(stats.components).toBeGreaterThan(50);
    expect(stats.withExample).toBeGreaterThan(50);
    // Every public prop has a sentence of its own, or at least its value list.
    expect(stats.described + stats.valueListOnly).toBe(stats.props);
    // A value list alone is no description: none is left.
    expect(stats.valueListOnly).toBe(0);
  });

  it("the install section names the package, the CSS entry and the theme attribute", () => {
    expect(llms).toContain("**Install and set up**");
    // llmstxt.org: H2 sections are link lists, so the install text is body.
    expect(llms.indexOf("**Install and set up**")).toBeLessThan(
      llms.indexOf("\n## "),
    );
    expect(kit.package?.cssEntry).toBe("@aurora/svelte/css");
    expect(kit.package?.alias).toBe("@aurora/svelte");
    expect(kit.package?.themeAttr).toBe('data-theme="aurora"');
    // Derived from packages/*: a scope rename is a package.json edit.
    expect(llms).toContain(kit.package!.name);
  });

  it("fails a component with no example, no import entry or no description", () => {
    const broken = JSON.parse(JSON.stringify(kit)) as KitJson;
    const button = broken.components.find((c) => c.name === "Button")!;
    delete button.examples;
    button.importLine = 'import { Button } from "@aurora/svelte/not-an-entry";';
    button.props[0]!.description = "";
    const { problems } = run({ kit: broken });
    expect(problems.join("\n")).toMatch(/button: example: no minimal example/);
    expect(problems.join("\n")).toMatch(/button: import: .*not export/);
    expect(problems.join("\n")).toMatch(/button: props: .*no description/);
  });

  it("fails a default that prints a constant's name, a stale value list and a Studio knob", () => {
    const broken = JSON.parse(JSON.stringify(kit)) as KitJson;
    const button = broken.components.find((c) => c.name === "Button")!;
    const variant = button.props.find((p) => p.name === "variant")!;
    variant.description = "`primary` or `secondary` only.";
    button.props.push({
      name: "look",
      type: "string",
      required: false,
      default: "BUTTON_LOOK",
      description: "A decision from the Studio " + "SI" + "-button-look.",
    });
    const { problems } = run({ kit: broken });
    const text = problems.join("\n");
    expect(text).toMatch(/button: values: `variant` describes 2 of/);
    expect(text).toMatch(/button: defaults: `look` prints the constant/);
    expect(text).toMatch(/button: studio: `look`/);
  });

  it("fails a Markdown-only break: a dropped Props table, a deep import, a misspelled example", () => {
    // The agent reads c/<slug>.md, not kit.json: break only the Markdown.
    const broken = (slug: string) => {
      const text = md(slug)!;
      if (slug === "select")
        return text
          .replace(/## Props[\s\S]*?(?=\n## |$)/, "")
          .replace(
            /from "@aurora\/svelte\/select"/g,
            'from "$lib/components/ui/select/select.svelte"',
          );
      if (slug === "button") return text.replaceAll("<Button", "<Buton");
      return text;
    };
    const { problems } = run({ md: broken });
    const text = problems.join("\n");
    expect(text).toMatch(/select: props: c\/<slug>.md has no `## Props`/);
    expect(text).toMatch(/select: example: c\/<slug>.md imports "\$lib/);
    expect(text).toMatch(
      /button: example: c\/<slug>.md's example is not the one/,
    );
  });

  it("fails a table that lists other props than kit.json, and a bindable prop without bind:", () => {
    const text = md("combobox")!.replace("| `value` |", "| `valu` |");
    const { problems } = run({ md: (s) => (s === "combobox" ? text : md(s)) });
    expect(problems.join("\n")).toMatch(
      /combobox: props: .*missing value; extra valu/,
    );
    const unbound = md("combobox")!.replaceAll("bind:value", "value");
    expect(
      run({ md: (s) => (s === "combobox" ? unbound : md(s)) }).problems.join(
        "\n",
      ),
    ).toMatch(/combobox: bindable: .*value is bindable/);
  });

  it("fails a prop whose only note is its value list", () => {
    const broken = JSON.parse(JSON.stringify(kit)) as KitJson;
    const tabs = broken.components.find((c) => c.name === "Tabs")!;
    tabs.props.find((p) => p.name === "variant")!.description =
      "One of `underline`, `segmented`, `pill`.";
    expect(run({ kit: broken }).problems.join("\n")).toMatch(
      /tabs: props: `variant` says only which values it takes/,
    );
  });

  it("fails a wrong type, default or required flag in the Markdown table, not only a wrong name", () => {
    // c/dialog.md: Dialog.Content `size` default "md" -> "lg", `dismissible` boolean -> string and required.
    const text = md("dialog")!;
    const row = /^\| `dismissible` \| `boolean` \| {2}\| `true` \|/m;
    expect(text).toMatch(row);
    const broken = text
      .replace(row, "| `dismissible` | `string` | yes | `true` |")
      .replace(/^(\| `size` \| .*?\| )`"md"`( \|)/m, '$1`"lg"`$2');
    const out = run({ md: (s) => (s === "dialog" ? broken : md(s)) }).problems;
    const joined = out.join("\n");
    expect(joined).toMatch(
      /dialog: props: .*dismissible row differs.*type `string`/,
    );
    expect(joined).toMatch(
      /dialog: props: .*dismissible row differs.*required true/,
    );
    expect(joined).toMatch(/dialog: props: .*size row differs.*default `"lg"`/);
  });

  it("fails a prop the source destructures with a default or bindable that no table lists (Button type, Select value)", () => {
    const button = rows.find((r) => r.slug === "button")!;
    expect(button.props.map((p) => p.name)).toEqual(
      expect.arrayContaining(["type", "href"]),
    );
    const select = rows.find((r) => r.slug === "select")!;
    expect(select.props.map((p) => p.name)).toContain("value");
    // The Markdown says which element's attributes the component also takes.
    expect(md("select")).toMatch(/Also takes every `<select>` attribute/);
    expect(md("button")).toMatch(
      /Also takes every `<button>` and `<a>` attribute/,
    );
    // Drop the `value` row from kit.json and the Markdown: the source still destructures it.
    const broken = JSON.parse(JSON.stringify(kit)) as KitJson;
    const sel = broken.components.find((c) => c.name === "Select")!;
    sel.props = sel.props.filter((p) => p.name !== "value");
    const text = md("select")!.replace(/^\| `value` \|.*\n/m, "");
    const out = run({
      kit: broken,
      md: (s) => (s === "select" ? text : md(s)),
    }).problems.join("\n");
    expect(out).toMatch(
      /select: destructured: `value` has a default or is bindable/,
    );
  });

  it("fails maintainer voice in any public text: the owner, a ticket, a Studio code, a repo path", () => {
    const planted = (what: string) =>
      run({
        llmsFull: `${llmsFull}\n${what}\n`,
        md: (s) => (s === "button" ? `${md(s)}\n- ${what}\n` : md(s)),
        page: (s) =>
          s === "start-welcome" ? `${page(s)}\n${what}\n` : page(s),
      }).problems.join("\n");
    for (const what of [
      "Pinned for Alex 08.10.",
      "Closes the gap (#" + "356 H1).",
      "Chosen in Studio.",
      "The date pair (SI\u2011D3 B) wins.",
      "Result (A, default), expression (B).",
      "Import from `ui/dropdown-menu`.",
      "Read `$lib/engines/money`.",
      "<KitInternalOnly>x</KitInternalOnly>",
    ]) {
      const out = planted(what);
      expect(out, what).toMatch(
        /llms-full\.txt speaks in the maintainers' voice/,
      );
      expect(out, what).toMatch(/button: voice: c\/<slug>\.md speaks/);
      expect(out, what).toMatch(/start-welcome: p\/<slug>\.md speaks/);
    }
  });

  it("fails a Studio knob with a decision code, without the word Studio, and one typed by knobs.ts", () => {
    const broken = JSON.parse(JSON.stringify(kit)) as KitJson;
    const email = broken.components.find((c) => c.name === "EmailField")!;
    email.props.push(
      {
        name: "atLead",
        type: "boolean",
        required: false,
        description:
          "SI" + "-D" + "4 B: an @ lead that lights up once an @ is typed.",
      },
      {
        name: "tone",
        type: "TriggerTone",
        required: false,
        description: "How an active trigger looks.",
      },
    );
    const text = run({ kit: broken }).problems.join("\n");
    expect(text).toMatch(/email-field: studio: `atLead`/);
    expect(text).toMatch(/email-field: studio: `tone` .*typed TriggerTone/);
    for (const note of [
      "SI" + "-remembered-chip",
      "SI" + "-D" + "1 A/B",
      "(decided)",
      "D1 `single` decided A",
    ])
      expect(note).toMatch(DECISION_CODE);
  });

  it("fails a bare constant default (any all-caps name), a bare 'Deprecated.' and a lone tag", () => {
    const broken = JSON.parse(JSON.stringify(kit)) as KitJson;
    const button = broken.components.find((c) => c.name === "Button")!;
    button.props.push(
      {
        name: "a",
        type: "string",
        required: false,
        default: "CONTINUATION",
        description: "A fine note.",
      },
      {
        name: "b",
        type: "string",
        required: false,
        description: "Deprecated.",
      },
      {
        name: "c",
        type: "string",
        required: false,
        description: "`$bindable`.",
      },
    );
    const text = run({ kit: broken }).problems.join("\n");
    expect(text).toMatch(
      /button: defaults: `a` prints the constant CONTINUATION/,
    );
    expect(text).toMatch(/button: props: `b` is described by a bare tag/);
    expect(text).toMatch(/button: props: `c` is described by a bare tag/);
  });

  it("fails a story with a DoDont pair the index does not carry, and a component with none", () => {
    const broken = JSON.parse(JSON.stringify(kit)) as KitJson;
    const status = broken.components.find((c) => c.name === "StatusPill")!;
    delete status.doDont;
    const text = run({
      kit: broken,
      storyDoDont: new Set([status.docsId!]),
    }).problems.join("\n");
    expect(text).toMatch(/status-pill: dodont: its story has a <DoDont> pair/);
    expect(run({ kit: broken }).problems.join("\n")).toMatch(
      /status-pill: dodont: no do\/don't pair/,
    );
  });

  it("fails a do/don't side that imports a test helper or passes a deprecated value", () => {
    const broken = JSON.parse(JSON.stringify(kit)) as KitJson;
    const button = broken.components.find((c) => c.name === "Button")!;
    button.doDont = [
      {
        goodWhy: button.doDont![0]!.goodWhy,
        badWhy: button.doDont![0]!.badWhy,
        good: 'import { fn } from "storybook/test";\n<Button variant="outline" onclick={fn()} />',
      },
    ];
    const text = run({ kit: broken }).problems.join("\n");
    expect(text).toMatch(
      /button: dodont: a do\/don't side imports "storybook\/test"/,
    );
    expect(text).toMatch(/button: dodont: .*deprecated variant="outline"/);
  });

  it("fails maintainer content, internal status words and JSX in the public files", () => {
    const text = run({
      llms: `${llms}\n- [X](/c/x.md) (unverified, core): y \`import X from "$lib/components/x.svelte";\``,
      md: (s) =>
        s === "button"
          ? `${md("button")}\n## Held in place by\n\n- \`tests/unit/ci-classify.test.ts\`\n`
          : md(s),
      page: (s) =>
        s === "start-welcome"
          ? `${page(s)}\n<a href="/x"><code>x</code></a> {/* c */}`
          : page(s),
    }).problems.join("\n");
    expect(text).toMatch(/llms.txt carries maintainer content/);
    expect(text).toMatch(/llms.txt prints an internal status word/);
    expect(text).toMatch(/button: public: .*maintainer content/);
    expect(text).toMatch(/start-welcome: p\/<slug>.md leaks MDX or JSX/);
  });

  it("the public files carry no provenance: Stable, Beta or Deprecated, no callers, lineage or test lists", () => {
    expect(llms).toMatch(/\(Stable\)/);
    expect(llms).not.toMatch(/\((?:stable|gap|unverified)/);
    expect(llms).not.toContain("$lib/components");
    expect(md("button")).toMatch(/^- Status: Stable$/m);
    for (const row of rows.slice(0, 200)) {
      const text = componentMd(row, "/handbook", PUBLIC);
      expect(text).not.toMatch(
        /Held in place by|Lineage:|app callers|- Source:/,
      );
    }
    // The internal build keeps them.
    expect(componentMd(rows.find((r) => r.slug === "button")!, "")).toContain(
      "- Layer: core",
    );
  });

  it("a family's Root keeps the primitive's props and the defaults its destructuring gives", () => {
    const dialog = kit.components.find((c) => c.name === "Dialog")!;
    const root = dialog.parts!.find((p) => p.name === "Dialog.Root")!;
    expect(root.props.map((p) => p.name)).toEqual(
      expect.arrayContaining(["open", "onOpenChange"]),
    );
    const open = root.props.find((p) => p.name === "open")!;
    expect(open.default).toBe("false");
    expect(open.bindable).toBe(true);
  });

  it("a family lists its parts and is imported as a namespace", () => {
    const dialog = kit.components.find((c) => c.name === "Dialog")!;
    expect(dialog.importLine).toBe(
      'import * as Dialog from "@aurora/svelte/dialog";',
    );
    expect(dialog.parts?.map((p) => p.name)).toContain("Dialog.Content");
    expect(md("dialog")).toMatch(/### Dialog\.Content/);
  });

  it("an allowlist line that now passes is itself a failure", () => {
    const { problems } = run({
      allow: new Map([["button example", "gone stale"]]),
    });
    expect(problems.join("\n")).toMatch(
      /allowlist: "button example" now passes/,
    );
  });

  it("a component's page carries the same example kit.json does", () => {
    const button = kit.components.find((c) => c.name === "Button")!;
    expect(md("button")).toContain(button.examples![0]!.code);
  });
});

describe("the pages that are not components", () => {
  it("every Start and Foundations page has a Markdown twin that llms.txt links", () => {
    expect(pages.length).toBeGreaterThan(5);
    expect(kit.pages?.map((p) => p.slug)).toEqual(pages.map((p) => p.slug));
    const { problems } = run();
    expect(problems.filter((p) => p.includes("p/<slug>.md"))).toEqual([]);
    expect(llms).toContain("/handbook/p/foundations-color.md");
    expect(page("foundations-icons")).toContain(
      'import Check from "@lucide/svelte/icons/check";',
    );
  });

  it("fails a page whose twin is missing or not linked", () => {
    const { problems } = run({
      llms: llms.replace("/p/foundations-color.md", "/p/gone.md"),
      page: (slug) => (slug === "foundations-motion" ? null : page(slug)),
    });
    const text = problems.join("\n");
    expect(text).toMatch(/foundations-color: llms.txt has no link/);
    expect(text).toMatch(
      /foundations-motion: its p\/<slug>.md page is not in the build/,
    );
  });

  it("every Foundations page and Choose a component mounts its own Markdown row", () => {
    // Welcome is named by the Handbook's start section; every other page names itself.
    for (const p of pages.filter((x) => x.slug !== "start-welcome"))
      expect(
        readFileSync(join(REPO, p.source), "utf8"),
        `${p.source} needs <KitAgentLinks title="${p.title}" />`,
      ).toContain(`<KitAgentLinks title="${p.title}" />`);
  });
});
