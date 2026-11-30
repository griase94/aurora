<script module lang="ts">
  import { ResultBalance } from "./index.js";
  import UserXIcon from "@lucide/svelte/icons/user-x";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import LockIcon from "@lucide/svelte/icons/lock";
  import ShieldCheckIcon from "@lucide/svelte/icons/shield-check";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "result-balance",
    title: "ResultBalance",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/result-balance/ResultBalance.svelte",
    importFrom: "@aurora/svelte/result-balance",
    importName: "ResultBalance",
    tileShape: "tall",
    tileWidth: 360,
    line: { en: "Line by line, what an action really did", de: "Zeile für Zeile, was wirklich passiert ist" },
    keywords: ["result", "summary", "ledger", "done", "skipped", "pseudonymisieren", "ergebnis"],
    stage: { mode: "inline", width: "narrow", maxZoom: 1.1 },
    controls: { skipped: { type: "boolean", default: true, label: { en: "a skipped line", de: "eine übersprungene Zeile" } } },
    playground,
    code: (a) =>
      `<ResultBalance\n  title="Pseudonymisierung abgeschlossen"\n  subtitle="Sepp Obermeier"\n  rows={[\n    { label: "Mitgliedsdaten pseudonymisiert", value: 1, icon: UserXIcon },\n    { label: "Buchungen anonymisiert", value: 14, icon: FileTextIcon },${a["skipped"] === false ? "" : '\n    { label: "Übersprungen: festgeschriebene Jahre", value: 3, icon: LockIcon, tone: "skip" },'}\n  ]}\n  footnote="Audit-Hash-Kette intakt"\n  footnoteIcon={ShieldCheckIcon}\n/>`,
    codeScript: () =>
      `import UserXIcon from "@lucide/svelte/icons/user-x";\nimport FileTextIcon from "@lucide/svelte/icons/file-text";\nimport LockIcon from "@lucide/svelte/icons/lock";\nimport ShieldCheckIcon from "@lucide/svelte/icons/shield-check";`,
    a11y: {
      role: "a region with a heading; each line is a count with its words",
      focus: { en: "Not focusable.", de: "Nicht fokussierbar." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full">
    <ResultBalance
      title="Pseudonymisierung abgeschlossen"
      subtitle="Sepp Obermeier"
      rows={[
        { label: "Mitgliedsdaten pseudonymisiert", value: 1, icon: UserXIcon },
        { label: "Buchungen anonymisiert", value: 14, icon: FileTextIcon },
        ...(a.skipped === false ? [] : [{ label: "Übersprungen: festgeschriebene Jahre", value: 3, icon: LockIcon, tone: "skip" as const }]),
      ]}
      footnote="Audit-Hash-Kette intakt"
      footnoteIcon={ShieldCheckIcon}
    />
  </div>
{/snippet}
