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

  const YEARS = [
    { value: "2026", label: "2026" },
    { value: "2025", label: "2025 · festgeschrieben" },
    { value: "2024", label: "2024 · festgeschrieben" },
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
    controls: { open: { type: "boolean", default: true, label: { en: "the menu is open", de: "das Menü ist offen" } } },
    playground,
    tile,
    code: () =>
      `<DropdownMenu.Root>\n  <DropdownMenu.Trigger>\n    {#snippet child({ props })}<Button variant="secondary" {...props}>Buchungsjahr {jahr}</Button>{/snippet}\n  </DropdownMenu.Trigger>\n  <DropdownMenu.Content>\n    <DropdownMenu.Label>Buchungsjahr</DropdownMenu.Label>\n    <DropdownMenu.RadioGroup bind:value={jahr}>\n      <DropdownMenu.RadioItem value="2026">2026</DropdownMenu.RadioItem>\n      <DropdownMenu.RadioItem value="2025">2025 · festgeschrieben</DropdownMenu.RadioItem>\n    </DropdownMenu.RadioGroup>\n  </DropdownMenu.Content>\n</DropdownMenu.Root>`,
    codeScript: () => `import { Button } from "@aurora/svelte/button";\nlet jahr = $state("2026");`,
    demos: [
      {
        id: "actions",
        title: { en: "Row actions, the destructive one last", de: "Zeilenaktionen, die zerstörerische zuletzt" },
        note: { en: "A separator keeps 'Stornieren' away from the everyday verbs.", de: "Ein Trenner hält „Stornieren“ von den Alltagsverben fern." },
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
        badWhy: { en: "„Stornieren“ first and in plain ink: the most dangerous verb is where the pointer lands first.", de: "„Stornieren“ zuerst und in normaler Farbe: Das gefährlichste Verb steht, wo der Zeiger zuerst landet." },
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
  <Button variant="secondary" {...props}>Buchungsjahr {jahr}<ChevronDown /></Button>
{/snippet}
{#snippet items(jahr: string, setJahr: (v: string) => void)}
  <DropdownMenu.Label>Buchungsjahr</DropdownMenu.Label>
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
            <DropdownMenu.Root {open} onOpenChange={set}>
              <DropdownMenu.Trigger>{#snippet child({ props })}{@render trigger(props, jahr)}{/snippet}</DropdownMenu.Trigger>
              <DropdownMenu.Content class="w-60">{@render items(jahr, setJahr)}</DropdownMenu.Content>
            </DropdownMenu.Root>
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
      <DropdownMenu.Trigger>{#snippet child({ props })}<Button variant="secondary" {...props}>Aktionen<ChevronDown /></Button>{/snippet}</DropdownMenu.Trigger>
      <DropdownMenu.Content class="w-56">
        <DropdownMenu.Item icon={Pencil} shortcut={["mod", "E"]}>Bearbeiten</DropdownMenu.Item>
        <DropdownMenu.Item icon={FileText}>Beleg ansehen</DropdownMenu.Item>
        <DropdownMenu.Separator />
        <DropdownMenu.Item icon={Undo2} tone="critical">Stornieren…</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  </div>
{/snippet}
{#snippet switches()}
  <div class="min-h-[13rem]">
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>{#snippet child({ props })}<Button variant="secondary" {...props}>Spalten<ChevronDown /></Button>{/snippet}</DropdownMenu.Trigger>
      <DropdownMenu.Content class="w-56">
        <DropdownMenu.Group>
          <DropdownMenu.Label>Spalten</DropdownMenu.Label>
          <DropdownMenu.CheckboxItem checked>Betrag</DropdownMenu.CheckboxItem>
          <DropdownMenu.CheckboxItem checked>Datum</DropdownMenu.CheckboxItem>
          <DropdownMenu.CheckboxItem>Projekt</DropdownMenu.CheckboxItem>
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
          <DropdownMenu.Trigger>{#snippet child({ props })}<Button variant="secondary" {...props}>Aktionen<ChevronDown /></Button>{/snippet}</DropdownMenu.Trigger>
          <DropdownMenu.Content class="w-56" align="start" portalProps={{ to }} {...FRAMED}>
            {#if destructiveLast}
              <DropdownMenu.Item>Bearbeiten</DropdownMenu.Item>
              <DropdownMenu.Item>Beleg ansehen</DropdownMenu.Item>
              <DropdownMenu.Separator />
              <DropdownMenu.Item tone="critical">Stornieren…</DropdownMenu.Item>
            {:else}
              <DropdownMenu.Item>Stornieren…</DropdownMenu.Item>
              <DropdownMenu.Item>Bearbeiten</DropdownMenu.Item>
              <DropdownMenu.Item>Beleg ansehen</DropdownMenu.Item>
            {/if}
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>
    {/snippet}
  </OverlayFrame>
{/snippet}
{#snippet ruleDo()}{@render ruleMenu(true)}{/snippet}
{#snippet ruleDont()}{@render ruleMenu(false)}{/snippet}
