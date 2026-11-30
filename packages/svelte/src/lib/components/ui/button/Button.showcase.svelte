<script module lang="ts">
  import {
    Button,
    BUTTON_SIZES,
    BUTTON_VARIANTS,
    BUTTON_SIZE_ALIASES,
    BUTTON_VARIANT_ALIASES,
  } from "./index.js";
  import { GateReason, GATED_ACTION_ROW } from "../gate-line/index.js";
  import DoneDemo from "./Button.done-demo.svelte";
  import Check from "@lucide/svelte/icons/check";
  import Plus from "@lucide/svelte/icons/plus";
  import X from "@lucide/svelte/icons/x";
  import { attrs, type Args, type ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  // Enumerated from the component, never typed, and never the deprecated
  // aliases: tv() lists those beside the canonical names, so the controls read
  // BUTTON_VARIANTS / BUTTON_SIZES instead of controlsFromTv.
  // `fill` paints the caller's --button-fill (an app's BookingButton lends it
  // the booking type's fill); the specimen lends it the AA pink.
  const DEMO_FILL = "--button-fill: var(--primary-strong)";

  const ALIASES = [
    ...Object.entries(BUTTON_VARIANT_ALIASES).map(([from, to]) => `variant ${from} → ${to}`),
    ...Object.entries(BUTTON_SIZE_ALIASES).map(([from, to]) => `size ${from} → ${to}`),
  ];

  export const entry: ShowcaseEntry = {
    id: "button",
    title: "Button",
    group: "actions",
    source: "packages/svelte/src/lib/components/ui/button/button.svelte",
    importFrom: "@aurora/svelte/button",
    importName: "Button",
    line: { en: "One action; the duo CTA is the loudest thing", de: "Eine Handlung; die Duo-CTA ist das Lauteste" },
    keywords: ["cta", "submit", "action", "primary", "gated", "done", "knopf", "schaltfläche", "duo"],
    controls: {
      variant: { type: "select", options: [...BUTTON_VARIANTS], default: "primary", fromTv: true },
      size: { type: "select", options: [...BUTTON_SIZES.filter((s) => !s.startsWith("icon"))], default: "md", initial: "cta", fromTv: true },
      label: { type: "text", default: "Beitrag buchen" },
      loading: { type: "boolean", default: false },
      gated: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<Button${attrs(a, ["label"])}${a["variant"] === "fill" ? ` style="${DEMO_FILL}"` : ""}>${a["label"] ?? "Beitrag buchen"}</Button>`,
    demos: [
      {
        id: "one-duo",
        title: { en: "One duo per screen", de: "Ein Duo pro Bildschirm" },
        note: { en: "The CTA carries the gradient; everything beside it steps back to ghost or secondary.", de: "Die CTA trägt den Verlauf; alles daneben tritt zurück zu ghost oder secondary." },
        render: oneDuo,
      },
      {
        id: "not-now",
        title: { en: "Not possible, not yet, busy", de: "Nicht möglich, noch nicht, läuft" },
        note: {
          en: "disabled is the quiet slab for what cannot happen; gated stays focusable and says why; busy keeps its width and shows the spinner.",
          de: "disabled ist die stille Fläche für das, was nicht geht; gated bleibt fokussierbar und sagt warum; busy behält die Breite und zeigt den Spinner.",
        },
        render: notNow,
      },
      {
        id: "done",
        title: { en: "Press, then done in place", de: "Drücken, dann erledigt am Platz" },
        note: {
          en: "The completion moment: the label steps out, a check draws itself, the label returns after 1.6 s. The second one goes busy first.",
          de: "Der Abschluss-Moment: das Label tritt zurück, ein Haken zeichnet sich, nach 1,6 s kommt das Label wieder. Der zweite läuft erst.",
        },
        render: done,
      },
      {
        id: "critical",
        title: { en: "Destructive, honestly", de: "Zerstörerisch, ehrlich" },
        note: {
          en: "On the page the act is critical-subtle; the solid critical waits inside the confirm that really deletes.",
          de: "Auf der Seite ist die Handlung critical-subtle; das volle critical wartet in der Bestätigung, die wirklich löscht.",
        },
        render: critical,
      },
      {
        id: "money",
        title: { en: "Typed CTAs for money", de: "Typisierte CTAs für Geld" },
        note: { en: "success settles; the duo books. Both hold a white label at AA.", de: "success erledigt; das Duo bucht. Beide halten ein weißes Label auf AA." },
        render: money,
      },
      {
        id: "aliases",
        title: { en: "Deprecated aliases", de: "Veraltete Namen" },
        note: {
          en: "The old names still render their target while they are deprecated. New code uses the name on the right.",
          de: "Die alten Namen rendern ihr Ziel, solange sie veraltet sind. Neuer Code nimmt den Namen rechts.",
        },
        render: aliases,
      },
    ],
    matrix: { prop: "variant", rows: [...BUTTON_VARIANTS], states: ["rest", "hover", "focus", "pressed", "busy", "disabled"], cell },
    rules: [
      {
        good: goodRed,
        bad: badRed,
        goodWhy: { en: "On the page the destructive act is the tint, beside a quiet way out.", de: "Auf der Seite ist die zerstörerische Handlung die Tönung, neben einem leisen Ausweg." },
        badWhy: { en: "Two solid reds side by side teach that red means nothing in particular.", de: "Zwei volle Rottöne nebeneinander lehren, dass Rot nichts Bestimmtes heißt." },
      },
      {
        good: goodDuo,
        bad: badDuo,
        goodWhy: { en: "One duo leads; the rest are secondary or ghost.", de: "Ein Duo führt; der Rest ist secondary oder ghost." },
        badWhy: { en: "Three gradients compete, and the page has no answer to 'what do I do here?'", de: "Drei Verläufe konkurrieren, und die Seite hat keine Antwort auf „was mache ich hier?“" },
      },
    ],
    a11y: {
      role: "button (a with href: link)",
      focus: {
        en: "The one focus ring: a 2 px --ring outline with a 2 px gap. The duo drops its glow while focused, so the ring is the only light.",
        de: "Der eine Fokusring: 2 px --ring mit 2 px Abstand. Das Duo nimmt beim Fokus seinen Glow zurück, damit der Ring das einzige Licht ist.",
      },
      hit: {
        en: "md and icon are 44 px on a phone and 40 px from md; cta is 44 px everywhere; sm and icon-sm grow to 44 px under a coarse pointer.",
        de: "md und icon sind 44 px am Handy und 40 px ab md; cta ist überall 44 px; sm und icon-sm wachsen unter grobem Zeiger auf 44 px.",
      },
      provedBy: ["tests/unit/control-height-canon.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <Button
    variant={a.variant as never}
    style={a.variant === "fill" ? DEMO_FILL : undefined}
    size={a.size as never}
    loading={a.loading ? true : undefined}
    gated={Boolean(a.gated)}
    disabled={Boolean(a.disabled)}>{a.label || "Beitrag buchen"}</Button
  >
{/snippet}
{#snippet cell(v: string, s: string)}
  <!-- `fill` paints the caller's --button-fill; the demo lends it the AA pink. -->
  <Button
    variant={v as never}
    style={v === "fill" ? DEMO_FILL : undefined}
    disabled={s === "disabled"}
    loading={s === "busy" ? true : undefined}>Buchen</Button
  >
{/snippet}
{#snippet oneDuo()}
  <div class="flex flex-wrap items-center justify-center gap-2">
    <Button size="cta"><Check />Beitrag buchen</Button>
    <Button size="cta" variant="ghost">Später</Button>
  </div>
{/snippet}
{#snippet notNow()}
  <div class="mx-auto grid w-full max-w-xl grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] items-start gap-x-6 gap-y-5">
    <figure class="m-0 flex flex-col items-start gap-1.5">
      <Button disabled>Beitrag buchen</Button>
      <figcaption class="text-meta text-ink-500">disabled · not possible</figcaption>
    </figure>
    <figure class="m-0 flex flex-col items-start gap-1.5">
      <div class={GATED_ACTION_ROW}>
        <Button gated aria-describedby="sc-button-gate">Beitrag buchen</Button>
        <GateReason id="sc-button-gate" live={false}>Wähl erst ein Mitglied aus.</GateReason>
      </div>
      <figcaption class="text-meta text-ink-500">gated · not yet, says why</figcaption>
    </figure>
    <figure class="m-0 flex flex-col items-start gap-1.5">
      <Button loading><Check />Beitrag buchen</Button>
      <figcaption class="text-meta text-ink-500">busy · same width</figcaption>
    </figure>
  </div>
{/snippet}
{#snippet done()}
  <div class="flex flex-col items-center gap-3">
    <DoneDemo label="Beitrag buchen" doneLabel="Gebucht" />
    <DoneDemo label="Auslage freigeben" doneLabel="Freigegeben" variant="success" async />
  </div>
{/snippet}
{#snippet critical()}
  <div class="flex flex-wrap items-center justify-center gap-2">
    <Button variant="critical-subtle"><X />Mitglied pseudonymisieren…</Button>
    <Button variant="ghost">Abbrechen</Button>
  </div>
{/snippet}
{#snippet money()}
  <div class="flex flex-wrap items-center justify-center gap-2">
    <Button size="cta" variant="success"><Check />Als bezahlt markieren</Button>
    <Button size="cta"><Plus />Einnahme buchen</Button>
  </div>
{/snippet}
{#snippet aliases()}
  <ul class="mx-auto grid w-full max-w-md grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-x-6 gap-y-1 text-body text-ink-700">
    {#each ALIASES as a (a)}<li><code class="font-mono text-meta">{a}</code></li>{/each}
  </ul>
{/snippet}
{#snippet goodRed()}
  <div class="flex flex-wrap gap-2"><Button variant="critical-subtle">Pseudonymisieren…</Button><Button variant="ghost">Abbrechen</Button></div>
{/snippet}
{#snippet badRed()}
  <div class="flex flex-wrap gap-2"><Button variant="critical">Pseudonymisieren…</Button><Button variant="critical">Abbrechen</Button></div>
{/snippet}
{#snippet goodDuo()}
  <div class="flex flex-wrap gap-2"><Button>Buchen</Button><Button variant="secondary">Entwurf</Button><Button variant="ghost">Abbrechen</Button></div>
{/snippet}
{#snippet badDuo()}
  <div class="flex flex-wrap gap-2"><Button>Buchen</Button><Button>Entwurf</Button><Button>Abbrechen</Button></div>
{/snippet}
