// @vitest-environment node
/**
 * The references of `aurora-building-screens` keep up with the package. An
 * agent that builds a new screen reads these files and no release notes, so a
 * component or a rule the references do not name does not exist for it.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const PACKAGE = resolve("packages/svelte");
const UI = resolve("packages/svelte/src/lib/components/ui");
const REFERENCES = join(PACKAGE, "skills/aurora-building-screens/references");
const forms = readFileSync(join(REFERENCES, "forms.md"), "utf8");
const pinned = readFileSync(join(REFERENCES, "pinned-regions.md"), "utf8");
const dialogs = readFileSync(join(REFERENCES, "dialogs.md"), "utf8");

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const svelte = walk(UI).filter((path) => path.endsWith(".svelte"));
const read = (path: string) => readFileSync(path, "utf8");

/** `radio-group` is the folder of `RadioGroup`. */
const pascal = (folder: string) =>
  folder.replace(/(^|-)([a-z])/g, (_all, _dash, letter: string) =>
    letter.toUpperCase(),
  );
const named = (text: string) =>
  [...text.matchAll(/`([A-Z][A-Za-z]+)[`.]/g)].map((m) => m[1] ?? "");

describe("the forms reference", () => {
  it("lists exactly the controls that join a Field", () => {
    // A kit control joins by calling joinField; the Field's own folder holds the hook.
    const joining = svelte
      .filter(
        (path) =>
          !/\.(stories|test|demo|showcase)\.svelte$/.test(path) &&
          basename(dirname(path)) !== "field" &&
          read(path).includes("joinField("),
      )
      .map((path) => pascal(basename(dirname(path))));
    expect(joining.length).toBeGreaterThan(0);
    const list = /controls that join a Field:([^.]*)\./.exec(forms)?.[1] ?? "";
    expect(named(list).sort()).toEqual([...new Set(joining)].sort());
  });

  it("names every component of the Handbook's field group", () => {
    const group = new Set(
      svelte
        .filter((path) => path.endsWith(".stories.svelte"))
        .flatMap((path) => [
          ...read(path).matchAll(/title:\s*"Components\/Fields\/([A-Za-z]+)"/g),
        ])
        .map((m) => m[1] ?? ""),
    );
    expect(group.size).toBeGreaterThan(0);
    const known = new Set(named(forms));
    expect([...group].filter((name) => !known.has(name)).sort()).toEqual([]);
  });

  it("names only entries the package has", () => {
    const { exports } = JSON.parse(read(join(PACKAGE, "package.json")));
    const entries = [...forms.matchAll(/@aurora\/svelte\/([a-z-]+)/g)].map(
      (m) => m[1] ?? "",
    );
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.filter((entry) => !(`./${entry}` in exports))).toEqual([]);
  });

  it("names every form rhythm, and puts its own example on one", () => {
    const source = read(join(UI, "field-group/form-rhythm.ts"));
    const list = /FORM_RHYTHMS[^=]*=\s*Object\.freeze\(\[([^\]]*)\]/.exec(
      source,
    )?.[1];
    const rhythms = [...(list ?? "").matchAll(/"([a-z]+)"/g)].map(
      (m) => m[1] ?? "",
    );
    expect(rhythms).toContain("regular");
    for (const rhythm of rhythms) expect(forms).toContain(`\`${rhythm}\``);
    const example = /```svelte\n([\s\S]*?)```/.exec(forms)?.[1] ?? "";
    const form = /<form[^>]*>/.exec(example)?.[0] ?? "";
    expect(form).toContain("form-rows");
    // The class sets the gap the pitch counts on: a gap of its own breaks it.
    expect(form).not.toMatch(/\bgap-/);
  });

  it("warns a self-validating form for as long as NumberField speaks through the browser's validity", () => {
    const field = read(join(UI, "number-field/NumberField.svelte"));
    expect(forms.includes("`novalidate`")).toBe(
      field.includes("setCustomValidity("),
    );
  });
});

describe("the dialogs reference", () => {
  const surfaces = [
    "dialog/dialog-content.svelte",
    "sheet/sheet-content.svelte",
    "bottom-sheet/BottomSheet.svelte",
  ].map((file) => read(join(UI, file)));

  it("names the history entry the three surfaces take", () => {
    expect(dialogs).toContain('`historyEntry="<key>"`');
    for (const surface of surfaces) expect(surface).toMatch(/\bhistoryEntry,/);
  });

  it("shows the dialog that keeps input as tests/sveltekit drives it", () => {
    const example = /```svelte\n([\s\S]*?)```/.exec(dialogs)?.[1];
    const source = read(
      resolve("examples/sveltekit/src/routes/keeps-input/EntryDialog.svelte"),
    );
    expect(example, "copy EntryDialog.svelte into dialogs.md again").toBe(
      source.replaceAll("\t", "  "),
    );
  });

  it("warns of the two faults of a history entry only while the source has them", () => {
    // SvelteKit 3 adds the entry a moment after pushState: an index read on the next line is the old one.
    const back = read(join(UI, "overlay/back.svelte.ts"));
    expect(
      dialogs.includes("on SvelteKit 3 the"),
      "the fault is fixed or its code moved: rule 5 of dialogs.md",
    ).toBe(
      /pushState\([^\n]*\);\s*pushedIndex = router\.historyIndex/.test(back),
    );
    // The calendar's own entry drops the state of the dialog it stands in.
    const picker = read(join(UI, "date-field/DatePicker.svelte"));
    expect(
      dialogs.includes(
        "the calendar of a `DateField` inside closes the dialog",
      ),
      "the fault is fixed or its code moved: rule 5 of dialogs.md",
    ).toBe(picker.includes("pushState('', { datePicker: pickerId })"));
  });

  it("names the older open getter only while the sheet still takes it", () => {
    const sheet = surfaces[2] ?? "";
    expect(dialogs.includes("`isOpen`")).toBe(/\bisOpen\?:/.test(sheet));
    expect(dialogs).toMatch(/`isOpen`[^.]*deprecated/);
  });
});

describe("the pinned-regions reference", () => {
  it("builds its worked example with the utilities it tells readers to use", () => {
    const css = read(
      resolve("packages/svelte/src/lib/styles/surfaces-chrome.css"),
    );
    const utilities = [
      ...pinned.matchAll(/`((?:chrome|pinned)-[a-z-]+)`/g),
    ].map((m) => m[1] ?? "");
    expect(utilities.length).toBeGreaterThan(0);
    for (const utility of utilities)
      expect(css, utility).toContain(`@utility ${utility} {`);
    const example = /```svelte\n([\s\S]*?)```/.exec(pinned)?.[1] ?? "";
    expect(example).toContain("chrome-pinned");
    expect(example).toMatch(/pinned-fade-(?:above|below)/);
    expect(example).toContain("use:stuck");
  });
});
