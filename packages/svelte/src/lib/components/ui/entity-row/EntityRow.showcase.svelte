<script module lang="ts">
  import { EntityRow, EntityList, RowActionsMenu } from "./index.js";
  import { DropdownMenuItem } from "../dropdown-menu/index.js";
  import { StatusPill } from "../status-pill/index.js";
  import { IdChip } from "../id-chip/index.js";
  import { Money } from "../money/index.js";
  import { Button } from "../button/index.js";
  import { REGELBEITRAG_CENTS } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "entity-row",
    title: "EntityRow",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/entity-row/EntityRow.svelte",
    importFrom: "@aurora/svelte/entity-row",
    importName: "EntityRow",
    tileShape: "wide",
    tileWidth: 520,
    line: { en: "One thing in a list: name, facts, status, amount, menu", de: "Eins in einer Liste: Name, Fakten, Status, Betrag, Menü" },
    keywords: ["row", "list", "entity", "member", "mitglied", "item", "kebab"],
    stage: { mode: "frame", height: 360, fit: true },
    controls: {
      muted: { type: "boolean", default: false, label: { en: "muted (ausgetreten)", de: "gedämpft (ausgetreten)" } },
      menu: { type: "boolean", default: true, label: { en: "row menu", de: "Zeilenmenü" } },
      leading: { type: "boolean", default: false, label: { en: "initials disc", de: "Initialen" } },
    },
    playground,
    tile,
    code: (a) =>
      `<EntityList label="Mitgliederliste">\n  <EntityRow role="listitem" title="Wimmer-Grasegger, Kathrin" href="/app/mitglieder/m-05"${a["muted"] ? " muted" : ""} {meta} {trailing}${a["leading"] ? " {leading}" : ""}${a["menu"] === false ? "" : " {actions}"} />\n</EntityList>\n\n{#snippet meta()}<IdChip value="M-0005" /><span>Ordentliches Mitglied</span><span>seit 2025</span>{/snippet}\n{#snippet trailing()}\n  <StatusPill tone="success" dot>Bezahlt</StatusPill>\n  <Money valueInCents={6_900} kind="einnahme" class="text-lead font-semibold" />\n{/snippet}` +
      (a["leading"] ? `\n{#snippet leading()}<span class="grid size-9 place-items-center rounded-full bg-muted text-meta font-semibold" aria-hidden="true">KW</span>{/snippet}` : "") +
      (a["menu"] === false ? "" : `\n{#snippet items({ close }: { close: () => void })}\n  <DropdownMenuItem onSelect={close}>Bearbeiten</DropdownMenuItem>\n  <DropdownMenuItem onSelect={close}>Beitrag buchen</DropdownMenuItem>\n{/snippet}\n{#snippet actions()}<RowActionsMenu label="Aktionen für Kathrin Wimmer-Grasegger" {items} />{/snippet}`),
    codeScript: (a) =>
      `import { EntityList${a["menu"] === false ? "" : ", RowActionsMenu"} } from "@aurora/svelte/entity-row";\n${a["menu"] === false ? "" : 'import { DropdownMenuItem } from "@aurora/svelte/dropdown-menu";\n'}import { StatusPill } from "@aurora/svelte/status-pill";\nimport { IdChip } from "@aurora/svelte/id-chip";\nimport { Money } from "@aurora/svelte/money-display";`,
    demos: [
      {
        id: "states",
        title: { en: "Rest, open and archived", de: "Ruhig, offen und archiviert" },
        note: { en: "Status first, then the amount; an archived row stays present and operable, only quieter.", de: "Erst der Status, dann der Betrag; eine archivierte Zeile bleibt da und bedienbar, nur leiser." },
        render: states,
      },
    ],
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "The whole row is the link to the record; what it is and where it stands ride in the meta line and the trailing slot.", de: "Die ganze Zeile ist der Link zum Datensatz; was er ist und wo er steht, stehen in der Meta-Zeile und am Ende." },
        badWhy: { en: "An extra „Öffnen“ button beside the row's own link: two targets for one action, and a tab stop more on every row.", de: "Ein zusätzlicher „Öffnen“-Knopf neben dem Link der Zeile: zwei Ziele für eine Handlung und ein Tab-Halt mehr in jeder Zeile." },
      },
    ],
    a11y: {
      role: "listitem holding a stretched link; the menu is a separate button",
      focus: { en: "Two stops per row: the link, then the menu.", de: "Zwei Stopps pro Zeile: der Link, dann das Menü." },
      hit: { en: "The kebab is 44 px on touch, 36 px from md.", de: "Der Kebab ist 44 px auf Touch, 36 px ab md." },
    },
  };
