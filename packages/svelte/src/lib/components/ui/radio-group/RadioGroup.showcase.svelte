<script module lang="ts">
  import { RadioGroup } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import { CONTROL_SIZES } from "../density/index.js";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const plans = [
    { value: "monthly", label: "Monthly", description: "Billed on the first of each month." },
    { value: "yearly", label: "Yearly", description: "One payment, two months free." },
    { value: "lifetime", label: "Lifetime", disabled: "Not offered this year" },
  ];

  export const entry: ShowcaseEntry = {
    id: "radio-group",
    title: "RadioGroup",
    group: "choice",
    source: "packages/svelte/src/lib/components/ui/radio-group/RadioGroup.svelte",
    importFrom: "@aurora/svelte/radio-group",
    importName: "RadioGroup",
    line: { en: "One answer from a short list, as a list or as cards" },
    keywords: ["radio", "choice", "option", "single", "cards", "plan"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      layout: { type: "select", options: ["list", "cards"], default: "cards" },
      variant: { type: "select", options: ["dot", "ring"], default: "dot" },
      size: { type: "select", options: [...CONTROL_SIZES], default: "md" },
      required: { type: "boolean", default: false },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
      error: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<RadioGroup label="Membership plan" items={plans} bind:value${a["layout"] && a["layout"] !== "list" ? ` layout="${a["layout"]}"` : ""}${a["layout"] === "cards" && a["variant"] === "ring" ? ' variant="ring"' : ""}${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["required"] ? " required" : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""}${a["error"] ? ' error="Choose a plan to continue."' : ""} />`,
    codeScript: () =>
      `const plans = [\n  { value: "monthly", label: "Monthly", description: "Billed on the first of each month." },\n  { value: "yearly", label: "Yearly", description: "One payment, two months free." },\n];\nlet value = $state<string | null>("yearly");`,
    a11y: {
      role: "radiogroup (fieldset) of native radios",
      focus: { en: "One tab stop at the answer; arrow keys move and choose." },
      hit: { en: "The whole row or card is the target." },
      provedBy: ["packages/svelte/src/lib/components/ui/radio-group/radio-group.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <Stateful initial={"yearly" as string | null}>
      {#snippet children(v, set)}
        <RadioGroup
          label="Membership plan"
          items={plans}
          value={v}
          onValueChange={set}
          layout={(a.layout as never) ?? "cards"}
          variant={(a.variant as never) ?? "dot"}
          size={(a.size as never) ?? "md"}
          required={Boolean(a.required)}
          readonly={Boolean(a.readonly)}
          disabled={Boolean(a.disabled)}
          error={a.error ? "Choose a plan to continue." : undefined}
        />
      {/snippet}
    </Stateful>
  </div>
{/snippet}
{#snippet tile()}
  <RadioGroup label="Plan" items={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }]} value="yearly" />
{/snippet}
