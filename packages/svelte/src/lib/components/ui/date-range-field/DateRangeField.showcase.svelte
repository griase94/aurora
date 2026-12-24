<script module lang="ts">
  import { CARD_SURFACE } from "../card-class";
  import DateRangeCalendar from "./DateRangeCalendar.demo.svelte";
  import { DateRangeField } from "./index.js";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "date-range-field",
    title: "DateRangeField",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/date-range-field/DateRangeField.svelte",
    importFrom: "@aurora/svelte/date-range-field",
    importName: "DateRangeField",
    line: { en: "A period of days: two date fields that know each other, and the calendar shows the span" },
    keywords: ["date range", "period", "from", "to", "stay", "absence", "calendar", "zeitraum", "von", "bis"],
    parts: ["date-range-half"],
    partSelectors: { "date-range-half": ".date-range-half" },
    partNotes: {
      "date-range-half": { en: "DateRangeHalf is one end of the period: a FieldGroup with a DateField, whose calendar knows the other end." },
    },
    stage: { mode: "inline", width: "wide" },
    controls: {
      presets: { type: "boolean", default: true },
      required: { type: "boolean", default: false },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<DateRangeField bind:value={period} fromName="from" toName="to"${a["presets"] === false ? "" : ` presets={["this-month", "last-month"]}`}${a["required"] ? " required" : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} />`,
    codeScript: () => `let period = $state({ from: "2026-10-05", to: "2026-10-09" });`,
    demos: [
      {
        id: "calendar",
        title: { en: "The period in the calendar" },
        note: { en: "Start and end are filled, the days between lie on a tint. With a mouse the tint runs up to the day under the pointer." },
        render: calendar,
      },
    ],
    a11y: {
      role: "group with two textboxes; a day of the period says so after its date",
      focus: { en: "Each field has its own ring. A ready period fills both and keeps the focus." },
      hit: { en: "Fields 44 px high; a ready period is a 44 px target under a finger." },
      provedBy: ["packages/svelte/src/lib/components/ui/date-range-field/date-range-field.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <DateRangeField
      value={{ from: "2026-10-05", to: "2026-10-09" }}
      today="2026-10-15"
      presets={a["presets"] === false ? undefined : ["this-month", "last-month"]}
      required={Boolean(a["required"])}
      readonly={Boolean(a["readonly"])}
      disabled={Boolean(a["disabled"])}
    />
  </div>
{/snippet}
{#snippet tile()}{@render playground({})}{/snippet}
{#snippet calendar()}<DateRangeCalendar from="2026-10-07" to="2026-10-20" />{/snippet}
