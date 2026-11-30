<!-- 01 Colour: chips by job, Day | Night, measured just now. The chips are
     data (instruments/colour-chips.ts), held against the guarded contrast
     table by a unit test. -->
<script lang="ts">
  import Prose from "../../shell/Prose.svelte";
  import Chapter from "./Chapter.svelte";
  import Movement from "./Movement.svelte";
  import ColourChip from "../../instruments/ColourChip.svelte";
  import { TRACKS, chipKey, type TrackId } from "../../instruments/colour-chips";
  import { t, type StringKey } from "../../i18n/strings";
  import { ui, HAS_BRANDS } from "../../route.svelte";

  const TITLE: Record<TrackId, StringKey> = {
    "c-ink": "colour.ink",
    "c-pink": "colour.pink",
    "c-sev": "colour.severity",
    "c-surf": "colour.surfaces",
    "c-money": "colour.money",
    "c-sph": "colour.spheres",
  };
  const WHY: Record<TrackId, StringKey> = {
    "c-ink": "colour.ink.why",
    "c-pink": "colour.pink.why",
    "c-sev": "colour.severity.why",
    "c-surf": "colour.surfaces.why",
    "c-money": "colour.money.why",
    "c-sph": "colour.spheres.why",
  };
</script>

<Chapter slug="colour" title={t("f.colour")} lede={t(HAS_BRANDS ? "colour.lede" : "colour.lede.one")} slots={{ tag: "Tag", nacht: "Nacht", sph: "Sphären" }} doctrine={t("colour.doctrine")}>
  {#key ui.brand}
    {#each TRACKS as track, i (track.id)}
      <Movement id={track.id} title={t(TITLE[track.id])} wide layer={track.layer}>
        {#snippet prose()}
          <p><Prose text={t(WHY[track.id])} /></p>
          {#if i === 0}<p class="text-body text-ink-500" data-proof-note>{t("colour.proof.note")}</p>{/if}
        {/snippet}
        <!-- A double cell is the action's budget and nothing else's: a lone
             last chip keeps one cell (Info as a mark and the wash took two only because their sections had an odd count). -->
        <div class="grid grid-cols-1 gap-3 @lg:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4">
          {#each track.chips as c (chipKey(c))}<ColourChip spec={c} />{/each}
        </div>
      </Movement>
    {/each}
  {/key}
</Chapter>
