<!-- 03 Type & numbers: the kit's ten type roles, each measured live from its
     token (instruments/type-roles.ts, shared with the Density chapter), the
     Inter weight axis, the money ruler and the gap, dates. -->
<script lang="ts">
  import { onMount } from "svelte";
  import Chapter from "./Chapter.svelte";
  import Movement from "./Movement.svelte";
  import TypeMoney from "./TypeMoney.svelte";
  import Prose from "../../shell/Prose.svelte";
  import { t, L, type StringKey } from "../../i18n/strings";
  import { formatMoney } from "../../../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
  import { ws, wsGap } from "../../ws";
  import { TYPE_ROLES, measureRoles, type MeasuredRole } from "../../instruments/type-roles";

  let weight = $state(600);
  /** Sample amounts in the ramp wear the WS-1 gap, like every amount here. */
  const m = (cents: number) => wsGap(formatMoney(cents));
  let probe: HTMLSpanElement | undefined = $state();
  let read = $state<Record<string, MeasuredRole>>({});
  function measure() {
    if (probe) read = measureRoles(probe);
  }
  onMount(() => {
    requestAnimationFrame(measure);
    // Figure XL is a clamp() of the viewport: re-read it when the window changes.
    addEventListener("resize", measure, { passive: true });
    return () => removeEventListener("resize", measure);
  });
  /** The chapter's own rule: a negative figure takes the true minus (U+2212), never a hyphen. */
  const fmt = (n: number) => String(n).replace(".", t("f.decimal")).replace(/^-/, "\u2212");

  const d = new Date(Date.UTC(2026, 8, 14, 16, 42));
  const DATES: [StringKey, string][] = [
    ["type.dates.short", d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" })],
    ["type.dates.medium", d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "numeric", month: "short", year: "numeric" })],
    ["type.dates.weekday", d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", weekday: "long", day: "numeric", month: "long" })],
    ["type.dates.time", d.toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }) + " Uhr"],
  ];
</script>

<Chapter slug="type" title={t("f.type")} lede={t(ws("WS-1") === "B" ? "type.lede.hair" : "type.lede")}>
  <span bind:this={probe} class="sc-sr" aria-hidden="true">Aa</span>
  <Movement id="type-ramp" title={t("type.ramp", { n: TYPE_ROLES.length })} wide>
    {#snippet prose()}
      <p><Prose text={t("type.ramp.note")} /></p>
    {/snippet}
    <ol class="flex flex-col divide-y divide-(--sc-chrome-edge) rounded-2xl border border-(--sc-chrome-edge) bg-card" data-type-ramp>
      {#each TYPE_ROLES as r (r.token)}
        {@const v = read[r.token]}
        <li class="grid grid-cols-1 items-baseline gap-x-6 gap-y-1.5 px-5 py-4 @xl:grid-cols-[11rem_minmax(0,1fr)]" data-ramp-role={r.token} data-ramp-px={v?.px}>
          <span class="flex flex-col gap-0.5">
            <span class="text-body font-semibold text-ink-900">{L(r.role)}</span>
            <code class="sc-mono text-meta whitespace-nowrap text-ink-700">{r.utility}</code>
            <span class="sc-num sc-mono text-meta whitespace-nowrap text-ink-500">{v ? `${fmt(v.px)} / ${fmt(v.lh)}\u00a0px` : ""}{v?.track ? ` · ${fmt(v.track)}\u00a0em` : ""}</span>
            <span class="text-meta text-ink-500">{L(r.use)}</span>
          </span>
          <!-- Set by the role's own utility, so the sample has its line height
               and tracking (style vars fell back to normal). It wraps
               rather than cuts at 320. -->
          <span lang="de" class="sc-num min-w-0 text-pretty text-ink-900 {r.utility}" style:font-weight={r.weight}>{r.money !== undefined ? m(r.money) : r.sample}</span>
        </li>
      {/each}
    </ol>
  </Movement>

  <Movement id="type-axis" title={t("type.axis")} wide>
    {#snippet prose()}<p>{t("type.axis.note")}</p>{/snippet}
    <div class="flex flex-col gap-4 rounded-2xl border border-(--sc-chrome-edge) bg-card p-6">
      <p lang="de" class="sc-num text-[clamp(2.5rem,6vw,4.25rem)] leading-none tracking-[-0.03em] text-ink-900" style:font-weight={weight}>Servus Julia.</p>
      <label class="flex flex-col gap-2" data-chrome>
        <span class="flex justify-between text-body text-ink-700"><span class="font-medium text-ink-900">{t("type.axis.label")}</span><span class="sc-num sc-mono">{weight}</span></span>
        <input type="range" min="100" max="900" step="10" bind:value={weight} list="sc-kit-weights" class="h-6 w-full cursor-pointer accent-ink-900" />
        <!-- Tick marks at the four weights the kit uses. -->
        <datalist id="sc-kit-weights"><option value="400"></option><option value="500"></option><option value="600"></option><option value="700"></option></datalist>
      </label>
      <!-- The ticks, labelled, under their marks: each sets its weight (four unlabelled ticks). -->
      <div class="relative h-11 [@media(pointer:fine)]:h-7" data-chrome data-weight-marks>
        {#each [400, 500, 600, 700] as wv (wv)}
          <button type="button" class="sc-num absolute top-0 inline-flex h-full min-w-11 -translate-x-1/2 items-start justify-center rounded-inner pt-0.5 text-meta {weight === wv ? 'font-semibold text-ink-900' : 'text-ink-500 hover:text-ink-900'}" style:left="calc(0.5rem + {(wv - 100) / 800} * (100% - 1rem))" aria-pressed={weight === wv} aria-label="{t('type.axis.label')} {wv}" onclick={() => (weight = wv)}>{wv}</button>
        {/each}
      </div>
    </div>
  </Movement>

  <TypeMoney />

  <Movement id="type-dates" title={t("type.dates")} wide>
    {#snippet prose()}<p>{t("type.dates.lede")}</p>{/snippet}
    <dl class="grid grid-cols-1 items-baseline gap-x-6 gap-y-1 rounded-2xl border border-(--sc-chrome-edge) bg-card p-6 text-lead @md:grid-cols-[10rem_minmax(0,1fr)] @md:gap-y-3">
      {#each DATES as [k, v] (k)}
        <dt class="text-meta text-ink-500 @max-md:mt-3 @max-md:first:mt-0">{t(k)}</dt>
        <dd class="sc-num m-0 font-medium text-ink-900" lang="de">{v}</dd>
      {/each}
    </dl>
  </Movement>
</Chapter>
