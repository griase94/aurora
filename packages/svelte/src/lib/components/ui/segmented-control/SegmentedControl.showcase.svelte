<script module lang="ts">
  import { SegmentedControl } from "./index.js";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const OPTS = [
    { value: "mitglied", label: "Mitglied" },
    { value: "verein", label: "Verein" },
    { value: "extern", label: "Externe Person" },
  ];
  export const entry: ShowcaseEntry = {
    id: "segmented-control",
    title: "SegmentedControl",
    group: "choice",
    source: "packages/svelte/src/lib/components/ui/segmented-control/segmented-control.svelte",
    importFrom: "@aurora/svelte/segmented-control",
    importName: "SegmentedControl",
    line: { en: "One of a few values, always visible", de: "Einer von wenigen Werten, immer sichtbar" },
    keywords: ["segmented", "switch", "radio", "toggle group", "umschalter", "bezahlt von"],
    stage: { mode: "inline", width: "wide" },
    controls: {
      size: { type: "select", options: ["md", "row", "sm", "field"], default: "md" },
      value: { type: "select", options: OPTS.map((o) => o.value), default: "mitglied" },
      stretch: { type: "boolean", default: false },
      disabledThird: { type: "boolean", default: false, label: { en: "third option disabled", de: "dritte Option gesperrt" } },
    },
    playground,
    code: (a) =>
      `<SegmentedControl\n  aria-label="Bezahlt von"\n  bind:value={bezahltVon}${a["size"] && a["size"] !== "md" ? `\n  size="${a["size"]}"` : ""}${a["stretch"] ? "\n  stretch" : ""}\n  options={[\n    { value: "mitglied", label: "Mitglied" },\n    { value: "verein", label: "Verein" },\n    { value: "extern", label: "Externe Person"${a["disabledThird"] ? ", disabled: true" : ""} },\n  ]}\n/>`,
    codeScript: (a) => `let bezahltVon = $state("${a["value"] ?? "mitglied"}");`,
    demos: [
      {
        id: "field",
        title: { en: "In a form row: size field, stretched", de: "In einer Formularzeile: size field, gestreckt" },
        note: { en: "A flat 44 px at every width, like the inputs beside it; the segments share the row.", de: "Flache 44 px bei jeder Breite, wie die Felder daneben; die Segmente teilen die Zeile." },
        render: field,
      },
    ],
    matrix: { prop: "size", rows: ["sm", "md", "row", "field"], states: ["rest", "hover", "focus", "disabled"], cell },
    rules: [
      {
        good: goodFew,
        bad: badMany,
        goodWhy: { en: "Two to four short options that all fit; each is visible without opening anything.", de: "Zwei bis vier kurze Optionen, die alle passen; jede ist sichtbar, ohne etwas zu öffnen." },
        badWhy: { en: "Seven options squeeze into a strip that runs out of the card; that is a Select's job.", de: "Sieben Optionen quetschen sich in eine Leiste, die aus der Karte läuft; das ist die Aufgabe eines Selects." },
      },
    ],
    a11y: {
      role: "radiogroup > radio",
      focus: { en: "An inset 2 px ring on the segment itself, so focus never floats outside the track.", de: "Ein innerer 2-px-Ring am Segment selbst, damit der Fokus nie außerhalb der Spur schwebt." },
      hit: { en: "md: segments 40 px with a mouse, 44 px under a finger, in a track of 50 or 54 px; row: the track 40 or 44 px; sm 36 px; field a flat 44 px. Every size answers a 44 px touch.", de: "md: Segmente 40 px mit der Maus, 44 px mit dem Finger, in einer Spur von 50 oder 54 px; row: die Spur 40 oder 44 px; sm 36 px; field flache 44 px. Jede Größe antwortet einer 44-px-Berührung." },
      provedBy: ["packages/svelte/src/lib/components/ui/segmented-control/segmented-control.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <Stateful initial={String(a.value)}>
    {#snippet children(v, set)}
      <div class={a.stretch ? "w-full max-w-md" : ""}>
        <SegmentedControl
          aria-label="Bezahlt von"
          value={v}
          onValueChange={set}
          size={a.size as never}
          stretch={Boolean(a.stretch)}
          options={OPTS.map((o, i) => ({ ...o, disabled: i === 2 && Boolean(a.disabledThird) }))}
        />
      </div>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet cell(v: string, s: string)}
  <SegmentedControl aria-label="Bezahlt von" value="verein" size={v as never} options={OPTS.slice(0, 2).map((o) => ({ ...o, disabled: s === "disabled" }))} />
{/snippet}
{#snippet field()}
  <Stateful initial="mitglied">
    {#snippet children(v, set)}
      <div class="w-full max-w-md">
        <SegmentedControl size="field" stretch aria-label="Bezahlt von" value={v} onValueChange={set} options={OPTS} />
      </div>
    {/snippet}
  </Stateful>
{/snippet}
{#snippet goodFew()}<SegmentedControl aria-label="Bezahlt von" value="verein" options={OPTS} />{/snippet}
{#snippet badMany()}
  <div class="max-w-[16rem] overflow-hidden">
    <SegmentedControl aria-label="Monat" value="mär" options={["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul"].map((m) => ({ value: m.toLowerCase(), label: m }))} />
  </div>
{/snippet}
