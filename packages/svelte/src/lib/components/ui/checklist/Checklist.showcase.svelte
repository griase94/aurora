<script module lang="ts">
  import { Checklist } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const LUECKENHAFT = [
    { ok: true, label: "Zuwendungsbetrag", sub: "250,00 €" },
    { ok: false, label: "Keine Anschrift hinterlegt", sub: "Für die Zuwendungsbestätigung nötig.", fixHref: "#/c/checklist", fixLabel: "Anschrift ergänzen" },
    { ok: true, label: "Datum der Zuwendung", sub: "14.03.2026" },
    { ok: false, label: "Kein gültiger Freistellungsbescheid", sub: "Der letzte ist vom 09.11.2019.", fixHref: "#/c/checklist", fixLabel: "Bescheid hochladen" },
  ];
  const VOLLSTAENDIG = [
    { ok: true, label: "Spender:in mit Anschrift", sub: "Leyla Özdemir, Wolkensteiner Str. 4" },
    { ok: true, label: "Zuwendungsbetrag", sub: "250,00 €" },
    { ok: true, label: "Datum der Zuwendung", sub: "14.03.2026" },
    { ok: true, label: "Freistellungsbescheid", sub: "vom 09.11.2024, gültig" },
  ];

  export const entry: ShowcaseEntry = {
    id: "checklist",
    title: "Checklist",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/checklist/Checklist.svelte",
    importFrom: "@aurora/svelte/checklist",
    importName: "Checklist",
    tileShape: "tall",
    tileWidth: 380,
    line: { en: "What a document still lacks, and where to fix it", de: "Was noch fehlt, und wo man es behebt" },
    keywords: ["checklist", "requirements", "missing", "zuwendungsbestätigung", "prüfliste"],
    stage: { mode: "inline", width: "wide", maxZoom: 1 },
    controls: { complete: { type: "boolean", default: false, label: { en: "all met", de: "alles erfüllt" } } },
    playground,
    code: (a) => `<Checklist items={${a["complete"] ? "vollstaendig" : "lueckenhaft"}} />`,
    codeScript: () =>
      `const lueckenhaft = [\n  { ok: true, label: "Zuwendungsbetrag", sub: "250,00 €" },\n  { ok: false, label: "Keine Anschrift hinterlegt", sub: "Für die Bestätigung nötig.", fixHref: "/app/spenden/s-04", fixLabel: "Anschrift ergänzen" },\n];\nconst vollstaendig = [{ ok: true, label: "Zuwendungsbetrag", sub: "250,00 €" }];`,
    a11y: {
      role: "list; each row says met or missing in words, the mark is decoration",
      focus: { en: "Only the fix links are focusable, each with a 44 px target under a finger.", de: "Nur die Lösungs-Links sind fokussierbar, jeder mit 44-px-Ziel unter dem Finger." },
    },
  };
</script>

{#snippet playground(a: Args)}<div class="w-full max-w-lg {CARD_SURFACE} p-4"><Checklist items={a.complete ? VOLLSTAENDIG : LUECKENHAFT} /></div>{/snippet}
