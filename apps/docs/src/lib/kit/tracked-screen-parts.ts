/**
 * The admin and files components kit-gen tracks by hand (`NAMED_TARGETS` in
 * kit-gen.ts): admin/ is full of screens, and a screen has no row.
 * tests/unit/kit-page-folder.test.ts holds this list against kit-gen's.
 *
 * Its own module: the public Handbook has no page for an app screen part, and
 * its build answers this module with an empty list (`publicDatasets`,
 * .storybook/public-elide.ts), so no app file path reaches the bundle.
 */
export const TRACKED_SCREEN_PARTS: readonly string[] = [
  "src/lib/components/admin/YearMenu.svelte",
  "src/lib/components/admin/inbox/DecisionBand.svelte",
  "src/lib/components/admin/members/BeitragCell.svelte",
  "src/lib/components/admin/members/BeitragCellDialog.svelte",
  "src/lib/components/admin/members/CellPopover.svelte",
  "src/lib/components/admin/members/MemberMatrixRows.svelte",
  "src/lib/components/files/BelegViewer.svelte",
];
