<script module lang="ts">
  import DateCalendar from "./DateCalendar.svelte";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "date-calendar",
    title: "DateCalendar",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/date-field/DateCalendar.svelte",
    importFrom: "$lib/components/ui/date-field/DateCalendar.svelte",
    importName: "DateCalendar",
    importDefault: true,
    tileShape: "tall",
    tileWidth: 340,
    summary: {
      en: "The one calendar behind every DateField: in a popover on a pointer, in a BottomSheet under a finger. Bounds explain themselves, quick picks sit in its foot, and a day outside the range stays focusable with its reason.",
      de: "Der eine Kalender hinter jedem DateField: im Popover mit Maus, im BottomSheet unter dem Finger. Grenzen erklären sich selbst, Schnellwahlen sitzen im Fuß, und ein Tag außerhalb bleibt fokussierbar, mit seinem Grund.",
    },
    line: { en: "One calendar for popover and sheet", de: "Ein Kalender für Popover und Sheet" },
    keywords: ["calendar", "kalender", "date", "month", "grid", "datum"],
    controls: {
      value: { type: "text", default: "2026-09-15" },
      cellPx: { type: "select", options: ["36", "44"], default: "36", label: { en: "cell size (px)", de: "Zellgröße (px)" } },
      bounded: { type: "boolean", default: false, label: { en: "min / max", de: "min / max" } },
    },
    strip: false,
    playground,
    code: (a) =>
      `<DateCalendar value="${a["value"] ?? "2026-09-15"}" label="Bezahlt am"${a["cellPx"] && a["cellPx"] !== "36" ? ` cellPx={${a["cellPx"]}}` : ""}${a["bounded"] ? ' min="2026-09-01" max="2026-09-20" maxError="Nach dem 20.09. liegt der Kontoauszug noch nicht vor."' : ""} quick={["heute", "gestern"]} onselect={(iso) => (datum = iso)} />`,
    codeScript: () => `let datum = $state("2026-09-15");`,
    a11y: {
      role: "grid (bits-ui Calendar); unavailable days carry aria-disabled and stay in the focus order",
      focus: { en: "A ring on the focused day; today is marked by weight, not by colour alone.", de: "Ein Ring am fokussierten Tag; heute ist durch Gewicht markiert, nicht nur durch Farbe." },
      hit: { en: "36 px cells with a mouse, 44 px under a finger.", de: "36-px-Zellen mit Maus, 44 px unter dem Finger." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="rounded-surface bg-popover p-3 text-popover-foreground shadow-elev-3">
    <Stateful initial={String(a.value ?? "2026-09-15")}>
      {#snippet children(v, set)}
        {#key `${a.cellPx}-${a.bounded}`}
          <DateCalendar
            value={v}
            label="Bezahlt am"
            cellPx={Number(a.cellPx ?? 36) as 36 | 44}
            min={a.bounded ? "2026-09-01" : undefined}
            max={a.bounded ? "2026-09-20" : undefined}
            maxError="Nach dem 20.09. liegt der Kontoauszug noch nicht vor."
            quick={["heute", "gestern"]}
            onselect={(iso) => set(iso)}
          />
        {/key}
      {/snippet}
    </Stateful>
  </div>
{/snippet}
