// The issue standard holds together: every label a form sets exists in
// .github/labels.json, every section the standard asks for before an issue
// is ready is a field of that kind's form, and the forms share one spine so
// triage and the gap flow read one shape.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { diffLabels, issueForms, wantedLabels } from "./issue-labels.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

interface Kind {
  form: string;
  label: string;
  ready: string[];
  judgement: string[];
}
const standard: {
  spine: string[];
  kinds: Record<string, Kind>;
  legacy: { labels: Record<string, string>; headings: Record<string, string> };
} = JSON.parse(
  readFileSync(join(REPO, ".github", "issue-standard.json"), "utf8"),
);
const forms = issueForms();
const labels = wantedLabels();
const names = new Set(labels.map((l) => l.name));

describe("the labels file", () => {
  it("names each label once, with a six-digit colour and a description GitHub accepts", () => {
    expect(new Set(labels.map((l) => l.name.toLowerCase())).size).toBe(
      labels.length,
    );
    for (const l of labels) {
      expect(l.color, l.name).toMatch(/^[0-9a-f]{6}$/);
      expect(l.description.length, l.name).toBeGreaterThan(0);
      expect(l.description.length, l.name).toBeLessThanOrEqual(100);
    }
  });

  it("holds every label an issue form sets", () => {
    const unknown = forms.flatMap((f) =>
      f.labels.filter((l) => !names.has(l)).map((l) => `${f.file}: ${l}`),
    );
    expect(unknown).toEqual([]);
  });
});

describe("the issue forms", () => {
  // GitHub drops a form it cannot parse without saying so
  it("are built from elements GitHub accepts", () => {
    const types = ["markdown", "textarea", "input", "dropdown", "checkboxes"];
    for (const f of forms) {
      expect(f.name.trim(), f.file).not.toBe("");
      expect(f.description.trim(), f.file).not.toBe("");
      for (const field of f.fields) {
        const at = `${f.file}: ${field.id}`;
        expect(types, at).toContain(field.type);
        if (field.render !== undefined) expect(field.type, at).toBe("textarea");
        if (field.type !== "dropdown") continue;
        const options = field.options as unknown[];
        expect(Array.isArray(options) && options.length > 0, at).toBe(true);
        expect(new Set(options).size, at).toBe(options.length);
        for (const option of options)
          expect(typeof option === "string" && option.trim() !== "", at).toBe(
            true,
          );
      }
    }
  });

  it("each have unique field ids and headings, and start in triage", () => {
    expect(forms.length).toBeGreaterThan(0);
    for (const f of forms) {
      const ids = f.fields.map((x) => x.id);
      const heads = f.fields.map((x) => x.label);
      expect(new Set(ids).size, f.file).toBe(ids.length);
      expect(new Set(heads).size, f.file).toBe(heads.length);
      expect(ids.every(Boolean) && heads.every(Boolean), f.file).toBe(true);
      expect(f.labels, f.file).toContain("state:needs-triage");
    }
  });

  it("share the spine, required in every form", () => {
    for (const f of forms)
      for (const section of standard.spine) {
        const field = f.fields.find((x) => x.label === section);
        expect(field?.required, `${f.file}: ${section}`).toBe(true);
      }
  });
});

describe("the issue standard", () => {
  it("gives every form one kind, and every kind its form and label", () => {
    const kinds = Object.values(standard.kinds);
    expect(kinds.map((k) => k.form).sort()).toEqual(
      forms.map((f) => f.file).sort(),
    );
    for (const [id, kind] of Object.entries(standard.kinds)) {
      const form = forms.find((f) => f.file === kind.form);
      expect(form?.labels, id).toContain(kind.label);
      expect(kind.label, id).toBe(`kind:${id}`);
    }
  });

  it("asks only for sections its form has, and for every required one", () => {
    for (const [id, kind] of Object.entries(standard.kinds)) {
      const form = forms.find((f) => f.file === kind.form)!;
      const heads = form.fields.map((x) => x.label);
      expect(
        kind.ready.filter((s) => !heads.includes(s)),
        `${id}: ready sections the form lacks`,
      ).toEqual([]);
      expect(
        form.fields
          .filter((x) => x.required && !kind.ready.includes(x.label))
          .map((x) => x.label),
        `${id}: required fields missing from ready`,
      ).toEqual([]);
      expect(kind.judgement.length, id).toBeGreaterThan(0);
    }
  });

  it("maps old labels and headings onto ones that exist", () => {
    const heads = new Set(forms.flatMap((f) => f.fields.map((x) => x.label)));
    for (const to of Object.values(standard.legacy.labels))
      expect(names.has(to), to).toBe(true);
    for (const to of Object.values(standard.legacy.headings))
      expect(heads.has(to), to).toBe(true);
  });
});

describe("diffLabels", () => {
  const wanted = [
    { name: "kind:request", color: "1d76db", description: "A" },
    { name: "size:s", color: "c5def5", description: "B" },
  ];
  it("finds a missing label and one whose colour or text differs, ignoring case", () => {
    expect(
      diffLabels(wanted, [
        { name: "Kind:Request", color: "1D76DB", description: "A" },
      ]),
    ).toEqual({ missing: [wanted[1]], changed: [] });
    expect(
      diffLabels(wanted, [
        { name: "kind:request", color: "000000", description: "A" },
        { name: "size:s", color: "c5def5", description: "other" },
      ]),
    ).toEqual({ missing: [], changed: wanted });
  });
  it("is empty when everything matches, and never lists a label the file does not name", () => {
    expect(
      diffLabels(wanted, [
        ...wanted,
        { name: "area:tokens", color: "5319e7", description: "" },
      ]),
    ).toEqual({ missing: [], changed: [] });
  });
});
