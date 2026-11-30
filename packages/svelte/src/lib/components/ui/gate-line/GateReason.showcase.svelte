<script module lang="ts">
  import { GateReason, GATED_ACTION_ROW } from "./index.js";
  import { Button } from "../button/index.js";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "gate-reason",
    title: "GateReason",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/gate-line/GateReason.svelte",
    importFrom: "@aurora/svelte/gate-line",
    importName: "GateReason",
    summary: {
      en: "The sentence beside a gated Button that says why it cannot act yet. The button stays focusable and points at it with aria-describedby; GATED_ACTION_ROW sets the pair beside each other from sm and stacked on a phone.",
      de: "Der Satz neben einem gesperrten Button, der sagt, warum er noch nicht handeln kann. Der Button bleibt fokussierbar und verweist per aria-describedby darauf; GATED_ACTION_ROW stellt beide ab sm nebeneinander, am Handy untereinander.",
    },
    line: { en: "Why a gated button cannot act yet, in words", de: "Warum ein Knopf noch nicht kann, in Worten" },
    keywords: ["gated", "reason", "why", "disabled", "fehlt", "describedby"],
    stage: { mode: "inline", width: "wide", maxZoom: 1.2 },
    // GateReason has no page of its own: GateLine's page documents the pair.
    handbook: "components-fields-gateline--docs",
    controls: {
      reason: { type: "text", default: "Wähl erst ein Mitglied aus.", label: { en: "the sentence that says why", de: "der Satz, der sagt, warum" } },
    },
    playground,
    code: (a) =>
      `<div class={GATED_ACTION_ROW}>\n  <Button gated aria-describedby="beitrag-gate">Beitrag buchen</Button>\n  <GateReason id="beitrag-gate">${a["reason"] ?? "Wähl erst ein Mitglied aus."}</GateReason>\n</div>`,
    codeScript: () => `import { GATED_ACTION_ROW } from "@aurora/svelte/gate-line";\nimport { Button } from "@aurora/svelte/button";`,
    rules: [
      {
        good: goodSays,
        bad: badMute,
        goodWhy: { en: "Gated, focusable, and the reason says what to do next.", de: "Gesperrt, fokussierbar, und der Grund sagt, was als Nächstes zu tun ist." },
        badWhy: { en: "A disabled button with no reason: the reader has to guess, and a keyboard never reaches it.", de: "Ein deaktivierter Knopf ohne Grund: man muss raten, und die Tastatur erreicht ihn nie." },
      },
    ],
    a11y: {
      role: "status (polite) by default; the gated Button names it in aria-describedby",
      focus: { en: "Not focusable; the gated Button is, and announces the reason.", de: "Nicht fokussierbar; der gesperrte Button ist es und liest den Grund vor." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class={GATED_ACTION_ROW}>
    <Button gated aria-describedby="sc-gate-reason">Beitrag buchen</Button>
    <GateReason id="sc-gate-reason">{a.reason || "Wähl erst ein Mitglied aus."}</GateReason>
  </div>
{/snippet}
{#snippet goodSays()}
  <div class={GATED_ACTION_ROW}>
    <Button gated aria-describedby="sc-gate-good">Senden</Button>
    <GateReason id="sc-gate-good" live={false}>Fehlt noch: Betrag</GateReason>
  </div>
{/snippet}
{#snippet badMute()}<Button disabled>Senden</Button>{/snippet}
