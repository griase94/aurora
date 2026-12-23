<script module lang="ts">
  import ConfirmDialog from "./ConfirmDialog.svelte";
  import { Button } from "./button/index.js";
  import { Input } from "./input/index.js";
  import { CARD_SURFACE } from "./card-class";
  import OverlayFrame from "./dialog/OverlayFrame.svelte";
  import { FRAMED } from "./overlay-motion/framed";
  import Stateful from "$atlas/demo/Stateful.svelte";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  // One case per outcome. The page-side trigger is the act's quiet form
  // (critical-subtle, warn-subtle, secondary); the dialog's confirm is the
  // variant the severity picks, success only where the outcome is good news.
  const CASES: Record<string, { title: string; consequence: string; label: string; typed?: string; trigger: "critical-subtle" | "warn-subtle" | "secondary" }> = {
    critical: {
      title: "Mitglied pseudonymisieren?",
      consequence: "Name und Adresse von Bernd werden unumkehrbar ersetzt. Seine Buchungen bleiben erhalten.",
      label: "Bernd pseudonymisieren",
      typed: "BERND",
      trigger: "critical-subtle",
    },
    warn: {
      title: "Alle Geräte abmelden?",
      consequence: "Du wirst überall abgemeldet, auch auf diesem Gerät. Anmelden geht danach wie gewohnt per Mail.",
      label: "Alle Geräte abmelden",
      trigger: "warn-subtle",
    },
    success: {
      title: "Beitrag als bezahlt markieren?",
      consequence: "Der Beitrag 2026 von Sepp gilt dann als eingegangen, 69,00 € auf dem Vereinskonto.",
      label: "Als bezahlt markieren",
      trigger: "secondary",
    },
  };

  const REFUSED = "Das Jahr 2026 ist inzwischen festgeschrieben. Lad die Seite neu.";

  export const entry: ShowcaseEntry = {
    id: "confirm-dialog",
    title: "ConfirmDialog",
    group: "overlays",
    source: "packages/svelte/src/lib/components/ui/ConfirmDialog.svelte",
    importFrom: "@aurora/svelte/confirm-dialog",
    importName: "ConfirmDialog",
    tileShape: "hero",
    tileWidth: 560,
    line: { en: "Says what happens before a step with no way back", de: "Sagt, was passiert, vor einem Schritt ohne Zurück" },
    keywords: ["confirm", "delete", "are you sure", "destructive", "typed", "bestätigen", "löschen"],
    // At 768 where the screen has room: a centred dialog over the page, as the app shows it from sm up, whole in the first screen.
    stage: { mode: "frame", height: 600, vp: "768" },
    controls: {
      outcome: { type: "select", options: ["critical", "warn", "success"], default: "critical", label: { en: "the tone of the confirm button", de: "der Ton des Bestätigen-Knopfs" } },
      requireTyped: { type: "boolean", default: false, label: { en: "typed phrase", de: "getippter Satz" } },
      pending: { type: "boolean", default: false },
      failed: { type: "boolean", default: false, label: { en: "the server refused", de: "der Server hat abgelehnt" } },
    },
    playground,
    tile,
    code: (a) => {
      const out = (a["outcome"] as string) ?? "critical";
      const c = CASES[out]!;
      const sev = out === "critical" ? "" : `\n  severity="warn"`;
      const variant = out === "success" ? `\n  confirmVariant="success"` : "";
      return `<ConfirmDialog\n  bind:open\n  title="${c.title}"\n  consequence="${c.consequence}"${sev}${variant}\n  confirmLabel="${c.label}"${a["requireTyped"] ? `\n  requireTyped="${c.typed ?? "ABMELDEN"}"` : ""}${a["pending"] ? "\n  pending" : ""}${a["failed"] ? `\n  error="${REFUSED}"` : ""}\n  onConfirm={() => {}}\n/>`;
    },
    codeScript: () => `let open = $state(true);`,
    rules: [
      {
        good: goodVerb,
        bad: badOk,
        goodWhy: { en: "The confirm repeats the verb and the object; cancel is the quiet, safe way out.", de: "Bestätigen wiederholt Verb und Gegenstand; Abbrechen ist der leise, sichere Ausweg." },
        badWhy: { en: "'Ja' under a consequence nobody reads: the destructive step becomes a reflex.", de: "„Ja“ unter einer Folge, die niemand liest: der zerstörerische Schritt wird zum Reflex." },
      },
      {
        good: goodTyped,
        bad: badTyped,
        goodWhy: { en: "Irreversible and personal (pseudonymise a member): ask for the name to be typed.", de: "Unumkehrbar und persönlich (ein Mitglied pseudonymisieren): den Namen tippen lassen." },
        badWhy: { en: "A typed phrase for an ordinary delete: friction where none is earned.", de: "Ein getippter Satz für ein gewöhnliches Löschen: Reibung, wo keine verdient ist." },
      },
    ],
    a11y: {
      role: "alertdialog (aria-modal), titled, the consequence as its description",
      focus: {
        en: "Opens on the dialog; with a typed phrase the confirm stays locked until the phrase matches, and it fails closed.",
        de: "Öffnet im Dialog; mit getipptem Satz bleibt Bestätigen gesperrt, bis der Satz passt, und es sperrt im Zweifel.",
      },
    },
  };
</script>

{#snippet playground(a: Args)}
  {@const out = String(a.outcome ?? "critical")}
  {@const c = CASES[out] ?? CASES["critical"]!}
  <Stateful initial={true}>
    {#snippet children(open, set)}
      <Button variant={c.trigger} onclick={() => set(true)}>{c.label}…</Button>
      {#key out + String(a.requireTyped)}
        <ConfirmDialog
          {open}
          title={c.title}
          consequence={c.consequence}
          severity={out === "critical" ? "critical" : "warn"}
          confirmVariant={out === "success" ? "success" : undefined}
          confirmLabel={c.label}
          requireTyped={a.requireTyped ? (c.typed ?? "ABMELDEN") : undefined}
          pending={Boolean(a.pending)}
          error={a.failed ? REFUSED : undefined}
          closeOnConfirm={false}
          onConfirm={() => {}}
        />
      {/key}
    {/snippet}
  </Stateful>
{/snippet}
{#snippet tile()}
  <OverlayFrame page height="18rem" fit>
    {#snippet children(to)}
      <ConfirmDialog
        open
        title="Mitglied pseudonymisieren?"
        consequence="Name und Adresse von Bernd werden unumkehrbar ersetzt. Seine Buchungen bleiben erhalten."
        confirmLabel="Bernd pseudonymisieren"
        onConfirm={() => {}}
        portalProps={{ to }}
        contentProps={FRAMED}
      />
    {/snippet}
  </OverlayFrame>
{/snippet}
{#snippet goodVerb()}<div class="flex flex-wrap gap-2"><Button variant="ghost">Abbrechen</Button><Button variant="critical">Rechnung stornieren</Button></div>{/snippet}
{#snippet badOk()}<div class="flex flex-wrap gap-2"><Button variant="secondary">Nein</Button><Button variant="critical">Ja</Button></div>{/snippet}
{#snippet goodTyped()}<Button variant="critical-subtle">Mitglied pseudonymisieren…</Button>{/snippet}
{#snippet badTyped()}
  <div class="flex w-64 flex-col gap-2 {CARD_SURFACE} p-4">
    <span class="text-body font-semibold text-ink-900">Entwurf löschen?</span>
    <Input placeholder="Zum Bestätigen LÖSCHEN tippen" aria-label="Bestätigung" />
  </div>
{/snippet}
