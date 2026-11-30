<script module lang="ts">
  import { PostcodeCity } from "./index.js";
  import { fixtureResolver } from "./postcode-fixture.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "postcode-city",
    title: "PostcodeCity",
    group: "fields",
    source: "packages/svelte/src/lib/components/ui/postcode-city/PostcodeCity.svelte",
    importFrom: "@aurora/svelte/postcode-city",
    importName: "PostcodeCity",
    // Kit facts' summary runs to 35 words; the page header takes 32 at most.
    summary: {
      en: "PLZ and Ort on one row: the town arrives from the PLZ, several towns become chips, a pasted „D-80331 München“ splits into both, and a typed Ort is never overwritten.",
      de: "PLZ und Ort in einer Zeile: der Ort kommt aus der PLZ, mehrere Orte werden Chips, ein eingefügtes „D-80331 München“ teilt sich auf beide, und ein getippter Ort wird nie überschrieben.",
    },
    line: { en: "PLZ and Ort as one pair: the town follows the code", de: "PLZ und Ort als Paar: der Ort folgt der PLZ" },
    keywords: ["postcode", "plz", "ort", "city", "town", "address", "adresse", "smart", "field"],
    parts: ["postcode-city-town", "line-scope"],
    partSelectors: { "line-scope": '[data-slot="postcode-city"] [data-smart-line]' },
    partNotes: {
      "postcode-city-town": {
        en: "PostcodeCityTown is the Ort half (outlined): it takes the town the PLZ names, offers a choice when there are several, and says „aus der PLZ“.",
        de: "PostcodeCityTown ist die Ort-Hälfte (umrandet): sie übernimmt den Ort, den die PLZ nennt, bietet bei mehreren eine Wahl an und sagt „aus der PLZ“.",
      },
      "line-scope": {
        en: "LineScope has no form of its own: it hands both fields the pair's one line (outlined) instead of a line each.",
        de: "LineScope hat keine eigene Form: es gibt beiden Feldern die eine Zeile des Paars (umrandet) statt je einer eigenen.",
      },
    },
    stage: { mode: "inline", width: "wide" },
    controls: {
      postcode: { type: "text", default: "80331", label: { en: "PLZ", de: "PLZ" } },
      country: { type: "select", options: ["DE", "AT", "CH"], default: "DE" },
      required: { type: "boolean", default: false },
      readonly: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
    },
    playground,
    code: (a) =>
      `<PostcodeCity idPrefix="adresse" postcode="${a["postcode"] ?? "80331"}"${a["country"] && a["country"] !== "DE" ? ` country="${a["country"]}"` : ""}${a["required"] ? " required" : ""}${a["readonly"] ? " readonly" : ""}${a["disabled"] ? " disabled" : ""} resolvePostcode={resolvePostcode} />`,
    codeScript: () =>
      `import type { ResolvePostcode } from "@aurora/svelte/postcode-city";\n// The product's own postcode table; core ships none.\nconst resolvePostcode: ResolvePostcode = async () => "unknown";`,
    a11y: {
      role: "two textboxes (PLZ, Ort) in one group; the town arrives as a chip to take or fills the Ort with „aus der PLZ“",
      focus: {
        en: "Each field has its own ring; a complete PLZ moves nothing, so focus stays where the person typed.",
        de: "Jedes Feld hat seinen eigenen Ring; eine vollständige PLZ verschiebt nichts, der Fokus bleibt, wo getippt wurde.",
      },
      hit: { en: "Both fields 44 px tall; a town chip is a 44 px target under a finger.", de: "Beide Felder 44 px hoch; ein Orts-Chip ist unter dem Finger ein 44-px-Ziel." },
      provedBy: ["packages/svelte/src/lib/components/ui/postcode-city/PostcodeCity.test.ts", "packages/svelte/src/lib/components/ui/postcode-city/city-derivation.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  <div lang="de" class="w-full {CARD_SURFACE} p-4">
    {#key `${a.postcode}-${a.country}`}
      <PostcodeCity
        idPrefix="sc-pc"
        postcode={String(a.postcode ?? "")}
        country={a.country as never}
        required={Boolean(a.required)}
        readonly={Boolean(a.readonly)}
        disabled={Boolean(a.disabled)}
        resolvePostcode={fixtureResolver}
      />
    {/key}
  </div>
{/snippet}
