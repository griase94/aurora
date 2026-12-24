<!-- 05 Motion: the kit's motion ladder, read live from motion.css. The
     working curve picks one of the three shipped curves and one of the five
     durations, scrubbable, with a mover and Play (× 10 slow motion); the
     sheet's one arrival and one exit as they really run; the button's three
     gestures. Nothing loops: every demo waits for a press, and reduced motion
     can be simulated. -->
<script lang="ts">
  import Prose from "../../shell/Prose.svelte";
  import { onMount } from "svelte";
  import Chapter from "./Chapter.svelte";
  import Movement from "./Movement.svelte";
  import InkSwitch from "../../shell/InkSwitch.svelte";
  import SheetCurves from "../../instruments/SheetCurves.svelte";
  import { Button } from "../../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  import { SegmentedControl } from "../../../../../../../../packages/svelte/src/lib/components/ui/segmented-control/index.js";
  import FilterChips from "../../../../../../../../packages/svelte/src/lib/components/ui/FilterChips.svelte";
  import { page } from "$app/state";
  import Play from "@lucide/svelte/icons/play";
  import Check from "@lucide/svelte/icons/check";
  import { t, num, type StringKey } from "../../i18n/strings";
  import { ui } from "../../route.svelte";
  import { installForcedStates } from "../../stage/forceStates";

  // The gestures' hover and pressed cells are the kit's own rules, forced:
  // install them here too, so a direct load (or a visit from Colour) shows
  // them without Duo or a component page having run first.
  onMount(installForcedStates);

  /** The three curves and five durations of the motion ladder (motion.css). */
  const CURVES: { token: string; use: StringKey }[] = [
    { token: "--ease-out", use: "motion.use.out" },
    { token: "--ease-out-expo", use: "motion.use.expo" },
    { token: "--ease-exit", use: "motion.use.exit" },
  ];
  const DURS: { token: string; use: StringKey }[] = [
    { token: "--dur-instant", use: "motion.use.instant" },
    { token: "--dur-fast", use: "motion.use.fast" },
    { token: "--dur-base", use: "motion.use.base" },
    { token: "--dur-slow", use: "motion.use.slow" },
    { token: "--dur-overlay", use: "motion.use.overlay" },
  ];
  let bezier = $state<Record<string, [number, number, number, number]>>({});
  let ms = $state<Record<string, number>>({});
  onMount(() => {
    const cs = getComputedStyle(document.documentElement);
    const b: typeof bezier = {};
    for (const c of CURVES) {
      const m = cs.getPropertyValue(c.token).match(/cubic-bezier\(([^)]+)\)/);
      const p = m?.[1]?.split(",").map((x) => Number(x.trim()));
      if (p?.length === 4 && p.every(Number.isFinite)) b[c.token] = p as [number, number, number, number];
    }
    bezier = b;
    const d: typeof ms = {};
    for (const x of DURS) {
      const v = cs.getPropertyValue(x.token).trim();
      d[x.token] = v.endsWith("ms") ? parseFloat(v) : v.endsWith("s") ? parseFloat(v) * 1000 : 0;
    }
    ms = d;
  });

  let curveTok = $state("--ease-out");
  let durTok = $state("--dur-fast");
  const p = $derived<[number, number, number, number]>(bezier[curveTok] ?? [0.2, 0, 0, 1]);
  const dur = $derived(ms[durTok] ?? 150);
  let time = $state(0.5);
  let slow = $state(false);
  let simulate = $state(false);
  const reduced = $derived(simulate || ui.reduced);
  /** The side the mover starts from (0 left, 1 right); Play flips it after a full run. */
  let fromSide = $state(0);
  let playing = $state(false);

  function bez(q: readonly number[], s: number): [number, number] {
    const [x1, y1, x2, y2] = q as [number, number, number, number];
    const u = 1 - s;
    return [3 * u * u * s * x1 + 3 * u * s * s * x2 + s * s * s, 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s];
  }
  /** y for a given x (time), by bisection on the curve parameter. */
  function yAt(q: readonly number[], x: number): number {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (bez(q, m)[0] < x) lo = m;
      else hi = m;
    }
    return bez(q, (lo + hi) / 2)[1];
  }
  const W = 260,
    H = 200,
    PAD = 24;
  const X = (x: number) => PAD + x * (W - 2 * PAD);
  const Y = (y: number) => H - PAD - y * (H - 2 * PAD) * 0.85;
  const pathD = $derived.by(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const [x, y] = bez(p, i / 60);
      pts.push(`${i ? "L" : "M"}${X(x).toFixed(1)},${Y(y).toFixed(1)}`);
    }
    return pts.join("");
  });
  const dotY = $derived(yAt(p, time));
  /** The mover always sits where the curve says at `time`: the scrub drives it, Play only animates time. */
  const moverAt = $derived(fromSide + (1 - 2 * fromSide) * dotY);

  function play() {
    if (playing) return;
    const total = dur * (slow ? 10 : 1);
    // After a full run the mover rests at the far side: the next run starts
    // there. Time goes back to 0 in the same tick as the flip, or the mover
    // drew one frame at the wrong end.
    if (time >= 0.999) {
      fromSide = 1 - fromSide;
      time = 0;
    }
    if (reduced) {
      time = 1;
      return;
    }
    playing = true;
    const t0 = performance.now();
    const step = (now: number) => {
      time = Math.min(1, (now - t0) / total);
      if (time < 1) requestAnimationFrame(step);
      else playing = false;
    };
    requestAnimationFrame(step);
  }
  /** × 10 slow motion for the gestures: the kit's own duration tokens, scaled in that scope. */
  const slowVars = $derived(slow ? DURS.map((x) => `${x.token}: ${(ms[x.token] ?? 0) * 10}ms`).join("; ") : "");
  let pressed = $state(false);
  const curveLabel = (tok: string) => tok.replace(/^--ease-/, "");
  const durLabel = (tok: string) => tok.replace(/^--dur-/, "");
  /** One row that scrolls, never wraps; 44 px on a coarse pointer (19 px tall and on two rows). */
  const seg =
    "shrink-0 flex-nowrap max-w-none w-max [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:[&_[role=radio]]:h-full";
