<script module lang="ts">
  import { formatMoney } from "../money/money.svelte";
  import { AUSLAGEN_OFFEN } from "../../../../../../../apps/docs/src/lib/kit/fixtures/verein";
  import { Callout } from "./index.js";
  import { Button } from "../button/index.js";
  import { TONES } from "../../../styles/tone";
  import Lock from "@lucide/svelte/icons/lock";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const COPY: Record<string, [string, string]> = {
    neutral: ["Anna wartet auf 23,80 €", "Beleg liegt vor. Ein Klick auf Freigeben, und es geht los."],
    open: ["In Prüfung beim Vorstand", "Wir melden uns, sobald jemand draufgeschaut hat."],
    info: ["Buchungsjahr 2025 ist festgeschrieben", "Änderungen daran gehen nur noch als Korrektur im laufenden Jahr."],
    success: ["Unterwegs zurück zu Anna", "23,80 € gehen mit der nächsten Überweisung raus."],
    warn: ["Ein Beitrag ist überfällig", "Bernd hat seit 38 Tagen nicht gezahlt."],
    critical: ["Die IBAN fehlt", "Ohne IBAN kann die Auslage nicht überwiesen werden."],
    brand: ["Servus Julia.", `Drei Auslagen warten auf dich, zusammen ${formatMoney(AUSLAGEN_OFFEN.cents)}.`],
  };

  export const entry: ShowcaseEntry = {
    id: "callout",
    title: "Callout",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/callout/Callout.svelte",
    importFrom: "@aurora/svelte/callout",
    importName: "Callout",
    tileShape: "wide",
    tileWidth: 520,
    line: { en: "The one inline notice: tone, title, a line", de: "Der eine Hinweis im Fluss: Ton, Titel, Zeile" },
    keywords: ["alert", "banner", "notice", "hinweis", "message", "info", "warning"],
    stage: { mode: "inline", width: "wide" },
    controls: {
      tone: { type: "select", options: [...TONES], default: "info", initial: "warn" },
      compact: { type: "boolean", default: false },
      slim: { type: "boolean", default: false },
      actions: { type: "boolean", default: false },
    },
    playground,
    codeScript: (a) => (a["actions"] ? `import { Button } from "@aurora/svelte/button";` : ""),
    code: (a) => {
      const tone = (a["tone"] as string) ?? "warn";
      const [title, sub] = COPY[tone]!;
      const at = `${tone !== "info" ? ` tone="${tone}"` : ""}${a["compact"] ? " compact" : ""}${a["slim"] ? " slim" : ""}`;
      return a["actions"]
        ? `<Callout${at} title="${title}" subtitle="${sub}">\n  {#snippet actions()}<Button size="sm" variant="secondary">Ansehen</Button>{/snippet}\n</Callout>`
        : `<Callout${at} title="${title}" subtitle="${sub}" />`;
    },
    demos: [
      {
        id: "tones",
        title: { en: "Every tone, with its own mark", de: "Jeder Ton, mit eigenem Zeichen" },
        note: { en: "warn and critical announce as an alert; the rest as a status. Colour is never the only channel.", de: "warn und critical melden sich als Alarm; der Rest als Status. Farbe ist nie der einzige Kanal." },
        render: tones,
      },
      {
        id: "icon",
        title: { en: "With its own glyph and an action", de: "Mit eigenem Zeichen und einer Aktion" },
        render: iconDemo,
      },
    ],
    rules: [
      {
        good: goodWarn,
        bad: badWarn,
        goodWhy: { en: "A warning is amber: it needs a human, and it says who.", de: "Eine Warnung ist Bernstein: sie braucht einen Menschen und sagt, wen." },
        badWhy: { en: "Brand pink on a warning makes the action colour mean trouble.", de: "Marken-Pink auf einer Warnung lässt die Handlungsfarbe nach Ärger aussehen." },
      },
    ],
    a11y: {
      role: "status (warn and critical: alert; overridable to note)",
      focus: { en: "Not focusable itself; its actions are.", de: "Selbst nicht fokussierbar; seine Aktionen schon." },
    },
  };
</script>

{#snippet playground(a: Args)}
  {@const c = COPY[String(a.tone)] ?? COPY["info"]!}
  <div class="w-full max-w-2xl">
    <Callout tone={a.tone as never} title={c[0]} subtitle={c[1]} compact={Boolean(a.compact)} slim={Boolean(a.slim)}>
      {#snippet actions()}{#if a.actions}<Button size="sm" variant="secondary">Ansehen</Button>{/if}{/snippet}
    </Callout>
  </div>
{/snippet}
{#snippet tones()}
  <div class="flex w-full flex-col gap-2">
    {#each TONES as tn (tn)}<Callout tone={tn} title={COPY[tn]![0]} compact />{/each}
  </div>
{/snippet}
{#snippet iconDemo()}
  <div class="w-full">
    <Callout tone="info" title="Buchungsjahr 2025 ist festgeschrieben" subtitle="Korrekturen gehen nur noch im laufenden Jahr.">
      {#snippet icon()}<Lock />{/snippet}
      {#snippet actions()}<Button size="sm" variant="secondary">Warum?</Button>{/snippet}
    </Callout>
  </div>
{/snippet}
{#snippet goodWarn()}<div class="w-full"><Callout tone="warn" title="Ein Beitrag ist überfällig" compact /></div>{/snippet}
{#snippet badWarn()}<div class="w-full"><Callout tone="brand" title="Ein Beitrag ist überfällig" compact /></div>{/snippet}
