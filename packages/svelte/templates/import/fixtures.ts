import type { ComponentProps } from "svelte";
import type Import from "./Import.svelte";
import type { ImportCheck } from "./Import.svelte";

type Props = ComponentProps<typeof Import>;

const at = (local: string) => `${local}@example.org`;

const NEW: [string, string, string?][] = [
  ["Amadou Fennimore", "amadou.fennimore"],
  ["Beatrix Osei-Larkin", "beatrix.osei-larkin", "Reviewer"],
  ["Cosima Wetherby", "cosima.wetherby"],
  ["Dov Lindqvist", "dov.lindqvist"],
  ["Esperanza Holt", "esperanza.holt"],
  ["Farid Marchbanks", "farid.marchbanks"],
  ["Greta Ndiaye", "greta.ndiaye", "Reviewer"],
  ["Hollis Abernathy", "hollis.abernathy"],
  ["Ilse Tremaine", "ilse.tremaine"],
  ["Joaquim Stoddard", "joaquim.stoddard"],
  ["Kerensa Blythe", "kerensa.blythe"],
  ["Lazlo Penhallow", "lazlo.penhallow"],
];
const people = NEW.map(([name, local, role = "Member"], i) => ({
  id: `new-${i + 1}`,
  name,
  email: at(local),
  role,
}));

const check: ImportCheck = {
  id: "imp-2026-09-14",
  fileName: "people-september.csv",
  added: { count: people.length, rows: people },
  changed: {
    count: 4,
    removed: 1,
    rows: [
      {
        id: "p-0067",
        name: "Noor Castellan",
        changes: [{ label: "Phone", before: "+49 40 555 0186" }],
      },
      {
        id: "p-0031",
        name: "Ayumi Hollowell",
        changes: [
          {
            label: "Phone",
            before: "+49 221 555 0142",
            after: "+49 221 555 0177",
          },
        ],
      },
      {
        id: "p-0044",
        name: "Imani Rookwood",
        changes: [
          { label: "Role", before: "Member", after: "Reviewer" },
          { label: "Phone", after: "+49 30 555 0119" },
        ],
      },
      {
        id: "p-0052",
        name: "Linh Harrowgate",
        changes: [
          { label: "Name", before: "Linh Harrow", after: "Linh Harrowgate" },
        ],
      },
    ],
  },
  unchanged: 61,
  problems: {
    count: 3,
    fileHref: "#rows-to-put-right.csv",
    rows: [
      {
        row: 14,
        name: "Matthis Quillfeather",
        reason: "The email address has no @: matthis.quillfeather.example.org.",
      },
      {
        row: 38,
        reason:
          "The name is missing. The email address is sunniva@example.org.",
      },
      {
        row: 52,
        name: "Tobiah Winterbourne",
        reason:
          "“Cashier” is not a role here. Use Member, Reviewer or Treasurer.",
      },
    ],
  },
  unusedColumns: ["Birthday"],
};

const none = { count: 0, rows: [] };

/**
 * Props for every state the manifest lists. `demo.go` shows another state in
 * place, the way a form action's answer would: the Atlas has no server.
 */
export function states(demo: {
  go: (state: string) => void;
}): Record<string, Props> {
  const base: Props = {
    listHref: "#people",
    newHref: "#import",
    exampleHref: "#example.csv",
    onact: (act, event) => {
      event.preventDefault();
      demo.go(act === "check" ? "default" : "done");
    },
  };
  return {
    default: { ...base, check },
    choose: base,
    unreadable: {
      ...base,
      refusal: {
        ok: false,
        act: "check",
        message:
          "This file has no column called “Email”. Add it to the first row and choose the file again.",
      },
    },
    checking: { ...base, pending: "check", done: { rows: 48, of: 80 } },
    clean: {
      ...base,
      check: {
        ...check,
        changed: none,
        problems: none,
        unusedColumns: undefined,
      },
    },
    nothing: {
      ...base,
      check: {
        ...check,
        added: none,
        changed: none,
        problems: none,
        unusedColumns: undefined,
      },
    },
    unusable: {
      ...base,
      check: {
        ...check,
        added: none,
        changed: none,
        unchanged: 0,
        problems: {
          ...check.problems,
          rows: check.problems.rows.map((row, i) => ({ ...row, row: i + 2 })),
        },
      },
    },
    importing: {
      ...base,
      check,
      pending: "import",
      done: { rows: 9, of: 16 },
    },
    refused: {
      ...base,
      check: {
        ...check,
        id: "imp-2026-09-14-b",
        changed: {
          ...check.changed,
          rows: check.changed.rows.map((row) =>
            row.id === "p-0044"
              ? {
                  ...row,
                  changes: row.changes.filter((at) => at.label !== "Role"),
                }
              : row,
          ),
        },
      },
      refusal: {
        ok: false,
        act: "import",
        message:
          "Imani Rookwood was made a reviewer a moment ago, so the file no longer changes that. Look it over and import again.",
      },
    },
    done: {
      ...base,
      check,
      result: { added: check.added.count, changed: check.changed.count },
    },
    long: {
      ...base,
      check: {
        id: "imp-long",
        fileName:
          "2026-09-14 export of all members and volunteers from the old administration, corrected, final version.xlsx",
        added: {
          count: 12_408,
          fileHref: "#all-new-people.csv",
          rows: [
            {
              id: "long-1",
              name: "Maximiliane Ottilie von Hohenfels-Wintersteiger",
              email: at("maximiliane.von.hohenfels-wintersteiger"),
              role: "Reviewer",
            },
            ...people,
          ],
        },
        changed: {
          count: 1_037,
          removed: 42,
          fileHref: "#all-changes.csv",
          rows: [
            {
              id: "long-2",
              name: "Bartholomäus Alexander Featherstonehaugh-Montgomery",
              changes: [
                {
                  label: "Email for letters",
                  before: at("bartholomaeus.featherstonehaugh"),
                  after: at(
                    "bartholomaeus.alexander.featherstonehaugh-montgomery",
                  ),
                },
                {
                  label: "Home address",
                  before:
                    "Wilhelmine-von-Grävenitz-Straße 114, 69115 Heidelberg",
                },
                {
                  label: "Second telephone number",
                  after: "+49 6221 555 01988",
                },
              ],
            },
            ...check.changed.rows,
          ],
        },
        unchanged: 88_214,
        problems: {
          count: 216,
          fileHref: "#rows-to-put-right.csv",
          rows: [
            ...check.problems.rows,
            {
              row: 10_482,
              name: "Maximiliane Ottilie von Hohenfels-Wintersteiger",
              reason:
                "The same email address stands in row 214 with another name. An address belongs to one person: give one of the two rows an address of its own, or take one of them out.",
            },
          ],
        },
        unusedColumns: [
          "Birthday",
          "Second telephone number",
          "Remarks from the old administration",
          "Date of entry",
        ],
      },
    },
  };
}
