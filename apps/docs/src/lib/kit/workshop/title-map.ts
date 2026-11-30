/**
 * Where the app's own story titles land in the kit index.
 *
 * The Handbook's pages already carry their final titles (the tree is
 * `apps/docs/src/lib/kit/taxonomy.ts`). What is left here are the stories of
 * the reference app (`src/lib`, the app's own workshop Storybook, not the
 * Handbook): kit-gen reads their titles to class them as product parts and
 * to group them in kit.json. A row goes when the app story carries its new
 * title itself.
 */

export interface TitleMove {
  /** The title as the story declares it today. */
  from: string;
  /** The title it moves to. */
  to: string;
  /** Why it lands there, when the group is not obvious from the name. */
  note?: string;
}

const C = (group: string, name: string) => `Components/${group}/${name}`;
const P = (name: string) => `Product/${name}`;

/** Old title → new title, for the app's stories only. */
export const TITLE_MAP: TitleMove[] = [
  {
    from: "Layout/Topbar",
    to: P("Topbar"),
    note: "Admin chrome with the Verein's name; not app-agnostic.",
  },

  // Product parts: they carry the Verein's domain (Auslage, Jahr, Festschreibung, Beitrag, Mitglieder).
  { from: "Components/AuslageStatusChip", to: P("AuslageStatusChip") },
  { from: "Components/JahrField", to: P("JahrField") },
  { from: "Components/LockChip", to: P("LockChip") },
  { from: "Components/Lists & data/MonthGroup", to: P("MonthGroup") },
  { from: "Components/Lists & data/TaskRow", to: P("TaskRow") },
  { from: "Components/Lists & data/TransactionRow", to: P("TransactionRow") },
  { from: "Components/ListStatusPill", to: P("ListStatusPill") },
  { from: "Components/StatusMedallion", to: P("StatusMedallion") },
  { from: "Components/StatusTimeline", to: P("StatusTimeline") },
  { from: "Composites/BeitragCell", to: P("BeitragCell") },
  { from: "Composites/BeitragCellDialog", to: P("BeitragCellDialog") },
  { from: "Composites/MemberMatrixRows", to: P("MemberMatrixRows") },
  {
    from: "Composites/BelegViewer",
    to: P("BelegViewer"),
    note: "Serves /api/files URLs; app-owned.",
  },
  {
    from: "Composites/CellPopover",
    to: P("CellPopover"),
    note: "Only the Mitglieder matrix uses it.",
  },
  {
    from: "Composites/YearMenu",
    to: P("YearMenu"),
    note: "Buchungsjahr switcher.",
  },
  {
    from: "Components/LockBanner",
    to: P("LockBanner"),
    note: "Festschreibung banner.",
  },
  {
    from: "Composites/SelectionBar",
    to: P("MemberBulkBar"),
    note: "The Mitglieder bulk bar, product/member-bulk-bar's MemberBulkBar; ui/selection-bar keeps SelectionBar.",
  },

  // App compositions in the Atlas's families.
  { from: "Composites/StageBanner", to: C("Feedback", "StageBanner") },
  { from: "Composites/PageShell", to: C("Page frames", "PageShell") },
  { from: "Composites/PageHeader", to: C("Page frames", "PageHeader") },
  { from: "Composites/DetailHero", to: C("Page frames", "DetailHero") },
  { from: "Composites/MemberShell", to: C("Page frames", "MemberShell") },
  { from: "Composites/ErrorScreen", to: C("Page frames", "ErrorScreen") },
];

/** Where a title goes, or null when it already sits in the tree. */
export function destinationOf(title: string): string | null {
  return TITLE_MAP.find((m) => m.from === title)?.to ?? null;
}
