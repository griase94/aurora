<script module lang="ts">
  import { BrandMark } from "./index.js";
  import { AuroraRoot } from "../aurora-root/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";
  import { FIELD_BRAND, FIELD_BRAND_PLAIN } from "../../../../../../../apps/docs/src/lib/kit/fixtures/field-service-nav";

  export const entry: ShowcaseEntry = {
    id: "brand-mark",
    title: "BrandMark",
    group: "status",
    source: "packages/svelte/src/lib/components/ui/brand-mark/BrandMark.svelte",
    importFrom: "@aurora/svelte/brand-mark",
    importName: "BrandMark",
    line: { en: "The app's logo from the brand, for Light and Dark, or a monogram" },
    keywords: ["brand", "logo", "wordmark", "monogram", "identity"],
    controls: {
      variant: { type: "select", options: ["auto", "full", "mark"], default: "full" },
      size: { type: "select", options: ["sm", "md", "lg", "xl"], default: "md" },
      logo: { type: "select", options: ["logo", "none"], default: "logo" },
      showName: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<BrandMark${a["variant"] && a["variant"] !== "auto" ? ` variant="${a["variant"]}"` : ""}${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["showName"] ? " showName" : ""} />`,
    a11y: {
      role: "img: the visible logo is named by the brand, the hidden one is silent",
      focus: { en: "Not focusable." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <AuroraRoot brand={a.logo === "none" ? FIELD_BRAND_PLAIN : FIELD_BRAND}>
    <div class="flex items-center {CARD_SURFACE} p-4">
      <BrandMark variant={a.variant as never} size={a.size as never} showName={!!a.showName} />
    </div>
  </AuroraRoot>
{/snippet}
{#snippet tile()}
  <div class="flex w-56 flex-col gap-3 {CARD_SURFACE} p-4">
    <AuroraRoot brand={FIELD_BRAND}><BrandMark variant="full" /></AuroraRoot>
    <AuroraRoot brand={FIELD_BRAND_PLAIN}><BrandMark variant="full" size="sm" /></AuroraRoot>
  </div>
{/snippet}
