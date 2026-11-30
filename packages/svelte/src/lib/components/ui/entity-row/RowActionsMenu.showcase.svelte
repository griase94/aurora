<script module lang="ts">
  import { RowActionsMenu } from "./index.js";
  import { DropdownMenuItem, DropdownMenuSeparator } from "../dropdown-menu/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "row-actions-menu",
    title: "RowActionsMenu",
    group: "overlays",
    source: "packages/svelte/src/lib/components/ui/entity-row/RowActionsMenu.svelte",
    importFrom: "@aurora/svelte/entity-row",
    importName: "RowActionsMenu",
    tileWidth: 380,
    line: { en: "The row kebab, named for its row", de: "Der Zeilen-Kebab, nach der Zeile benannt" },
    keywords: ["kebab", "menu", "row", "actions", "more", "dropdown", "aktionen"],
    stage: { mode: "frame", height: 420 },
    controls: {
      open: { type: "boolean", default: true, label: { en: "the menu is open", de: "das Menü ist offen" } },
      align: { type: "select", options: ["end", "start"], default: "end" },
    },
    playground,
    tile,
    code: (a) =>
      `<RowActionsMenu label="Aktionen für Kathrin Wimmer-Grasegger"${a["align"] === "start" ? ' align="start"' : ""} {items} />\n\n{#snippet items({ close }: { close: () => void })}\n  <DropdownMenuItem onSelect={close}>Bearbeiten</DropdownMenuItem>\n  <DropdownMenuItem onSelect={close}>Beitrag buchen</DropdownMenuItem>\n  <DropdownMenuSeparator />\n  <DropdownMenuItem onSelect={close}>Austritt erfassen…</DropdownMenuItem>\n{/snippet}`,
    codeScript: () => `import { DropdownMenuItem, DropdownMenuSeparator } from "@aurora/svelte/dropdown-menu";`,
    rules: [
      {
        good: goodName,
        bad: badName,
        goodWhy: { en: "The kebab names its row: 'Aktionen für Kathrin Wimmer-Grasegger'.", de: "Der Kebab nennt seine Zeile: „Aktionen für Kathrin Wimmer-Grasegger“." },
        badWhy: { en: "Twenty buttons all called 'Mehr': a screen reader list of identical names.", de: "Zwanzig Knöpfe, alle „Mehr“: eine Screenreader-Liste gleicher Namen." },
      },
    ],
    a11y: {
      role: "button (aria-haspopup=menu) and a menu of menuitems",
      focus: { en: "The ring on the kebab; focus returns there on close.", de: "Der Ring am Kebab; beim Schließen kehrt der Fokus dorthin zurück." },
      hit: { en: "44 px on touch, 36 px from md.", de: "44 px auf Touch, 36 px ab md." },
    },
  };
</script>

{#snippet items({ close }: { close: () => void })}
  <DropdownMenuItem onSelect={close}>Bearbeiten</DropdownMenuItem>
  <DropdownMenuItem onSelect={close}>Beitrag buchen</DropdownMenuItem>
  <DropdownMenuItem onSelect={close}>Erinnerung senden</DropdownMenuItem>
  <DropdownMenuSeparator />
  <DropdownMenuItem onSelect={close}>Austritt erfassen…</DropdownMenuItem>
{/snippet}
{#snippet row(open: boolean, align: "start" | "end")}
  <div class="flex w-full max-w-sm items-center justify-between gap-3 {CARD_SURFACE} py-2 pr-2 pl-4">
    <span class="min-w-0 truncate text-lead font-semibold whitespace-nowrap text-ink-900">Wimmer-Grasegger, Kathrin</span>
    <RowActionsMenu label="Aktionen für Kathrin Wimmer-Grasegger" {items} {open} {align} />
  </div>
{/snippet}
{#snippet playground(a: Args)}
  <div class="flex w-full justify-center p-4">
    {#key `${a.open}-${a.align}`}{@render row(Boolean(a.open), a.align === "start" ? "start" : "end")}{/key}
  </div>
{/snippet}
{#snippet tile()}<div class="flex w-full justify-center">{@render row(false, "end")}</div>{/snippet}
{#snippet goodName()}<span class="font-mono text-meta text-ink-700">aria-label="Aktionen für Kathrin Wimmer-Grasegger"</span>{/snippet}
{#snippet badName()}<span class="font-mono text-meta text-ink-700">aria-label="Mehr"</span>{/snippet}
