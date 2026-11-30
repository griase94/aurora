<script module lang="ts">
  import { RECHNUNG } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import { formatMoney } from "../money/money.svelte";
  import InlineConfirm from "./InlineConfirm.svelte";
  import { CARD_SURFACE } from "../card-class";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "inline-confirm",
    title: "InlineConfirm",
    group: "actions",
    source: "packages/svelte/src/lib/components/ui/inline-confirm/InlineConfirm.svelte",
    importFrom: "@aurora/svelte/inline-confirm",
    importName: "InlineConfirm",
    tileShape: "wide",
    tileWidth: 460,
    line: { en: "Arm, then confirm: a reversible step in one row", de: "Schärfen, dann bestätigen: in einer Zeile" },
    keywords: ["confirm", "delete", "storno", "undo", "armed", "bestätigen", "löschen"],
    stage: { mode: "inline", width: "wide", maxZoom: 1.1 },
    controls: {
      armed: { type: "boolean", default: false },
      label: { type: "text", default: "Stornieren" },
      confirmLabel: { type: "text", default: "", label: { en: "armed label", de: "geschärftes Label" } },
      consequence: { type: "text", default: "Die Rechnung bleibt als storniert in der Liste." },
      disabled: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<InlineConfirm label="${a["label"] ?? "Stornieren"}"${a["confirmLabel"] ? ` confirmLabel="${a["confirmLabel"]}"` : ""}${a["consequence"] ? ` consequence="${a["consequence"]}"` : ""}${a["disabled"] ? " disabled" : ""} onConfirm={storno} />`,
    codeScript: () => "function storno() {}",
    demos: [
      {
        id: "rest-armed",
        title: { en: "At rest, then armed", de: "In Ruhe, dann geschärft" },
        note: { en: "The first press arms it and says what will happen; the second confirms. Esc or a click elsewhere disarms.", de: "Der erste Druck schärft und sagt, was passiert; der zweite bestätigt. Esc oder ein Klick daneben entschärft." },
        render: restArmed,
      },
    ],
    rules: [
      {
        good: goodRow,
        bad: badRow,
        goodWhy: { en: "In a row, where the step can be seen and undone: two gestures, no layer.", de: "In einer Zeile, wo der Schritt sichtbar und umkehrbar ist: zwei Gesten, keine Ebene." },
        badWhy: { en: "For something that cannot be undone (pseudonymise a member), a row button is too quiet: that is ConfirmDialog's job.", de: "Für Unumkehrbares (ein Mitglied pseudonymisieren) ist ein Zeilenknopf zu leise: das ist Sache des ConfirmDialog." },
      },
    ],
    a11y: {
      role: "button; arming is announced through a polite live region",
      focus: { en: "Focus stays on the one button through both steps.", de: "Der Fokus bleibt über beide Schritte auf dem einen Knopf." },
      provedBy: ["packages/svelte/src/lib/components/ui/inline-confirm/InlineConfirm.test.ts"],
    },
  };
</script>

{#snippet row(armed: boolean, set: (v: boolean) => void, a: Args)}
  <div class="flex w-full flex-wrap items-start justify-between gap-x-4 gap-y-2 {CARD_SURFACE} px-4 py-3">
    <div class="min-w-0">
      <p class="text-body font-semibold text-ink-900">{RECHNUNG.nummer} · {RECHNUNG.titel}</p>
      <p class="text-meta text-ink-500 tabular-nums">{formatMoney(RECHNUNG.cents)} · fällig {RECHNUNG.faellig}</p>
    </div>
    <InlineConfirm
      {armed}
      label={String(a.label || "Stornieren")}
      confirmLabel={a.confirmLabel ? String(a.confirmLabel) : undefined}
      consequence={a.consequence ? String(a.consequence) : undefined}
      disabled={Boolean(a.disabled)}
      onConfirm={() => set(false)}
    />
  </div>
{/snippet}
{#snippet playground(a: Args)}
  <Stateful initial={Boolean(a.armed)}>
    {#snippet children(armed, set)}{@render row(armed, set, a)}{/snippet}
  </Stateful>
{/snippet}
{#snippet tile()}{@render row(true, () => {}, { label: "Stornieren", consequence: "Die Rechnung bleibt als storniert in der Liste." })}{/snippet}
{#snippet restArmed()}
  <div class="mx-auto flex w-full max-w-lg flex-col gap-3">
    {@render row(false, () => {}, { label: "Stornieren", consequence: "Die Rechnung bleibt als storniert in der Liste." })}
    {@render row(true, () => {}, { label: "Stornieren", consequence: "Die Rechnung bleibt als storniert in der Liste." })}
  </div>
{/snippet}
{#snippet goodRow()}
  <div class="flex w-full max-w-sm items-center justify-between gap-3 {CARD_SURFACE} px-4 py-3">
    <span class="text-body text-ink-900 tabular-nums">{RECHNUNG.nummer} · {formatMoney(RECHNUNG.cents)}</span><InlineConfirm label="Stornieren" onConfirm={() => {}} />
  </div>
{/snippet}
{#snippet badRow()}
  <div class="flex w-full max-w-sm items-center justify-between gap-3 {CARD_SURFACE} px-4 py-3">
    <span class="text-body text-ink-900">Anna Huber</span><InlineConfirm label="Pseudonymisieren" onConfirm={() => {}} />
  </div>
{/snippet}