</script>

<Chapter slug="motion" title={t("f.motion")} lede={t("motion.lede", { d: DURS.length, c: CURVES.length })} doctrine={t("motion.doctrine")}>
  <Movement id="motion-curve" title={t("motion.curve")} wide>
    {#snippet prose()}
      <p><Prose text={t("motion.curve.note")} /></p>
      <p><code class="sc-mono text-body whitespace-nowrap">{curveTok}</code> · <code class="sc-mono text-body whitespace-nowrap">cubic-bezier({p.join(", ")})</code></p>
      <p><code class="sc-mono text-body whitespace-nowrap">{durTok} · {num(dur, 0)} ms</code></p>
    {/snippet}
    <!-- Two columns from a 42rem card, where the controls get the 21rem the
         five durations need side by side; the plot gives way first (at 1024 to 1280 a 208 px controls column scrolled "slow" and "overlay" out of view). Narrower, one column, the duration row scrolling only
         as a phone's last resort. -->
    <div class="grid grid-cols-1 gap-5 rounded-2xl border border-(--sc-chrome-edge) bg-card p-5 @[42rem]:grid-cols-[minmax(13rem,20rem)_minmax(21rem,1fr)] @[42rem]:items-start @3xl:p-6" data-motion>
      <figure class="m-0 flex w-full max-w-[22rem] flex-col gap-1" data-motion-figure>
        <svg viewBox="0 0 {W} {H}" class="h-auto w-full" role="img" aria-label="{curveTok}, cubic-bezier({p.join(', ')}), {num(dur, 0)} ms">
          <rect x={PAD} y={Y(1)} width={W - 2 * PAD} height={Y(0) - Y(1)} fill="none" stroke="var(--sc-grid-line)" />
          <line x1={X(0)} y1={Y(0)} x2={X(p[0])} y2={Y(p[1])} stroke="var(--ink-300)" stroke-dasharray="3 3" />
          <line x1={X(1)} y1={Y(1)} x2={X(p[2])} y2={Y(p[3])} stroke="var(--ink-300)" stroke-dasharray="3 3" />
          <path d={pathD} fill="none" stroke="var(--ink-900)" stroke-width="2.25" />
          <line x1={X(time)} x2={X(time)} y1={Y(0)} y2={Y(dotY)} stroke="var(--sc-measure)" stroke-width="1" />
          <circle cx={X(time)} cy={Y(dotY)} r="5" fill="var(--sc-measure)" />
        </svg>
        <!-- Axis labels in HTML: SVG text scales with the viewBox and fell to 10 px. -->
        <figcaption class="sc-num flex justify-between px-[9%] text-meta text-ink-500" aria-hidden="true"><span>0</span><span>{t("unit.ms", { n: num(dur * (slow ? 10 : 1), 0) })}</span></figcaption>
      </figure>
      <div class="flex min-w-0 flex-col gap-4" data-chrome>
        <div class="flex flex-col gap-1.5">
          <span class="text-meta font-medium text-ink-700" id="motion-curve-label">{t("motion.pick.curve")}</span>
          <SegmentedControl size="row" class={seg} aria-labelledby="motion-curve-label" value={curveTok} onValueChange={(v) => (curveTok = v)} options={CURVES.map((c) => ({ value: c.token, label: curveLabel(c.token) }))} />
          <span class="text-meta text-ink-500">{t(CURVES.find((c) => c.token === curveTok)?.use ?? "motion.use.out")}</span>
        </div>
        <div class="flex flex-col gap-1.5">
          <span class="text-meta font-medium text-ink-700" id="motion-dur-label">{t("motion.pick.dur")}</span>
          <div class="sc-scroll-x -mx-1 px-1 pb-1"><SegmentedControl size="row" class={seg} aria-labelledby="motion-dur-label" value={durTok} onValueChange={(v) => (durTok = v)} options={DURS.map((d) => ({ value: d.token, label: durLabel(d.token) }))} /></div>
          <span class="text-meta text-ink-500">{t(DURS.find((d) => d.token === durTok)?.use ?? "motion.use.fast")}</span>
        </div>
        <div class="flex flex-col gap-1.5">
          <span class="flex justify-between text-body"><span class="font-medium text-ink-900" id="motion-scrub-label">{t("motion.scrub")}</span><span class="sc-num sc-mono text-ink-500" aria-hidden="true">{Math.round(time * 100)}&nbsp;%</span></span>
          <!-- Named by its label alone; the value is the slider's own (the name read "Time 50 %"). -->
          <input type="range" min="0" max="1" step="0.01" bind:value={time} aria-labelledby="motion-scrub-label" aria-valuetext="{Math.round(time * 100)}&nbsp;%" class="h-6 w-full accent-ink-900" />
        </div>
        <div class="relative h-14 rounded-control bg-(--sc-chrome-sunk)" aria-hidden="true">
          <span class="absolute top-1/2 size-9 -translate-y-1/2 rounded-inner bg-ink-900 shadow-(--elev-1-drop)" style:left="calc({moverAt} * (100% - 3rem) + 0.375rem)"></span>
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onclick={play} class="sc-cta inline-flex min-h-10 items-center gap-2 rounded-lg bg-ink-900 px-4 text-body font-semibold text-background hover:bg-ink-700 [@media(pointer:coarse)]:min-h-11">
            <Play class="size-4" aria-hidden="true" />{t("motion.play")}
          </button>
          <InkSwitch bind:checked={slow} label={t("motion.slow")} />
          <InkSwitch bind:checked={simulate} label={t("motion.simulate")} />
        </div>
      </div>
    </div>
  </Movement>

  <Movement id="motion-sheets" title={t("motion.sheets")} wide>
    {#snippet prose()}
      <p><Prose text={t("motion.sheets.p1")} /></p>
      <p>{t("motion.sheets.p2")}</p>
      <!-- One pair per row, the value beside its tokens where they fit and
           under them where they do not (63 px past the column at 1024). -->
      <dl class="flex flex-col gap-1.5 text-meta leading-5">
        {#each [["--ease-spring", "--dur-overlay", 380], ["--ease-exit", "--dur-fast", 150]] as [ease, d, fb] (ease)}
          <div class="flex flex-wrap items-baseline gap-x-3">
            <dt class="sc-mono flex flex-wrap gap-x-1.5 text-ink-900"><code class="whitespace-nowrap">{ease}</code><code class="whitespace-nowrap"><span aria-hidden="true">·&nbsp;</span>{d}</code></dt>
            <dd class="m-0"><code class="sc-mono whitespace-nowrap text-ink-500">{num(ms[d as string] ?? (fb as number), 0)}&nbsp;ms</code></dd>
          </div>
        {/each}
      </dl>
    {/snippet}
    <SheetCurves {reduced} />
  </Movement>

  <Movement id="motion-gestures" title={t("motion.gestures")} wide>
    {#snippet prose()}<p class="text-pretty"><Prose text={t("motion.gestures.lede")} /></p>{/snippet}
    <div class="grid grid-cols-1 gap-3 @3xl:grid-cols-3" style={slowVars}>
      <figure class="m-0 flex flex-col overflow-hidden rounded-2xl border border-(--sc-chrome-edge) bg-card">
        <!-- Rest and hover side by side (the hover is the kit's own :hover
             rule, forced), so touch, keyboard and a still page see the shift. -->
        <div class="sc-ground-wash flex h-40 items-center justify-center gap-4 px-3" data-specimen="gesture-duo" lang="de">
          {#each ["rest", "hover"] as st (st)}
            <div class="flex flex-col items-center gap-2">
              <div data-force-state={st === "hover" ? "hover" : undefined} inert={st === "hover" ? true : undefined}><Button size="md" class="whitespace-nowrap"><Check class="size-4" />Freigeben</Button></div>
              <span class="sc-mono text-micro text-ink-700" lang={ui.lang}>{t(st === "hover" ? "motion.state.hover" : "motion.state.rest")}</span>
            </div>
          {/each}
        </div>
        <figcaption class="border-t border-(--sc-chrome-edge) px-4 py-3"><span class="block text-body font-semibold text-ink-900">{t("motion.duo")} <span class="font-normal text-ink-500">· <span lang="de" class="sc-mono text-meta">DUO</span></span></span><span class="text-body leading-5 text-ink-700"><Prose text={t("motion.duo.note")} /></span></figcaption>
      </figure>
      <figure class="m-0 flex flex-col overflow-hidden rounded-2xl border border-(--sc-chrome-edge) bg-card">
        <div class="sc-ground-wash flex h-40 items-center justify-center gap-4 px-3" data-specimen="gesture-press" lang="de">
          <div class="flex flex-col items-center gap-2">
            <div data-force-state={pressed ? "pressed" : undefined}>
              <Button
                size="md"
                class="whitespace-nowrap"
                onpointerdown={() => (pressed = true)}
                onpointerup={() => (pressed = false)}
                onpointerleave={() => (pressed = false)}
                onkeydown={(e: KeyboardEvent) => {
                  if (e.key === " " || e.key === "Enter") pressed = true;
                }}
                onkeyup={() => (pressed = false)}
                onblur={() => (pressed = false)}>Buchen</Button
              >
            </div>
            <span class="sc-mono text-micro text-ink-700" lang={ui.lang}>{t("motion.state.rest")}</span>
          </div>
          <div class="flex flex-col items-center gap-2">
            <div data-force-state="pressed" inert><Button size="md" class="whitespace-nowrap">Buchen</Button></div>
            <span class="sc-mono text-micro text-ink-700" lang={ui.lang}>{t("motion.state.pressed")}</span>
          </div>
        </div>
        <figcaption class="border-t border-(--sc-chrome-edge) px-4 py-3"><span class="block text-body font-semibold text-ink-900">{t("motion.aufsetzen")} <span class="font-normal text-ink-500">· <span lang="de" class="sc-mono text-meta">AUFSETZEN</span></span></span><span class="text-body leading-5 text-ink-700">{t("motion.aufsetzen.note")}</span></figcaption>
      </figure>
      <figure class="m-0 flex flex-col overflow-hidden rounded-2xl border border-(--sc-chrome-edge) bg-card">
        <div class="sc-ground-wash grid h-40 place-items-center px-3" data-specimen="gesture-plakette" lang="de">
          <FilterChips paramName="motion" active={page.url.searchParams.get("motion") ?? "offen"} ariaLabel="Status" options={[{ value: "offen", label: "Offen", count: 3 }, { value: "bezahlt", label: "Bezahlt", count: 17 }]} />
        </div>
        <figcaption class="border-t border-(--sc-chrome-edge) px-4 py-3"><span class="block text-body font-semibold text-ink-900">{t("motion.plakette")} <span class="font-normal text-ink-500">· <span lang="de" class="sc-mono text-meta">PLAKETTE</span></span></span><span class="text-body leading-5 text-ink-700">{t("motion.plakette.note")}</span></figcaption>
      </figure>
    </div>
  </Movement>
</Chapter>