</script>

{#snippet meta()}<IdChip value="M-0005" /><span>Ordentliches Mitglied</span><span>seit 2025</span>{/snippet}
{#snippet trailing()}<StatusPill tone="success" dot>Bezahlt</StatusPill><Money valueInCents={REGELBEITRAG_CENTS} kind="einnahme" class="text-lead font-semibold" />{/snippet}
{#snippet trailingOpen()}<StatusPill tone="open" dot>Offen</StatusPill><Money valueInCents={REGELBEITRAG_CENTS} class="text-lead font-semibold" />{/snippet}
{#snippet archived()}<StatusPill tone="neutral" dot>archiviert</StatusPill>{/snippet}
{#snippet leading()}
  <span class="grid size-9 place-items-center rounded-full text-meta font-semibold text-white [background-image:var(--gradient-brand-strong)]" aria-hidden="true">KW</span>
{/snippet}
{#snippet menuItems({ close }: { close: () => void })}
  <DropdownMenuItem onSelect={close}>Bearbeiten</DropdownMenuItem>
  <DropdownMenuItem onSelect={close}>Beitrag buchen</DropdownMenuItem>
  <DropdownMenuItem onSelect={close}>Erinnerung senden</DropdownMenuItem>
{/snippet}
{#snippet actions()}<RowActionsMenu label="Aktionen für Kathrin Wimmer-Grasegger" items={menuItems} />{/snippet}
{#snippet playground(a: Args)}
  <!-- w-screen: the frame centres its content, and a row is a container
       (no intrinsic width), so it needs the frame's width given outright. -->
  <div class="w-screen p-4">
    <EntityList label="Mitgliederliste">
      <EntityRow
        role="listitem"
        title="Wimmer-Grasegger, Kathrin"
        href="#/c/entity-row"
        muted={Boolean(a.muted)}
        titleExtra={a.muted ? archived : undefined}
        {meta}
        {trailing}
        leading={a.leading ? leading : undefined}
        actions={a.menu === false ? undefined : actions}
      />
    </EntityList>
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-full">
    <EntityList label="Mitgliederliste">
      <EntityRow role="listitem" title="Wimmer-Grasegger, Kathrin" href="#/c/entity-row" {meta} {trailing} {actions} />
    </EntityList>
  </div>
{/snippet}
{#snippet states()}
  <div class="w-full">
    <EntityList label="Zustände">
      <EntityRow role="listitem" title="Huber, Anna" href="#/c/entity-row" {meta} {trailing} {actions} />
      <EntityRow role="listitem" title="Kaltenbrunner, Bernd" href="#/c/entity-row" {meta} trailing={trailingOpen} {actions} />
      <EntityRow role="listitem" title="Obermeier, Sepp" href="#/c/entity-row" muted titleExtra={archived} {meta} {trailing} {actions} />
    </EntityList>
  </div>
{/snippet}
{#snippet openBtn()}<Button size="sm" variant="secondary">Öffnen</Button>{/snippet}
{#snippet ruleDo()}
  <div class="w-full">
    <EntityList label="Mitgliederliste">
      <EntityRow role="listitem" title="Wimmer-Grasegger, Kathrin" href="#/c/entity-row" {meta} {trailing} />
    </EntityList>
  </div>
{/snippet}
{#snippet ruleDont()}
  <div class="w-full">
    <EntityList label="Mitgliederliste">
      <EntityRow role="listitem" title="Wimmer-Grasegger, Kathrin" href="#/c/entity-row" {meta} trailing={openBtn} />
    </EntityList>
  </div>
{/snippet}
