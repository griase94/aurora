<script module lang="ts">
  import { FieldGroup } from "../field-group/index.js";
  import { CARD_SURFACE } from "../card-class";
  import { TimeField, type TimeFieldChoices } from "./index.js";
  import Meeting from "./TimeField.demo.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "time-field",
    title: "TimeField",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/time-field/TimeField.svelte",
    importFrom: "@aurora/svelte/time-field",
    importName: "TimeField",
    line: { en: "A time of day the way it is typed: 930 and Tab is all it takes" },
    keywords: ["time", "clock", "hour", "time picker", "uhrzeit"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      choices: { type: "select", options: ["half-hour", "quarter-hour", "hour", "none"], default: "half-hour" },
      hourCycle: { type: "select", options: ["locale", "12", "24"], default: "locale" },
      size: { type: "select", options: ["sm", "md", "lg", "xl"], default: "md" },
      invalid: { type: "boolean", default: false },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<FieldGroup label="Start" for="start">\n  {#snippet children({ describedBy, invalid })}\n    <TimeField id="start" name="start" bind:value={start}${a["choices"] && a["choices"] !== "half-hour" ? ` choices="${a["choices"]}"` : ""}${a["hourCycle"] && a["hourCycle"] !== "locale" ? ` hourCycle={${a["hourCycle"]}}` : ""}${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} aria-describedby={describedBy} {invalid} />\n  {/snippet}\n</FieldGroup>`,
    codeScript: () => `import { FieldGroup } from "@aurora/svelte/field-group";\n\nlet start = $state("09:30");`,
    demos: [
      {
        id: "end",
        title: { en: "The end of something" },
        note: { en: "The end knows its start: its list begins after it, and the line says how long it takes." },
        render: end,
      },
    ],
    a11y: {
      role: "textbox",
      focus: { en: "The one focus ring, on the frame. The clock is the next stop; its list is one listbox." },
      hit: { en: "44 px for the clock and for each time in the list under a finger." },
      provedBy: ["packages/svelte/src/lib/components/ui/time-field/TimeField.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <FieldGroup label="Start" for="atlas-time-field">
      {#snippet children({ describedBy, invalid })}
        <TimeField
          id="atlas-time-field"
          value="09:30"
          choices={(a["choices"] ?? "half-hour") as TimeFieldChoices}
          hourCycle={a["hourCycle"] === "12" ? 12 : a["hourCycle"] === "24" ? 24 : undefined}
          size={(a["size"] ?? "md") as "md"}
          invalid={a["invalid"] ? true : invalid}
          readonly={Boolean(a["readonly"])}
          disabled={Boolean(a["disabled"])}
          aria-describedby={describedBy}
        />
      {/snippet}
    </FieldGroup>
  </div>
{/snippet}
{#snippet tile()}<div class="w-full {CARD_SURFACE} p-4"><Meeting id="atlas-time-field-tile" /></div>{/snippet}
{#snippet end()}
  <div class="flex w-full max-w-sm flex-col gap-6 {CARD_SURFACE} p-4">
    <Meeting id="atlas-time-field-day" />
    <Meeting id="atlas-time-field-night" from="22:00" to="06:00" allowNextDay words={{ from: "Night shift from", to: "Until" }} />
  </div>
{/snippet}
