<script module lang="ts">
  import * as DropdownMenu from "./index.js";
  import { Button } from "../button/index.js";
  import OverlayFrame from "../dialog/OverlayFrame.svelte";
  import { FRAMED } from "../overlay-motion/framed";
  import Pencil from "@lucide/svelte/icons/pencil";
  import FileText from "@lucide/svelte/icons/file-text";
  import Undo2 from "@lucide/svelte/icons/undo-2";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";
  import type { DropdownMenuPresentation } from "./index.js";

  const PRESENTATIONS = { anchored: 1, sheet: 1, auto: 1 } satisfies Record<DropdownMenuPresentation, 1>;

  const YEARS = [
    { value: "2026", label: "2026" },
    { value: "2025", label: "2025 · locked" },
    { value: "2024", label: "2024 · locked" },
  ];

  export const entry: ShowcaseEntry = {
    id: "dropdown-menu",
    title: "DropdownMenu",
    group: "overlays",
    source: "packages/svelte/src/lib/components/ui/dropdown-menu/dropdown-menu.svelte",
    importFrom: "@aurora/svelte/dropdown-menu",
    importName: "DropdownMenu",
    importNamespace: true,
    tileShape: "tall",
    tileWidth: 320,
    line: { en: "Actions or one choice behind a trigger", de: "Handlungen oder eine Wahl hinter einem Auslöser" },
    keywords: ["menu", "dropdown", "actions", "jahr", "context menu"],
    stage: { mode: "frame", height: 400 },
    controls: {
      open: { type: "boolean", default: true, label: { en: "the menu is open", de: "das Menü ist offen" } },
      presentation: { type: "select", options: Object.keys(PRESENTATIONS), default: "anchored" },
    },
    playground,
    tile,
    code: (a) =>
      `<DropdownMenu.Root>\n  <DropdownMenu.Trigger>\n    {#snippet child({ props })}<Button variant="secondary" {...props}>Financial year {year}</Button>{/snippet}\n  </DropdownMenu.Trigger>\n  <DropdownMenu.Content${a["presentation"] && a["presentation"] !== "anchored" ? ` presentation="${a["presentation"]}"` : ""}>\n    <DropdownMenu.Label>Financial year</DropdownMenu.Label>\n    <DropdownMenu.RadioGroup bind:value={year}>\n      <DropdownMenu.RadioItem value="2026">2026</DropdownMenu.RadioItem>\n      <DropdownMenu.RadioItem value="2025">2025 · locked</DropdownMenu.RadioItem>\n    </DropdownMenu.RadioGroup>\n  </DropdownMenu.Content>\n</DropdownMenu.Root>`,
    codeScript: () => `import { Button } from "@aurora/svelte/button";\nlet year = $state("2026");`,
    demos: [
      {
        id: "actions",
        title: { en: "Row actions, the destructive one last", de: "Zeilenaktionen, die zerstörerische zuletzt" },
        note: { en: "A separator keeps 'Void' away from the everyday verbs.", de: "Ein Trenner hält „Void“ von den Alltagsverben fern." },
        render: actions,
      },
      {
        id: "switches",
        title: { en: "Several switches in one go", de: "Mehrere Schalter in einem Zug" },
        note: { en: "A checkbox row leaves the menu open; the Label names its group.", de: "Eine Checkbox-Zeile lässt das Menü offen; das Label benennt ihre Gruppe." },
        render: switches,
      },
    ],
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "The everyday verbs first; the destructive one last, after a separator, in critical ink.", de: "Die Alltagsverben zuerst; das zerstörerische zuletzt, nach einem Trenner, in kritischer Farbe." },
        badWhy: { en: "„Void“ first and in plain ink: the most dangerous verb is where the pointer lands first.", de: "„Void“ zuerst und in normaler Farbe: Das gefährlichste Verb steht, wo der Zeiger zuerst landet." },
      },
    ],
    a11y: {
      role: "button + menu (menuitem, menuitemcheckbox, menuitemradio)",
      focus: { en: "Roving focus inside; back to the trigger on close.", de: "Wandernder Fokus darin; beim Schließen zurück zum Auslöser." },
      hit: { en: "Items are 36 px with a pointer, 44 px under a finger.", de: "Einträge sind 36 px mit Maus, 44 px unter dem Finger." },
    },
  };
</script>

