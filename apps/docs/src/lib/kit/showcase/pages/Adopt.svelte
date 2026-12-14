<!-- Adopt and theme Aurora: the page a second app reads first. A
     quick start a newcomer can follow, one command or file per numbered
     step, with published entry points only (no monorepo paths): install,
     import the CSS, set the theme, render a first component. Then how a
     brand file overrides the look (the override surface, resolved live under
     every shipped brand), what a brand never touches, and where density
     fits. The install line is derived from packages/*/package.json at build
     time (install.ts); until the first npm release the page says
     plainly that the packages are not published yet. -->
<script lang="ts">
  import Snippet from "../stage/Snippet.svelte";
  import Prose from "../shell/Prose.svelte";
  import CodeText from "../../handbuch/CodeText.svelte";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import LayerBadge from "../shell/LayerBadge.svelte";
  import AuroraMark from "../shell/AuroraMark.svelte";
  import { Button } from "../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  import { t, brandName } from "../i18n/strings";
  import { ui, BRANDS, HAS_BRANDS, type Brand } from "../route.svelte";
  import { INTERNAL } from "../public";
  import { ALIAS, PACKAGES, installCommand, peersCommand, releaseAssetInstall } from "../install";

  const CORE_PATHS = [
    "packages/tokens/src/lib/aurora.css",
    "packages/svelte/src/lib/styles/*.css",
    "packages/svelte/src/lib/components/ui/**",
    "src/lib/components/layout/**",
    "src/lib/components/charts/_shared/**",
    "packages/svelte/src/lib/motion/**",
    "packages/svelte/src/lib/actions/**",
    "packages/svelte/src/lib/a11y/**",
  ];
  const PRODUCT_PATHS = [
    "src/lib/components/{admin,auslagen,public,portal,forms}/**",
    "src/lib/components/charts/<chart>/** (the catalogue charts)",
    "packages/svelte/src/lib/locales/de (the German packs)",
    "the reference app's domain and server code",
  ];
  /** Where the packages come from: no packages known (a unit test) reads as the workspace. */
  const channel = PACKAGES?.channel ?? "workspace";
  /** The four steps: each one command or one file, published entry points only. */
  const STEPS = [
    {
      key: "adopt.step.install",
      code: !PACKAGES ? "" : channel === "release-assets" ? releaseAssetInstall(PACKAGES) : installCommand(PACKAGES),
      label: channel === "release-assets" ? "package.json" : "terminal",
    },
    {
      key: "adopt.step.css",
      code: [`/* app.css: Aurora first, it fixes the cascade layers */`, `@import "${ALIAS.svelte}/css";`, `@import "${ALIAS.svelte}/fonts.css"; /* optional: the self-hosted Inter */`, `@import "tailwindcss";`].join("\n"),
      label: "src/app.css",
    },
    { key: "adopt.step.theme", code: [`<!-- Light -->`, `<html lang="de" data-theme="aurora">`, `<!-- Dark: the same, with class="dark" -->`, `<html lang="de" data-theme="aurora" class="dark">`].join("\n"), label: "src/app.html" },
    {
      key: "adopt.step.first",
      code: [`<script lang="ts">`, `  import { Button } from "${ALIAS.svelte}/button";`, `</` + `script>`, ``, `<Button size="cta">Beitrag buchen</Button>`].join("\n"),
      label: "+page.svelte",
    },
  ] as const;
  const BRAND_FILE = `[data-aurora-brand="yours"] {
  --au-identity: #3d5bd6;
  --au-primary-fill: #3350c4;
  --au-primary-text: light-dark(#2f4bbb, #9db0ff);
  --au-ink-1: light-dark(#18181b, #f4f4f5);
  /* … the slots you change, custom properties only; a colour that
     differs in Dark is written once, as light-dark(light, dark) */
}`;

  type Tok = { name: string; kind: "fill" | "paint" | "shadow" | "radius" };
  const GROUPS: { key: "adopt.group.neutrals" | "adopt.group.accent" | "adopt.group.surfaces" | "adopt.group.duo" | "adopt.group.depth"; tokens: Tok[] }[] = [
    {
      key: "adopt.group.neutrals",
      tokens: [
        { name: "--ink-900", kind: "fill" },
        { name: "--ink-700", kind: "fill" },
        { name: "--ink-500", kind: "fill" },
        { name: "--ink-300", kind: "fill" },
        { name: "--secondary", kind: "fill" },
        { name: "--border", kind: "fill" },
      ],
    },
    {
      key: "adopt.group.accent",
      tokens: [
        { name: "--primary", kind: "fill" },
        { name: "--primary-strong", kind: "fill" },
        { name: "--primary-text", kind: "fill" },
        { name: "--selection", kind: "fill" },
      ],
    },
    {
      key: "adopt.group.surfaces",
      tokens: [
        { name: "--gradient-brand", kind: "paint" },
        { name: "--bg-wash", kind: "paint" },
      ],
    },
    {
      key: "adopt.group.duo",
      tokens: [
        { name: "--c-duo", kind: "paint" },
        { name: "--c-plum", kind: "fill" },
        { name: "--pill-fill-on", kind: "paint" },
      ],
    },
    {
      key: "adopt.group.depth",
      tokens: [
        { name: "--elev-1-drop", kind: "shadow" },
        { name: "--radius", kind: "radius" },
      ],
    },
  ];
  const brandLabel = (b: Brand) => brandName(b);
  const ALL_LEAKS = ["adopt.leak.font", "adopt.leak.radius", "adopt.leak.derive", "adopt.leak.motion"] as const;
  /** Public keeps the two limits that hold by design; the other two are the maintainers' open items (issue aurora#14). */
  const LEAKS = INTERNAL ? ALL_LEAKS : ([ALL_LEAKS[0], ALL_LEAKS[3]] as const);
  /** Where the four are tracked: one issue, one item each (the cards named nothing a reader could follow). */
  const LEAKS_ISSUE = { n: 14, href: "https://github.com/griase94/aurora/issues/14" };
  const h2 = "text-title leading-7 font-semibold tracking-[-0.018em] text-ink-900";
