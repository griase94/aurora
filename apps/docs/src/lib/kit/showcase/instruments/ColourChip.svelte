<!-- A colour chip, by job: split Day | Night, each half painted by the real
     tokens in its own theme, with the ratio measured just now (canvas pixels),
     the aurora.css line, and — when the guarded contrast table proves the pair
     (colour-proof.ts) — a "tested · floor" line. Below its floor it says so,
     in amber. A chip the table does not pin says only that it was measured
     here; the chapter explains that once, not on every chip. -->
<script lang="ts">
  import { INTERNAL } from "../public";
  import CodeText from "../../handbuch/CodeText.svelte";
  import { onMount } from "svelte";
  import CircleCheck from "@lucide/svelte/icons/circle-check";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import { formatMoney } from "../../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
  import { tokenColor, contrast, over, type RGBA } from "./measure";
  import { findProof, MODE } from "./colour-proof";
  import type { ChipSpec } from "./colour-chips";
  import { t, num, L } from "../i18n/strings";
  import { CONTRAST, LINES } from "../detail";
  import { wsGap } from "../ws";

  let { spec }: { spec: ChipSpec } = $props();

  type Half = { ratio: number; floor: number; tested: boolean; line?: number };
  let halves = $state<Record<"day" | "night", Half> | null>(null);

  /** The floor at the precision the test holds it to (5.57, not a rounded 5.6 that the measured value then misses). */
  const floorText = (f: number) => num(f, Math.round(f * 10) === f * 10 ? 1 : 2);
  const rgb = (c: RGBA) => [Math.round(c.r), Math.round(c.g), Math.round(c.b)] as const;
  const sample = $derived(spec.money !== undefined ? wsGap(formatMoney(spec.money)) : (spec.sample ?? ""));

  function measure() {
    const out = {} as Record<"day" | "night", Half>;
    for (const th of ["day", "night"] as const) {
      const bg = tokenColor(spec.bg, th) as RGBA;
      const base = tokenColor("--card", th) as RGBA;
      const fg = tokenColor(spec.fg, th) as RGBA;
      const ground = bg.a < 1 ? over(bg, base) : bg;
      const ink = fg.a < 1 ? over(fg, ground) : fg;
      const ratio = contrast(ink, ground);
      const p = findProof(CONTRAST, MODE[th], rgb(ink), rgb(ground));
      out[th] = {
        ratio,
        floor: p?.floor ?? (spec.kind === "mark" ? 3 : 4.5),
        tested: !!p,
        line: LINES[spec.fg]?.[th] ?? LINES[spec.fg]?.day,
      };
    }
    halves = out;
  }
  onMount(() => requestAnimationFrame(measure));
  const surfaceLine = $derived(LINES[spec.bg]);
</script>

<figure
  class="m-0 flex min-w-0 flex-col overflow-hidden rounded-2xl border border-(--sc-chrome-edge) bg-card {spec.span ? '@lg:col-span-2' : ''}"
  data-colour-chip={spec.kind === "surface" ? spec.bg : spec.fg}
  data-proof={halves ? (halves.day.tested && halves.night.tested ? "both" : halves.day.tested || halves.night.tested ? "one" : "none") : undefined}
>
  <!-- A 1px seam between the halves, so Day and Night read as two even where
       both paint the same colour (the duo), and a hairline under them, so a
       half never melts into the caption in its own theme. -->
  <div class="grid grid-cols-2 gap-px border-b border-(--sc-chrome-edge) bg-(--sc-chrome-edge)" aria-hidden="true">
    {#each ["day", "night"] as th (th)}
      <div
        data-theme="aurora"
        data-kit-theme={th}
        data-specimen="swatch"
        class="{th === 'night' ? 'dark' : ''} @container flex min-h-[5.5rem] min-w-0 flex-col items-start justify-between gap-2 px-3.5 pt-2.5 pb-3"
        style:background={spec.paint ?? `var(${spec.bg})`}
      >
        <!-- The label sits on its own card chip: on a paint (the duo gradient)
             ink-500 straight on the swatch measured 1.1:1. -->
        <span class="sc-twin-label rounded-full px-2 py-0.5 text-meta font-semibold" style:background="var(--card)" style:color="var(--ink-700)">{th === "day" ? t("theme.day") : t("theme.night")}</span>
        {#if spec.kind === "text"}
          <!-- Sized by its half (a size container), and allowed a second line:
               a sample is never clipped ("Beleg liegt vo" at 1180). -->
          <span class="sc-num text-[max(var(--text-lead),min(var(--sc-sample),12cqi))] leading-tight font-semibold text-balance [--sc-sample:1.125rem]" style:color="var({spec.fg})" lang="de">{sample}</span>
        {:else if spec.kind === "mark"}
          <span class="mb-1 size-4 rounded-full" style:background="var({spec.fg})"></span>
        {:else}
          <span></span>
        {/if}
      </div>
    {/each}
  </div>
  <figcaption class="flex flex-col gap-2 px-3.5 py-3">
    <span class="text-body font-semibold text-ink-900" lang={spec.jobLang}>{L(spec.job)}</span>
    <span class="sc-mono text-meta text-ink-700">{#if spec.kind === "surface"}<CodeText text={spec.bg} />{:else}<CodeText text={spec.fg} /><span class="font-sans text-ink-500">{` ${t("colour.on")} `}</span><CodeText text={spec.bg} />{/if}</span>
    {#if halves && spec.kind !== "surface"}
      <div class="grid grid-cols-2 gap-2">
        {#each ["day", "night"] as th (th)}
          {@const h = halves[th as "day" | "night"]}
          {@const below = h.ratio < h.floor - 0.005}
          <div class="flex min-w-0 flex-col gap-0.5" data-ratio={h.ratio.toFixed(2)} data-below={below ? "1" : "0"} data-tested={h.tested ? "1" : "0"}>
            <span class="sc-num text-lead font-semibold {below ? 'text-(--sc-warn)' : 'text-ink-900'}">{num(h.ratio)}:1</span>
            {#if below}
              <span class="flex items-start gap-1 text-meta font-medium text-(--sc-warn)"><TriangleAlert class="mt-0.5 size-3 shrink-0" aria-hidden="true" />{t("f.below", { f: floorText(h.floor) })}</span>
            {:else if h.tested}
              <span class="flex items-start gap-1 text-meta whitespace-nowrap text-(--sc-pass)" title={t("f.tested.title", { f: floorText(h.floor) })}><CircleCheck class="mt-0.5 size-3 shrink-0" aria-hidden="true" />{t("f.tested", { f: floorText(h.floor) })}</span>
            {:else}
              <span class="text-meta text-ink-500">{t("f.untested")}</span>
            {/if}
            {#if INTERNAL && h.line}<span class="sc-mono text-meta whitespace-nowrap text-ink-500">{t("f.line", { n: h.line })}</span>{/if}
          </div>
        {/each}
      </div>
    {:else if spec.kind === "surface" && surfaceLine}
      {#if INTERNAL}<span class="sc-mono text-meta whitespace-nowrap text-ink-500">{t("f.line", { n: surfaceLine.day ?? 0 })}{#if surfaceLine.night}<span class="mx-1" aria-hidden="true">·</span>{t("f.line", { n: surfaceLine.night })}{/if}</span>{/if}
    {/if}
  </figcaption>
</figure>