{#snippet trigger(props: Record<string, unknown>, jahr: string)}
  <Button variant="secondary" {...props}>Financial year {jahr}<ChevronDown /></Button>
{/snippet}
{#snippet items(jahr: string, setJahr: (v: string) => void)}
  <DropdownMenu.Label>Financial year</DropdownMenu.Label>
  <DropdownMenu.RadioGroup value={jahr} onValueChange={(v) => setJahr(v)}>
    {#each YEARS as y (y.value)}<DropdownMenu.RadioItem value={y.value}>{y.label}</DropdownMenu.RadioItem>{/each}
  </DropdownMenu.RadioGroup>
{/snippet}
{#snippet playground(a: Args)}
  <div class="min-h-[14rem]">
    <Stateful initial={Boolean(a.open)}>
      {#snippet children(open, set)}
        <Stateful initial="2026">
          {#snippet children(jahr, setJahr)}
            <!-- Read at each opening: another one is another menu. -->
            {#key a.presentation}
              <DropdownMenu.Root {open} onOpenChange={set}>
                <DropdownMenu.Trigger>{#snippet child({ props })}{@render trigger(props, jahr)}{/snippet}</DropdownMenu.Trigger>
                <DropdownMenu.Content class="w-60" presentation={a.presentation as DropdownMenuPresentation}>{@render items(jahr, setJahr)}</DropdownMenu.Content>
              </DropdownMenu.Root>
            {/key}
          {/snippet}
        </Stateful>
      {/snippet}
    </Stateful>
  </div>
{/snippet}
{#snippet tile()}
  <OverlayFrame height="15rem">
    {#snippet children(to)}
      <div class="p-4">
        <DropdownMenu.Root open>
          <DropdownMenu.Trigger>{#snippet child({ props })}{@render trigger(props, "2026")}{/snippet}</DropdownMenu.Trigger>
          <DropdownMenu.Content class="w-60" align="start" portalProps={{ to }} {...FRAMED}>{@render items("2026", () => {})}</DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>
    {/snippet}
  </OverlayFrame>
{/snippet}
{#snippet actions()}
  <div class="min-h-[13rem]">
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>{#snippet child({ props })}<Button variant="secondary" {...props}>Actions<ChevronDown /></Button>{/snippet}</DropdownMenu.Trigger>
      <DropdownMenu.Content class="w-56">
        <DropdownMenu.Item icon={Pencil} shortcut={["mod", "E"]}>Edit</DropdownMenu.Item>
        <DropdownMenu.Item icon={FileText}>View receipt</DropdownMenu.Item>
        <DropdownMenu.Separator />
        <DropdownMenu.Item icon={Undo2} tone="critical">Void…</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  </div>
{/snippet}
{#snippet switches()}
  <div class="min-h-[13rem]">
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>{#snippet child({ props })}<Button variant="secondary" {...props}>Columns<ChevronDown /></Button>{/snippet}</DropdownMenu.Trigger>
      <DropdownMenu.Content class="w-56">
        <DropdownMenu.Group>
          <DropdownMenu.Label>Columns</DropdownMenu.Label>
          <DropdownMenu.CheckboxItem checked>Amount</DropdownMenu.CheckboxItem>
          <DropdownMenu.CheckboxItem checked>Date</DropdownMenu.CheckboxItem>
          <DropdownMenu.CheckboxItem>Project</DropdownMenu.CheckboxItem>
        </DropdownMenu.Group>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  </div>
{/snippet}
{#snippet ruleMenu(destructiveLast: boolean)}
  <OverlayFrame height="13rem">
    {#snippet children(to)}
      <div class="p-4">
        <DropdownMenu.Root open>
          <DropdownMenu.Trigger>{#snippet child({ props })}<Button variant="secondary" {...props}>Actions<ChevronDown /></Button>{/snippet}</DropdownMenu.Trigger>
          <DropdownMenu.Content class="w-56" align="start" portalProps={{ to }} {...FRAMED}>
            {#if destructiveLast}
              <DropdownMenu.Item>Edit</DropdownMenu.Item>
              <DropdownMenu.Item>View receipt</DropdownMenu.Item>
              <DropdownMenu.Separator />
              <DropdownMenu.Item tone="critical">Void…</DropdownMenu.Item>
            {:else}
              <DropdownMenu.Item>Void…</DropdownMenu.Item>
              <DropdownMenu.Item>Edit</DropdownMenu.Item>
              <DropdownMenu.Item>View receipt</DropdownMenu.Item>
            {/if}
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>
    {/snippet}
  </OverlayFrame>
{/snippet}
{#snippet ruleDo()}{@render ruleMenu(true)}{/snippet}
{#snippet ruleDont()}{@render ruleMenu(false)}{/snippet}
