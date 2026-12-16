<script module lang="ts">
  import { Switch } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import { CONTROL_SIZES } from "../density/index.js";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "switch",
    title: "Switch",
    group: "choice",
    source: "packages/svelte/src/lib/components/ui/switch/Switch.svelte",
    importFrom: "@aurora/svelte/switch",
    importName: "Switch",
    line: { en: "An on/off setting that applies at once, and holds still while it saves" },
    keywords: ["switch", "toggle", "on", "off", "setting", "pending"],
    stage: { mode: "inline", width: "narrow" },
    controls: {
      layout: { type: "select", options: ["inline", "row"], default: "row" },
      size: { type: "select", options: [...CONTROL_SIZES], default: "md" },
      checked: { type: "boolean", default: true },
      stateLabel: { type: "boolean", default: false, label: { en: "state words" } },
      pending: { type: "boolean", default: false },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<Switch bind:checked${a["layout"] && a["layout"] !== "inline" ? ` layout="${a["layout"]}"` : ""}${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["stateLabel"] ? " stateLabel" : ""}${a["pending"] ? " pending" : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} description="Sent every Monday morning.">\n  Weekly digest\n</Switch>`,
    codeScript: (a) => `let checked = $state(${a["checked"] === false ? "false" : "true"});`,
    a11y: {
      role: "switch (native checkbox)",
      focus: { en: "The ring draws round the track; pending and read-only switches stay focusable." },
      hit: { en: "The whole label is the target; a row is at least 44 px tall." },
      provedBy: ["packages/svelte/src/lib/components/ui/switch/switch.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <Stateful initial={a.checked !== false}>
      {#snippet children(v, set)}
        <Switch
          checked={v}
          onCheckedChange={set}
          layout={(a.layout as never) ?? "row"}
          size={(a.size as never) ?? "md"}
          stateLabel={Boolean(a.stateLabel)}
          pending={Boolean(a.pending)}
          readonly={Boolean(a.readonly)}
          disabled={Boolean(a.disabled)}
          description="Sent every Monday morning."
        >
          Weekly digest
        </Switch>
      {/snippet}
    </Stateful>
  </div>
{/snippet}
{#snippet tile()}{@render playground({ checked: true })}{/snippet}
