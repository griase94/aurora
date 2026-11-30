<script module lang="ts">
  import ProblemFlag from "./ProblemFlag.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "problem-flag",
    title: "ProblemFlag",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/ProblemFlag.svelte",
    importFrom: "@aurora/svelte/problem-flag",
    importName: "ProblemFlag",
    line: { en: "A gap that holds someone up, with the way out", de: "Eine Lücke, die aufhält, mit dem Ausweg" },
    keywords: ["problem", "missing", "fehlt", "flag", "warning", "iban"],
    controls: {
      label: { type: "text", default: "Keine IBAN hinterlegt" },
      tone: { type: "select", options: ["critical", "warn"], default: "critical" },
      link: { type: "boolean", default: true, label: { en: "with href", de: "mit href" } },
    },
    playground,
    tile,
    code: (a) => `<ProblemFlag${a["tone"] && a["tone"] !== "critical" ? ` tone="${a["tone"]}"` : ""}${a["link"] === false ? "" : ' href="/app/mitglieder/m-01"'}>${a["label"] ?? "Keine IBAN hinterlegt"}</ProblemFlag>`,
    a11y: {
      role: "link when it has an href, otherwise text",
      focus: { en: "As a link: the one focus ring, and an underline on hover.", de: "Als Link: der eine Fokusring, dazu Unterstreichen beim Hover." },
    },
  };
</script>

{#snippet playground(a: Args)}<ProblemFlag tone={a.tone as never} href={a.link === false ? null : "#/c/problem-flag"}>{a.label || "Keine IBAN hinterlegt"}</ProblemFlag>{/snippet}
{#snippet tile()}
  <div class="flex flex-col items-center gap-2">
    <ProblemFlag tone="critical" href="#/c/problem-flag">Keine IBAN hinterlegt</ProblemFlag>
    <ProblemFlag tone="warn" href="#/c/problem-flag">Beleg fehlt</ProblemFlag>
  </div>
{/snippet}
