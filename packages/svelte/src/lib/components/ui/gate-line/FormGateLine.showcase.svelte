<script module lang="ts">
  import { FormGateLine } from "./index.js";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "form-gate-line",
    title: "FormGateLine",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/gate-line/FormGateLine.svelte",
    importFrom: "@aurora/svelte/gate-line",
    importName: "FormGateLine",
    line: { en: "What a form still needs, in amber, never red", de: "Was ein Formular noch braucht, nie rot" },
    keywords: ["form", "missing", "gate", "validation", "fehlt", "footer"],
    controls: {
      ok: { type: "boolean", default: false },
      text: { type: "text", default: "Fehlt noch: Kategorie" },
    },
    playground,
    tile,
    code: (a) => `<FormGateLine ok={${a["ok"] ? "true" : "false"}} text="${a["ok"] ? "Alles da. Bereit zum Buchen." : (a["text"] ?? "Fehlt noch: Kategorie")}" />`,
    strip: { prop: "ok", values: [false, true] },
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "Something is only missing: said quietly, in the footer, as the gap's name.", de: "Es fehlt nur etwas: leise gesagt, in der Fußzeile, mit dem Namen der Lücke." },
        badWhy: { en: "A failed save is an error, not a gap: it belongs in FormFooter's critical line, not in a quiet readout.", de: "Ein fehlgeschlagenes Speichern ist ein Fehler, keine Lücke: Er gehört in die kritische Zeile von FormFooter, nicht in eine leise Anzeige." },
      },
    ],
    a11y: {
      role: "status (polite): a change is announced once",
      focus: { en: "Not focusable; the fields it names are.", de: "Nicht fokussierbar; die Felder, die es nennt, sind es." },
    },
  };
</script>

{#snippet playground(a: Args)}<div class="w-full max-w-sm"><FormGateLine ok={Boolean(a.ok)} text={a.ok ? "Alles da. Bereit zum Buchen." : String(a.text || "Fehlt noch: Kategorie")} /></div>{/snippet}
{#snippet tile()}
  <!-- Content-wide, so the wall centres the painted lines, not a 24rem block
       they sit at the left of. -->
  <div class="flex w-max max-w-80 flex-col gap-3">
    <FormGateLine ok={false} text="Fehlt noch: Kategorie" />
    <FormGateLine ok text="Alles da. Bereit zum Buchen." />
  </div>
{/snippet}
{#snippet ruleDo()}<div class="w-full max-w-sm"><FormGateLine ok={false} text="Fehlt noch: Kategorie" /></div>{/snippet}
{#snippet ruleDont()}<div class="w-full max-w-sm"><FormGateLine ok={false} text="Speichern ging nicht durch. Versuch es noch einmal." /></div>{/snippet}
