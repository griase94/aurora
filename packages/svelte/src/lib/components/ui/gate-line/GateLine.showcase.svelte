<script module lang="ts">
  import { GateLine } from "./index.js";
  import { Textarea } from "../textarea/index.js";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import Upload from "@lucide/svelte/icons/upload";
  import FileText from "@lucide/svelte/icons/file-text";
  import { Input } from "../input/index.js";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const OPTIONS = [
    { value: "beleg", label: "Beleg hochladen" },
    { value: "verzicht", label: "Verzicht begründen" },
  ];
  const REASON = "Barkauf am Pflanzenmarkt, der Stand hatte keinen Block dabei.";

  export const entry: ShowcaseEntry = {
    id: "gate-line",
    title: "GateLine",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/gate-line/GateLine.svelte",
    importFrom: "@aurora/svelte/gate-line",
    importName: "GateLine",
    tileShape: "tall",
    tileWidth: 380,
    line: { en: "Two ways to satisfy a rule, and what is missing", de: "Zwei Wege, eine Regel zu erfüllen" },
    keywords: ["gate", "required", "choice", "beleg", "nachweis", "verzicht"],
    stage: { mode: "inline", width: "narrow", maxZoom: 1.1 },
    controls: {
      value: { type: "select", options: ["beleg", "verzicht"], default: "beleg", label: { en: "way", de: "Weg" } },
      filled: { type: "boolean", default: false, label: { en: "proof given", de: "Nachweis da" } },
    },
    strip: false,
    playground,
    code: (a) =>
      `<GateLine\n  label="Nachweis"\n  pending="Pflicht"\n  bind:value={nachweis}\n  options={[{ value: "beleg", label: "Beleg hochladen" }, { value: "verzicht", label: "Verzicht begründen" }]}\n  {body}\n  status={{ ok: ${a["filled"] ? "true" : "false"}, text: "${a["filled"] ? "Nachweis liegt vor." : "Fehlt noch: Beleg oder Begründung."}" }}\n/>\n\n{#snippet body(v: string)}\n  <p>{v === "beleg" ? "Beleg ablegen oder auswählen" : "Warum es keinen Beleg gibt"}</p>\n{/snippet}`,
    codeScript: (a) => `let nachweis = $state("${a["value"] ?? "beleg"}");`,
    demos: [
      {
        id: "both",
        title: { en: "Missing, then given", de: "Fehlt, dann da" },
        note: {
          en: "The status line follows the body: an empty drop zone says what is missing; the attached file turns it green.",
          de: "Die Statuszeile folgt dem Inhalt: eine leere Ablage sagt, was fehlt; die angehängte Datei macht sie grün.",
        },
        render: both,
      },
    ],
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "One obligation, two ways through it: a Beleg or a written reason, and a readout that names what is missing.", de: "Eine Pflicht, zwei Wege hindurch: ein Beleg oder eine Begründung, und eine Anzeige, die nennt, was fehlt." },
        badWhy: { en: "A lone required field dressed as a gate: one way is no choice. That is a FieldGroup, and the footer says what is missing.", de: "Ein einzelnes Pflichtfeld als Schranke verkleidet: ein Weg ist keine Wahl. Das ist eine FieldGroup, und die Fußzeile sagt, was fehlt." },
      },
    ],
    a11y: {
      role: "radiogroup (the segment track) + a polite status line",
      focus: { en: "The ring on the checked option; the body follows below it.", de: "Der Ring an der gewählten Option; der Inhalt folgt darunter." },
    },
  };
</script>

{#snippet empty(v: string)}
  {#if v === "beleg"}
    <label
      class="flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-dashed border-field-edge bg-card px-3 py-2.5 text-body font-medium text-ink-700 has-focus-visible:focus-ring"
    >
      <Upload class="icon-md shrink-0 text-ink-500" aria-hidden="true" />
      <span>Beleg auswählen <span class="text-meta font-normal text-ink-500">· PDF, JPG oder PNG</span></span>
      <input type="file" class="sr-only" accept=".pdf,.jpg,.jpeg,.png" />
    </label>
  {:else}
    <Textarea rows={3} placeholder={REASON} aria-label="Warum gibt es keinen Beleg?" />
  {/if}
{/snippet}
{#snippet given(v: string)}
  {#if v === "beleg"}
    <div class="flex min-h-11 items-center gap-2 rounded-control border border-field-edge bg-card px-3 py-2.5 text-body text-ink-900">
      <FileText class="icon-md shrink-0 text-ink-500" aria-hidden="true" />
      <span class="min-w-0 truncate font-medium">quittung-baumarkt.jpg</span>
      <span class="shrink-0 text-meta text-ink-500 tabular-nums">1,2 MB</span>
    </div>
  {:else}
    <Textarea rows={3} value={REASON} aria-label="Warum gibt es keinen Beleg?" />
  {/if}
{/snippet}
{#snippet gate(v: string, set: (v: string) => void, filled: boolean)}
  <GateLine
    label="Nachweis"
    pending="Pflicht"
    value={v}
    onChange={(nv) => set(nv)}
    options={OPTIONS}
    body={filled ? given : empty}
    status={filled ? { ok: true, text: "Nachweis liegt vor." } : { ok: false, text: "Fehlt noch: Beleg oder Begründung." }}
  />
{/snippet}
{#snippet playground(a: Args)}
  <div class="w-full">
    <Stateful initial={String(a.value ?? "beleg")}>
      {#snippet children(v, set)}{@render gate(v, set, Boolean(a.filled))}{/snippet}
    </Stateful>
  </div>
{/snippet}
{#snippet both()}
  <div class="mx-auto grid w-full max-w-3xl grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4">
    {@render gate("beleg", () => {}, false)}
    {@render gate("beleg", () => {}, true)}
  </div>
{/snippet}
{#snippet ruleDo()}<div class="w-full max-w-sm">{@render gate("beleg", () => {}, false)}</div>{/snippet}
{#snippet ruleField()}<Input aria-label="Kategorie" placeholder="z. B. Saatgut" />{/snippet}
{#snippet ruleDont()}
  <div class="w-full max-w-sm">
    <GateLine
      label="Kategorie"
      pending="Pflicht"
      value="kategorie"
      onChange={() => {}}
      options={[{ value: "kategorie", label: "Kategorie wählen" }]}
      body={ruleField}
      status={{ ok: false, text: "Fehlt noch: Kategorie." }}
    />
  </div>
{/snippet}
