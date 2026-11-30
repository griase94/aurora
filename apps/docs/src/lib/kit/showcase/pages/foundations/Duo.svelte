<!-- 02 The duo: the loupe, the measured contrast, and how far hover moves
     (--c-duo-shift: Breathe 50 % ships, Swap 100 % is the open choice; the
     title and lede follow the option in force). Each option shows rest and a painted hover side by
     side, so touch and static viewers see the difference too. -->
<script lang="ts">
  import Prose from "../../shell/Prose.svelte";
  import { LINES } from "../../detail";
  import Chapter from "./Chapter.svelte";
  import Movement from "./Movement.svelte";
  import DuoLoupe from "../../instruments/DuoLoupe.svelte";
  import TokenSwatches from "../../stage/TokenSwatches.svelte";
  import DuoShift from "../../instruments/DuoShift.svelte";
  import { t } from "../../i18n/strings";
  import { ws } from "../../ws";

  /** The title and lede name the option in force (WS-7), so a pick never leaves the page contradicting its own chip. */
  const swap = $derived(ws("WS-7") === "B");
  const dv = $derived({
    ship: t(swap ? "duo.swap.name" : "duo.breathe.name"),
    alt: t(swap ? "duo.breathe.name" : "duo.swap.name"),
    // A no-break space: the figure never parts from its unit ("(100 / %)" at 390).
    sp: swap ? "100\u00a0%" : "50\u00a0%",
    ap: swap ? "50\u00a0%" : "100\u00a0%",
  });
</script>

<Chapter slug="duo" title={t("f.duo")} lede={t("duo.lede")}>
  <Movement id="duo-loupe" title={t("duo.loupe")} wide>
    {#snippet prose()}
      <p>{t("duo.loupe.p1")}</p>
      <p>{t("duo.loupe.p2")}</p>
      <p class="text-body text-ink-500"><Prose text={t("duo.counter.note")} /></p>
    {/snippet}
    <DuoLoupe />
  </Movement>

  <Movement id="duo-decision" title={t("duo.decision", dv)} wide>
    {#snippet prose()}<p><Prose text={t("duo.decision.lede", dv)} /></p>{/snippet}
    <DuoShift />
  </Movement>

  <Movement id="duo-tokens" title={t("duo.tokens")} wide>
    {#snippet prose()}<p class="text-body"><Prose text={t("duo.source", { n: LINES["--c-duo"]?.day ?? "" })} /></p>{/snippet}
    <div class="rounded-2xl border border-(--sc-chrome-edge) bg-card p-5">
      <TokenSwatches names={["--c-duo", "--c-plum", "--primary-strong", "--c-duo-shift", "--c-elev", "--c-elev-hi", "--c-press", "--primary-foreground"]} />
    </div>
  </Movement>
</Chapter>
