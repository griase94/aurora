<script module lang="ts">
  import { ConnectionStatus, connectionPill, RECONNECT_MS } from "./index.js";
  import Wifi from "@lucide/svelte/icons/wifi";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "connection-status",
    title: "ConnectionStatus",
    group: "status",
    source: "packages/svelte/src/lib/components/ui/connection-status/ConnectionStatus.svelte",
    importFrom: "@aurora/svelte/connection-status",
    importName: "ConnectionStatus",
    line: { en: "Offline, said quietly, and back online", de: "Offline, leise gesagt, und wieder online" },
    keywords: ["offline", "online", "connection", "network", "pwa", "status"],
    controls: { offline: { type: "boolean", default: true, label: { en: "the device has no connection", de: "das Gerät hat keine Verbindung" } } },
    strip: false,
    playground,
    tile,
    code: (a) => (a["offline"] === false ? `<ConnectionStatus />` : `<ConnectionStatus online={false} />`),
    a11y: {
      role: "status (polite); while offline the pill is a button that opens a popover",
      focus: { en: "The pill is a button while offline; nothing to focus while online.", de: "Die Pille ist offline ein Knopf; online gibt es nichts zu fokussieren." },
      provedBy: ["packages/svelte/src/lib/components/ui/connection-status/ConnectionStatus.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}<ConnectionStatus online={a.offline === false} />{/snippet}
<!-- The wall shows both states its line names. "Wieder online" lives for
     RECONNECT_MS after a reconnect, so it is drawn with the component's own
     pill recipe (state "back"), the markup the component renders then. -->
{#snippet tile()}
  <div class="flex flex-wrap items-start justify-center gap-x-8 gap-y-4">
    <div class="flex flex-col items-center gap-2">
      <ConnectionStatus online={false} />
      <span class="text-meta text-ink-500">Kein Empfang</span>
    </div>
    <div class="flex flex-col items-center gap-2">
      <span class="inline-flex items-center"><span class={connectionPill({ state: "back" })}><Wifi aria-hidden="true" />Wieder online</span></span>
      <span class="text-meta text-ink-500">{RECONNECT_MS / 1000}&nbsp;s nach dem Empfang</span>
    </div>
  </div>
{/snippet}