</script>

<article class="flex flex-col gap-14" data-page="adopt">
  <header class="sc-field flex max-w-3xl flex-col gap-4">
    <p class="flex flex-wrap items-center gap-3 text-body font-medium text-ink-500">
      <span class="grid size-9 place-items-center rounded-xl bg-card text-ink-900 shadow-(--elev-1-drop) ring-1 ring-(--sc-chrome-edge)"><AuroraMark size={22} /></span>
      <LayerBadge layer="core" /><LayerBadge layer="brand" />
    </p>
    <h1 class="sc-display text-[clamp(2.1rem,4.4vw,3.4rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-ink-900">{t("adopt.title")}</h1>
    <p class="sc-prose text-lead leading-7 text-ink-700">{t("adopt.lede")}</p>
  </header>

  <!-- 1 to 4: the quick start. A numbered list, because the order is the
       point; each step is one block to copy. -->
  <section aria-labelledby="adopt-install" class="flex flex-col gap-6" data-quick-start>
    <div class="flex max-w-3xl flex-col gap-3">
      <h2 id="adopt-install" class={h2}>{t("adopt.install")}</h2>
      {#if channel === "release-assets" && PACKAGES}
        <p class="sc-prose rounded-xl bg-(--sc-chrome-sunk) px-4 py-3 text-body leading-6 text-ink-700" data-release-assets>
          <Prose text={t("adopt.releaseAssets", { svelte: PACKAGES.svelte.name, tokens: PACKAGES.tokens.name, version: PACKAGES.svelte.version, repository: PACKAGES.repository })} />
        </p>
      {:else if channel === "workspace"}
        <p class="sc-prose rounded-xl bg-(--sc-chrome-sunk) px-4 py-3 text-body leading-6 text-ink-700" data-not-published>
          <Prose text={t("adopt.unpublished", { svelte: PACKAGES?.svelte.name ?? "", tokens: PACKAGES?.tokens.name ?? "" })} />
        </p>
      {/if}
    </div>
    <ol class="flex flex-col gap-8">
      {#each STEPS as step, i (step.key)}
        <li class="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 gap-y-3 lg:grid-cols-[2rem_minmax(0,0.62fr)_minmax(0,1.38fr)] lg:gap-x-8" data-step={i + 1}>
          <span class="sc-num grid size-8 place-items-center rounded-full bg-ink-900 text-body font-semibold text-(--sc-chrome-bg)" aria-hidden="true">{i + 1}</span>
          <div class="flex flex-col gap-1.5">
            <h3 class="text-title-s font-semibold tracking-[-0.01em] text-ink-900">{t(step.key)}</h3>
            <p class="sc-prose text-body leading-6 text-ink-700"><Prose text={t(step.key === "adopt.step.install" && channel === "release-assets" ? "adopt.step.install.release.note" : `${step.key}.note`, { svelte: ALIAS.svelte, tokens: ALIAS.tokens })} /></p>
          </div>
          <div class="col-start-2 flex min-w-0 flex-col gap-3 lg:col-start-3 lg:row-start-1">
            <Snippet code={step.code} label={step.label} />
            {#if step.key === "adopt.step.install" && channel === "release-assets" && PACKAGES && peersCommand(PACKAGES)}
              <Snippet code={peersCommand(PACKAGES)} label="terminal" />
            {/if}
            {#if step.key === "adopt.step.first"}
              <!-- The step's result, live: the real kit Button. -->
              <div class="sc-ground-neutral flex items-center justify-center rounded-2xl px-6 py-8 ring-1 ring-(--sc-chrome-edge)" lang="de" data-specimen="adopt-first">
                <Button size="cta">Beitrag buchen</Button>
              </div>
            {/if}
          </div>
        </li>
      {/each}
    </ol>
    {#if INTERNAL}
      <!-- Maintainer view: where the core lives in this monorepo. -->
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2" data-adopt-paths>
        <div class="rounded-2xl border border-(--sc-chrome-edge) bg-card p-4">
          <p class="mb-2 flex items-center justify-between gap-2 text-body font-semibold text-ink-900">{t("adopt.paths")}<LayerBadge layer="core" compact /></p>
          <ul class="flex flex-col gap-1">{#each CORE_PATHS as p (p)}<li><code class="sc-mono text-meta text-ink-700"><CodeText text={p} /></code></li>{/each}</ul>
        </div>
        <div class="rounded-2xl border border-(--sc-chrome-edge) bg-card p-4">
          <p class="mb-2 flex items-center justify-between gap-2 text-body font-semibold text-ink-900">{t("adopt.skip")}<LayerBadge layer="product" compact /></p>
          <ul class="flex flex-col gap-1">{#each PRODUCT_PATHS as p (p)}<li><code class="sc-mono text-meta text-ink-700"><CodeText text={p} /></code></li>{/each}</ul>
        </div>
      </div>
    {/if}
  </section>

  <section aria-labelledby="adopt-brand" class="grid grid-cols-1 gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)]">
    <div class="flex flex-col gap-3 lg:sticky lg:top-24 lg:self-start">
      <h2 id="adopt-brand" class={h2}>{t("adopt.brand")}</h2>
      <p class="sc-prose text-lead leading-7 text-ink-700"><Prose text={t(HAS_BRANDS ? "adopt.brand.note" : "adopt.brand.note.one")} /></p>
    </div>
    <!-- A table that grows with the brand count: one brand fits a phone, and
         a scroll it needs must take focus (axe scrollable-region-focusable). -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="relative min-w-0 overflow-x-auto rounded-2xl border border-(--sc-chrome-edge) bg-card" data-override-surface tabindex="0" role="region" aria-label={t("adopt.brand.surface")}>
      <table class="w-full table-fixed border-collapse text-left text-body {BRANDS.length > 1 ? 'min-w-[26rem]' : ''}">
        <thead>
          <tr class="border-b border-(--sc-chrome-edge)">
            <th class="w-[55%] px-4 py-2.5 text-meta font-semibold text-ink-500 sm:w-[11rem]"><span class="sc-sr">{t("density.col.token")}</span></th>
            {#each BRANDS as b (b)}
              <th class="px-3 py-2.5 text-meta font-semibold {ui.brand === b ? 'text-ink-900' : 'text-ink-500'}">{brandLabel(b)}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each GROUPS as g (g.key)}
            <tr><th colspan={BRANDS.length + 1} class="bg-(--sc-chrome-sunk) px-4 py-1.5 text-meta font-semibold text-ink-700">{t(g.key)}</th></tr>
            {#each g.tokens as tok (tok.name)}
              <tr class="border-b border-(--sc-chrome-edge) last:border-b-0">
                <td class="px-4 py-2"><code class="sc-mono text-meta text-ink-700">{tok.name}</code></td>
                {#each BRANDS as b (b)}
                  <td class="px-3 py-2">
                    <span
                      data-theme="aurora"
                      data-brand={b}
                      class="{ui.theme === 'night' ? 'dark' : ''} block h-8 {tok.kind === 'radius' ? 'w-12' : 'w-full'} min-w-12 rounded-lg ring-1 ring-(--sc-chrome-edge) {tok.kind === 'shadow' ? 'bg-card outline outline-1 outline-offset-2 outline-(color:--sc-chrome-edge)' : ''}"
                      style:background={tok.kind === "fill" || tok.kind === "paint" ? `var(${tok.name})` : undefined}
                      style:box-shadow={tok.kind === "shadow" ? `var(${tok.name})` : undefined}
                      style:border-radius={tok.kind === "radius" ? `calc(var(--radius) * 1.4)` : undefined}
                      style:background-color={tok.kind === "radius" ? "var(--primary-strong)" : undefined}
                      data-swatch={tok.name}
                    ></span>
                  </td>
                {/each}
              </tr>
            {/each}
          {/each}
        </tbody>
      </table>
    </div>
    <!-- The template takes the full row with a Copy button (a 330 px column showed 280 of its 487 px, cut mid-token). -->
    <div class="lg:col-span-2" data-adopt-brand-file>
      <Snippet code={BRAND_FILE} label="lib/themes/brands/yours.css" />
    </div>
  </section>

  <section aria-labelledby="adopt-never" class="grid grid-cols-1 gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)]">
    <h2 id="adopt-never" class={h2}>{t("adopt.never")}</h2>
    <p class="sc-prose flex flex-col gap-3 text-lead leading-7 text-ink-700"><span><LayerBadge layer="product" /></span><span><Prose text={t("adopt.never.note")} /></span></p>
  </section>

  <section aria-labelledby="adopt-density" class="grid grid-cols-1 gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)]">
    <h2 id="adopt-density" class={h2}>{t("adopt.density")}</h2>
    <div class="flex flex-col gap-3">
      <!-- The density axis is decided, not shipped: no kit CSS reads it yet. -->
      {#if INTERNAL}<p><span class="inline-flex rounded-full border border-(--sc-chrome-edge) px-2 py-0.5 text-meta font-semibold text-ink-700" data-proposal="density-axis" data-proposed>{t("f.proposedPlain")}</span></p>{/if}
      <p class="sc-prose text-lead leading-7 text-ink-700"><Prose text={t("adopt.density.note")} /></p>
      <a href="#/f/density" class="inline-flex min-h-11 items-center gap-1.5 self-start text-lead font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900"
        >{t("adopt.density.more")}<ArrowRight class="size-4" aria-hidden="true" /></a
      >
    </div>
  </section>

  <section aria-labelledby="adopt-leaks" class="grid grid-cols-1 gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)]">
    <div class="flex flex-col gap-3">
      <h2 id="adopt-leaks" class={h2}>{t("adopt.leaks")}</h2>
      <p class="sc-prose text-lead leading-7 text-ink-700">{t(INTERNAL ? "adopt.leaks.note" : "adopt.leaks.note.public")}</p>
    </div>
    <ul class="flex flex-col gap-2">
      {#each LEAKS as k (k)}
        <li class="flex flex-col gap-1.5 rounded-xl bg-(--sc-chrome-sunk) px-4 py-3 text-body leading-6 text-ink-700">
          <span><Prose text={t(k)} /></span>
          {#if INTERNAL}<a class="sc-num inline-flex min-h-6 w-fit items-center gap-1 text-meta text-ink-500 underline decoration-ink-300 underline-offset-4 hover:text-ink-900 [@media(pointer:coarse)]:min-h-11" href={LEAKS_ISSUE.href} target="_blank" rel="noopener" data-leak-issue
            >{t("adopt.leak.issue", { n: LEAKS_ISSUE.n, i: ALL_LEAKS.indexOf(k) + 1 })}<ArrowUpRight class="size-3.5" aria-hidden="true" /></a
          >{/if}
        </li>
      {/each}
    </ul>
  </section>
</article>
