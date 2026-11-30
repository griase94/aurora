<!-- The component page. FIXED ORDER, tested by kit-showcase-template.test.ts:
     header · stage · usage · variants × states · demos · rules ·
     accessibility · then, in the internal build, known gaps · props
     reference (last, never first) · provenance; in the public build one
     "API & usage" section that links to the Handbook (the Atlas is the showroom, the Handbook the reference; no props or history
     chapter on both sides).

     The first screen is the component: the header is a title, one line of
     purpose and one quiet line of facts; source, import and guards fold into
     a Details disclosure. A section an entry has nothing for stays in its
     place as one collapsed line, unnumbered, never a heading over "n/a". -->
<script lang="ts">
  import CodeText from "../../handbuch/CodeText.svelte";
  import { keyChip } from "../stage/keys";
  import type { ShowcaseEntry, PropRow } from "../contract";
  import { importLine, snippetFor } from "../contract";
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Check from "@lucide/svelte/icons/check";
  import X from "@lucide/svelte/icons/x";
  import Stage from "../stage/Stage.svelte";
  import Snippet from "../stage/Snippet.svelte";
  import Matrix from "../stage/Matrix.svelte";
  import StatusBadge from "../shell/StatusBadge.svelte";
  import CopyChip from "../shell/CopyChip.svelte";
  import SectionHead from "./SectionHead.svelte";
  import NaRow from "./NaRow.svelte";
  import Note from "./Note.svelte";
  import { ui, setQuery } from "../route.svelte";
  import { t, L, day } from "../i18n/strings";
  import { GROUPS } from "../groups";
  import { statusFor, handbookUrl, INDEX_BY_ID, type IndexItem } from "../meta";
  import { historyFor, historyEarlier, historyUnavailable, usageFor } from "../maintainer";
  import { API } from "../api";
  import { argsFromQuery, queryValue } from "../args";
  import { langOf } from "../lang-of";
  import MarkIcon from "../shell/MarkIcon.svelte";
  import Inline from "../shell/Inline.svelte";
  import { keepUnits } from "../shell/units";
  import { onMount } from "svelte";
  import { INTERNAL, PUBLIC, inPackage } from "../public";
  import OnThisPage from "./OnThisPage.svelte";

  let { entry, part }: { entry: ShowcaseEntry; part?: IndexItem } = $props();

  /** The Demos section (a part drawn only in a demo is found there). */
  const DEMOS = "[data-section=demos]";

  /**
   * A part's route (#/c/sort-button) opens its whole's page: the stage comes
   * into view and the part is outlined for a second, on the page or inside
   * the stage's frame (it opened at the top with no mark on the part).
   */
  onMount(() => {
    if (!part) return;
    // A part drawn only in another state: open the stage in that state, in
    // the URL like any control the reader sets (so it can be changed back).
    for (const [k, v] of Object.entries(entry.partArgs?.[part.id] ?? {}))
      if (ui.query[k] === undefined && v !== undefined) setArg(k, v as string | number | boolean);
    const sel = entry.partSelectors?.[part.id] ?? `[data-slot="${part.id}"]`;
    let tries = 0;
    const find = (): HTMLElement | null => {
      const stage = document.querySelector<HTMLElement>("[data-stage-canvas]");
      const here = stage?.querySelector<HTMLElement>(`[data-specimen]:not([inert] *) :is(${sel})`);
      if (here) return here;
      for (const f of stage?.querySelectorAll("iframe") ?? []) {
        const el = f.contentDocument?.querySelector<HTMLElement>(sel);
        if (el) return el;
      }
      // A part drawn only in a demo (HeroPair under AmountField): there.
      return document.querySelector<HTMLElement>(`${DEMOS} [data-specimen]:not([inert] *) :is(${sel})`);
    };
    // The page moves once: to the part's note and stage as soon as the part is
    // found, or after 3 s without it, so a slow frame never scrolls the page
    // under the reader later. The outline keeps looking for up to 15 s: a
    // framed whole (ListHead at 768) can take seconds to render its part on a
    // busy machine.
    let moved = false;
    const move = (el: HTMLElement | null) => {
      moved = true;
      const inDemo = !!el?.closest(DEMOS);
      // The part's note leads, the stage under it: scrolled to the stage,
      // the note that says what is outlined sat above the fold.
      // Where the note already sits in the page's first half from the top
      // (a phone: h1, lede, note), the page stays at its top: scrolled to the
      // note, the h1 hung half under the top bar (polish).
      const note = document.querySelector<HTMLElement>("[data-part-note]");
      const noteBottom = note ? note.getBoundingClientRect().bottom + window.scrollY : Infinity;
      if (!inDemo && noteBottom < window.innerHeight * 0.5) window.scrollTo({ top: 0, behavior: ui.reduced ? "auto" : "smooth" });
      else (inDemo ? el : (note ?? document.querySelector("[data-section=stage]")))?.scrollIntoView({ block: inDemo ? "center" : "start", behavior: ui.reduced ? "auto" : "smooth" });
    };
    const go = () => {
      const el = find();
      if (!el) {
        if (!moved && tries >= 20) move(null);
        if (tries++ < 100) setTimeout(go, 150);
        return;
      }
      // Found after the page already moved: only a part in a demo, below the
      // stage the page moved to, needs a second move.
      if (!moved || el.closest(DEMOS)) move(el);
      // A framed whole can draw its part twice: the frame renders, then
      // re-renders once the page has posted it the route, and the first
      // element (outlined) left the document 130 ms later, so the outline
      // only flashed. Follow the part to its new element until it has worn
      // the outline for its 1.4 s.
      const mark = (at: HTMLElement) => {
        at.setAttribute("data-part-found", "");
        at.style.setProperty("outline", "2px solid var(--sc-measure, #1d5fd6)");
        at.style.setProperty("outline-offset", "3px");
      };
      let cur = el;
      const foundAt = Date.now();
      let markedAt = foundAt;
      mark(cur);
      const keep = () => {
        if (!cur.isConnected) {
          const next = find();
          if (next) {
            cur = next;
            mark(cur);
            markedAt = Date.now();
          } else if (Date.now() - foundAt < 5000) return void setTimeout(keep, 100);
        }
        if (Date.now() - markedAt < 1400) return void setTimeout(keep, 100);
        cur.style.removeProperty("outline");
        cur.style.removeProperty("outline-offset");
      };
      setTimeout(keep, 100);
    };
    setTimeout(go, 300);
  });

  const args = $derived(argsFromQuery(entry, ui.query));
  const status = $derived(statusFor(entry.source, true));
  const group = $derived(GROUPS.find((g) => g.id === entry.group));
  const history = $derived(historyFor(entry.source).slice(0, 6));
  const earlier = $derived(historyEarlier(entry.source) + Math.max(0, historyFor(entry.source).length - 6));
  const callers = $derived(usageFor(entry.source));
  const hb = $derived(handbookUrl(entry.source, entry.handbook));
  /**
   * A component with no Handbook page of its own that links to its folder's
   * shared page: the line says whose page it is, and the link names it
   * ("no Handbook page yet" beside "Open in Handbook").
   */
  const sharedHb = $derived.by(() => {
    if (!hb || status.kind !== "noStory") return "";
    const dir = entry.source.split("/").slice(-2, -1)[0] ?? "";
    return dir.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase());
  });
  const metaReason = $derived(sharedHb ? status.reason.replace(t("status.reason.noStory"), t("status.reason.shared", { page: sharedHb })) : status.reason);
  const gaps = $derived([
    ...(entry.a11y?.gaps ?? []).map((g) => ({ date: g.date, what: L(g.what), ticket: g.ticket ?? "" })),
  ]);
  /** The page's own outline for "On this page": the sections it renders, in order. */
  const outline = $derived(
    [
      { id: "sec-stage", label: t("cp.stage") },
      { id: "sec-usage", label: t("cp.usage") },
      entry.matrix && { id: "sec-matrix", label: t("cp.matrix") },
      entry.demos?.length && { id: "sec-demos", label: t("cp.demos") },
      entry.rules?.length && { id: "sec-rules", label: t("cp.rules") },
      { id: "sec-a11y", label: t("cp.a11y") },
      ...(INTERNAL
        ? [gaps.length && { id: "sec-gaps", label: t("cp.a11y.gaps") }, { id: "sec-props", label: t("cp.props") }, { id: "sec-prov", label: t("cp.provenance") }]
        : [hb && { id: "sec-api", label: t("cp.api") }]),
    ].filter((x): x is { id: string; label: string } => !!x),
  );
  /** A product-layer component in the public build: nothing to import, so no import chip and no import line. */
  const product = $derived(PUBLIC && !inPackage(entry.source, entry.importFrom));
  const code = $derived(
    product
      ? snippetFor(entry, args)
          .replace(/^[ \t]*import [^\n]*from "\$lib\/[^"\n]*";\n/gm, "")
          .replace(/<script lang="ts">\n\s*<\/script>\n\n/, "")
      : snippetFor(entry, args),
  );
  const sum = $derived(L(entry.summary));
  /** The purpose split after its first sentence (not after "e.g." or a single letter). */
  const cut = $derived(/^(.+?(?<!\b[A-Za-z]|\be\.g|\bi\.e)[.!?])\s+(\S[\s\S]*)$/.exec(sum));

  /**
   * The props table is read from the component's own $props() type (kit:gen's
   * parser at build time); the entry only adds notes by name. A prop the entry claims
   * that the type does not have fails kit-showcase-props.test.ts.
   */
  function rowsOf(source: string) {
    const api = API[source]?.props ?? [];
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- rebuilt inside the derived, never mutated after
    const notes = new Map<string, PropRow>();
    for (const p of entry.props ?? []) for (const n of p.name.split(/\s*\/\s*/)) notes.set(n, p);
    const first = (s?: string) => (s ? (/^(.+?(?<!\b[A-Za-z])[.!?])(\s|$)/.exec(s.replace(/\s+/g, " "))?.[1] ?? s.replace(/\s+/g, " ")) : "");
    return api
      .filter((p) => p.name !== "ref")
      .map((p) => {
        const n = notes.get(p.name);
        // No note in the source: a literal union still says what it takes;
        // otherwise the cell says nothing with a dash, never a blank.
        const own = n?.note ? L(n.note) : first(p.description);
        // "One of" only for a union of literals: `"file" | InputType` is wider
        // than its one literal (Input's type read "One of file.").
        const literalOnly = p.values?.length && splitUnion(p.type).every((m) => /^(["'`]).*\1$|^(true|false|null|undefined|-?\d+(\.\d+)?)$/.test(m));
        const note = own || conventionalNote(p.name) || (literalOnly ? t("cp.props.oneOf", { list: p.values!.map((v) => `\`${v}\``).join(", ") }) : "");
        return { name: p.name, type: p.type, required: !p.optional, bindable: !!p.bindable, default: p.default, note, noteLang: n?.note || !own ? undefined : langOf(note) };
      })
      .sort((a, b) => Number(b.required) - Number(a.required));
  }
  const apiRows = $derived(rowsOf(entry.source));
  /** A type split at its top-level `|` (not inside brackets or a function's parameters). */
  function splitUnion(type: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let cur = "";
    for (const ch of type) {
      if ("([{<".includes(ch)) depth++;
      // The `>` of an arrow `=>` closes nothing.
      else if (")]}>".includes(ch) && !(ch === ">" && cur.endsWith("="))) depth--;
      if (ch === "|" && depth === 0) {
        out.push(cur.trim());
        cur = "";
      } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  /** The props every kit component shares the meaning of: one note each, so the table never prints a bare dash for them. */
  function conventionalNote(name: string): string {
    if (name === "class") return t("cp.props.conv.class");
    if (name === "data-testid" || name === "testId") return t("cp.props.conv.testid");
    if (name === "id") return t("cp.props.conv.id");
    if (name === "children") return t("cp.props.conv.children");
    if (name === "disabled") return t("cp.props.conv.disabled");
    if (name === "required") return t("cp.props.conv.required");
    if (name === "placeholder") return t("cp.props.conv.placeholder");
    if (name === "name") return t("cp.props.conv.name");
    if (/^aria-/.test(name)) return t("cp.props.conv.aria", { name });
    if (/^on[A-Z]/.test(name)) return t("cp.props.conv.on", { what: name.slice(2).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase() });
    return "";
  }
  /**
   * The role line: a real ARIA role (or "none") as code, the rest as prose
   * with its `code` spans set ("an", "the" and "plain" were set as roles).
   */
  const ARIA_ROLES = new Set("alert alertdialog application article banner button cell checkbox columnheader combobox complementary contentinfo definition dialog document feed figure form generic grid gridcell group heading img link list listbox listitem log main marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status switch tab table tablist tabpanel term textbox timer toolbar tooltip tree treegrid treeitem".split(" "));
  function roleLine(role: string): { role: string; rest: string } {
    const m = /^([a-z-]+)(.*)$/s.exec(role);
    return m && ARIA_ROLES.has(m[1]!) ? { role: m[1]!, rest: m[2]! } : { role: "", rest: role };
  }
  /**
   * A compound whose root only passes its primitive's props on (Dialog,
   * DropdownMenu): the parts in its folder that take props of their own,
   * each under its name, after one line naming what the root forwards
   * (the page said only "not on this page yet").
   */
  const partGroups = $derived.by(() => {
    if (apiRows.length || !entry.importNamespace) return [];
    const dir = entry.source.replace(/[^/]+$/, "");
    return Object.keys(API)
      .filter((src) => src.startsWith(dir) && src !== entry.source && !src.slice(dir.length).includes("/") && (API[src]?.props?.length ?? 0) > 0)
      .sort()
      .map((src) => {
        const base = entry.source.slice(dir.length).replace(/\.svelte$/, "");
        const stem = src.slice(dir.length).replace(/\.svelte$/, "").replace(`${base}-`, "");
        const part = stem.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join("");
        return { src, name: `${entry.importName}.${part || "Root"}`, rows: rowsOf(src), forwarded: API[src]?.forwards ?? false };
      });
  });

  /** The component passes every other attribute through to its element: one row says so. */
  const forwarded = $derived(API[entry.source]?.forwards ?? false);
  /** A component whose props are an element's attributes (Input): named, never "takes no props". */
  const attrsType = $derived(API[entry.source]?.propsType);


  function setArg(k: string, v: string | number | boolean) {
    setQuery({ [k]: queryValue(entry, k, v) });
  }
  function resetArgs() {
    const patch: Record<string, undefined> = {};
    for (const k of Object.keys(entry.controls ?? {})) patch[k] = undefined;
    setQuery(patch);
  }
  /** Each direct child of a pane (or of the article) takes a full row and
   *  may shrink; a pair of "not on this page yet" rows ([data-na]) shares one. */
  const PANE = "[&>:not([data-na])]:min-w-0 [&>:not([data-na])]:basis-full";
  const shortFile = (f: string) => f.replace(/^src\/lib\/components\//, "").replace(/^src\//, "");

  /**
   * A type split after its punctuation, so a long one wraps between its
   * parts: `import('./types.js').ListQueryContext` broke as "Conte xt" (polish).
   */
  function typeBreaks(type: string): string[] {
    return type.split(/(?<=[.|,(<>&]|=>)/);
  }
</script>

<!-- From 136rem (about 2200 px) the page goes two-pane: what you look at
     (stage, usage, matrix, demos, rules) on the left, what you look up
     (accessibility, props, provenance) beside it, so 2560 and 3440 use the
     room instead of centring a 1,150 px island. Below that both panes are
     display:contents and the page is the one column it always was. -->
<article
  class="flex flex-row flex-wrap gap-x-1.5 gap-y-12 sm:gap-y-14 min-[136rem]:grid min-[136rem]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] min-[136rem]:items-start min-[136rem]:gap-x-16 {PANE} [&>header]:col-span-2 [&>[data-on-this-page]]:col-span-2"
  data-component-page={entry.id}
>
  <!-- 1 · Header -->
  <header class="flex flex-col gap-3" data-section="header">
    <nav aria-label={t("cp.breadcrumb")} class="text-body text-ink-500">
      <ol class="flex flex-wrap items-center gap-1.5">
        <li><a href="#/all" class="inline-flex min-h-6 items-center hover:text-ink-900 [@media(pointer:coarse)]:min-h-11">{t("nav.components")}</a></li>
        <li aria-hidden="true">/</li>
        <li><a href="#/all?family={entry.group}" class="inline-flex min-h-6 items-center hover:text-ink-900 [@media(pointer:coarse)]:min-h-11" data-crumb-family>{L(group?.title)}</a></li>
      </ol>
    </nav>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <h1 class="sc-display text-[clamp(2.1rem,4.2vw,3.1rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-ink-900">{entry.title}</h1>
      <StatusBadge mark={status.mark} reason={status.reason} size="md" />
    </div>
    <!-- One line of purpose: its first sentence leads; the rest follows,
         quieter, so a 40-word purpose is never six lines of lede at 320. -->
    <p class="sc-prose text-lead leading-7 text-pretty text-ink-700" lang={langOf(sum)} data-summary>{keepUnits(cut ? (cut[1] ?? sum) : sum)}</p>
    {#if cut}<p class="sc-prose -mt-1 text-body leading-6 text-pretty text-ink-500" lang={langOf(sum)} data-summary-more>{keepUnits(cut[2] ?? "")}</p>{/if}
    {#if part}
      <p class="sc-prose scroll-mt-20 rounded-xl bg-(--sc-chrome-sunk) px-3.5 py-2.5 text-body leading-6 text-ink-700" data-part-note>
        {entry.partNotes?.[part.id] ? L(entry.partNotes[part.id]) : t("cp.partOf", { part: part.title, whole: entry.title })}
      </p>
    {/if}
    <!-- Open, the details take a row of their own, full width: inside the
         row they pushed the line's other items to mid-air at 1440 and ran
         230 px past a 390 screen. min-w-0: a flex item is otherwise as wide
         as its longest unbroken line (the import path, 520 px at 390). -->
    <!-- The facts as a row of chips: the import to copy and the way to
         the API. The internal build adds the status ladder's reason and the
         source, tests and callers behind a disclosure. -->
    <div class="mt-1 flex flex-wrap items-center gap-2 text-body text-ink-500" data-meta-line>
      {#if product}
        <span class="inline-flex min-h-8 items-center rounded-lg bg-(--sc-chrome-sunk) px-2.5 text-meta font-medium text-ink-700" data-fact-product>{t("cp.product")}</span>
      {:else}
        <div class="max-w-full min-w-0" data-fact-import><CopyChip label={t("cp.import")} value={importLine(entry)} oneLine /></div>
      {/if}
      {#if hb}
        <a
          href={hb}
          target="_blank"
          rel="noopener"
          class="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-meta font-medium text-ink-900 ring-1 ring-(--sc-chrome-edge) ring-inset transition-colors duration-(--sc-dur-quick) hover:bg-secondary [@media(pointer:coarse)]:min-h-11"
          data-fact-api
          >{sharedHb ? t("handbook.openShared", { page: sharedHb }) : t("cp.api.link")}<span class="sc-sr">{` (${t("newTab")})`}</span><ArrowUpRight class="size-3.5" aria-hidden="true" /></a
        >
      {/if}
      {#if INTERNAL}
      <span class="basis-full">{metaReason}</span>
      <details class="group min-w-0 max-w-full open:basis-full" data-details>
        <summary
          class="inline-flex min-h-6 cursor-pointer list-none items-center gap-1 rounded text-ink-700 underline decoration-ink-300 underline-offset-4 hover:text-ink-900 hover:decoration-ink-900 [@media(pointer:coarse)]:min-h-11 [&::-webkit-details-marker]:hidden"
          >{t("cp.details")}<ChevronDown class="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" /></summary
        >
        <div class="mt-2 flex w-full min-w-0 flex-col gap-2 rounded-xl bg-(--sc-chrome-sunk) p-3 text-ink-700 [overflow-wrap:anywhere] sm:max-w-[44rem]">
          <CopyChip label={t("cp.source")} value={entry.source} />
          <p class="px-1 text-body leading-5">
            <span class="font-medium text-ink-900">{t("cp.guards")}:</span>
            {#if status.guards.length}<span class="sc-mono text-meta">{status.guards.map((g) => g.split("/").pop()).join(", ")}</span>{:else if status.folderGuards}{t("status.folderGuards", { n: status.folderGuards })}{:else}{t("cp.noGuards")}{/if}
          </p>
          <p class="px-1 text-body leading-5">
            <span class="font-medium text-ink-900">{t("status.col.callers")}:</span>
            {status.callers ? t("cp.callers.count", { n: status.callers }) : t("cp.callers", { n: 0 })}{#if callers.length}
              <span aria-hidden="true">&nbsp;·</span>
              <button
                type="button"
                class="inline-flex min-h-6 items-center underline decoration-ink-300 underline-offset-4 hover:text-ink-900 [@media(pointer:coarse)]:inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 [@media(pointer:coarse)]:items-center"
                onclick={() => {
                  // Focus goes with the jump: it stayed on this button 3,000 px above.
                  const h = document.getElementById("sec-prov");
                  document.getElementById("prov")?.scrollIntoView({ block: "start" });
                  h?.setAttribute("tabindex", "-1");
                  h?.focus({ preventScroll: true });
                }}>{t("cp.callers.where")}</button
              >{/if}
          </p>
        </div>
      </details>
      {/if}
    </div>
  </header>
  <OnThisPage items={outline} />

  <div class="contents min-[136rem]:flex min-[136rem]:flex-row min-[136rem]:flex-wrap min-[136rem]:content-start min-[136rem]:gap-x-1.5 min-[136rem]:gap-y-14 {PANE}" data-pane="look">
  <!-- 2 · Stage -->
  <Stage {entry} {args} {setArg} {resetArgs} />

  <!-- 3 · Usage -->
  <section aria-labelledby="sec-usage" data-section="usage" class="flex flex-col gap-4">
    <SectionHead id="sec-usage" title={t("cp.usage")} lede={t("cp.usage.lede")} />
    <Snippet {code} label={entry.importName + ".svelte"} />
  </section>

  <!-- 4 · Variants × states -->
  {#if entry.matrix}
    <section aria-labelledby="sec-matrix" data-section="matrix" class="flex flex-col gap-4">
      <SectionHead id="sec-matrix" title={t("cp.matrix")} lede={t(entry.matrix.states.length === 1 ? "cp.matrix.lede.still" : "cp.matrix.lede")} />
      <Matrix spec={entry.matrix} name={entry.title} />
    </section>
  {:else}
    <NaRow id="sec-matrix" section="matrix" title={t("cp.matrix")} note={t("cp.na.matrix")} />
  {/if}

  <!-- 5 · Demos -->
  {#if entry.demos?.length}
    <section aria-labelledby="sec-demos" data-section="demos" class="flex flex-col gap-4">
      <SectionHead id="sec-demos" title={t("cp.demos")} />
      <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {#each entry.demos as d (d.id)}
          <figure class="m-0 flex min-w-0 flex-col overflow-hidden rounded-2xl ring-1 ring-(--sc-chrome-edge) {entry.demos.length === 1 ? 'lg:col-span-2' : ''}">
            <div data-specimen="demo-{d.id}" lang="de" class="sc-ground-neutral flex min-h-32 flex-1 items-center justify-center px-5 py-8 sm:px-8">
              <!-- Centred: a demo narrower than its figure sits in the middle, a
                   w-full one still takes the whole row. -->
              <div class="flex w-full min-w-0 justify-center">{@render d.render()}</div>
            </div>
            <figcaption class="flex flex-col gap-0.5 bg-card px-4 py-3">
              <span class="text-body font-semibold text-ink-900" lang={langOf(L(d.title))}>{L(d.title)}</span>
              {#if d.note}<span class="text-body leading-5 text-ink-500" lang={langOf(L(d.note))}><Inline text={L(d.note)} /></span>{/if}
            </figcaption>
          </figure>
        {/each}
      </div>
    </section>
  {:else}
    <NaRow id="sec-demos" section="demos" title={t("cp.demos")} note={t("cp.na.demos")} />
  {/if}

  <!-- 6 · Rules -->
  {#if entry.rules?.length}
    <section aria-labelledby="sec-rules" data-section="rules" class="flex flex-col gap-4">
      <SectionHead id="sec-rules" title={t("cp.rules")} />
      {#each entry.rules as r, i (i)}
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          {#each [["do", r.good, r.goodWhy], ["dont", r.bad, r.badWhy]] as [kind, snip, why] (kind)}
            <figure class="m-0 flex min-w-0 flex-col overflow-hidden rounded-2xl ring-1 ring-(--sc-chrome-edge)">
              <!-- A picture of the rule, not a control: the Don't is never operable. -->
              <div data-specimen="rule-{i}-{kind}" lang="de" class="sc-ground-neutral flex min-h-28 min-w-0 flex-1 items-center justify-center px-5 py-7" inert>
                {@render (snip as import("svelte").Snippet)()}
              </div>
              <figcaption class="flex gap-3 border-t-2 bg-card px-4 py-3 {kind === 'do' ? 'border-(--sc-pass)' : 'border-(--sc-fail)'}">
                <!-- The chrome's own icon set, not ✓ and ✕ glyphs; the reason
                     sets its `code` the way every other prose block does. -->
                <span class="inline-flex shrink-0 items-center gap-1 text-body font-bold {kind === 'do' ? 'text-(--sc-pass)' : 'text-(--sc-fail)'}"
                  >{#if kind === "do"}<Check class="size-3.5" strokeWidth={2.5} aria-hidden="true" />{:else}<X class="size-3.5" strokeWidth={2.5} aria-hidden="true" />{/if}{kind === "do" ? t("cp.do") : t("cp.dont")}</span
                >
                <span class="text-body leading-5 text-ink-700" lang={langOf(L(why as { en: string }))}><Inline text={L(why as { en: string })} /></span>
              </figcaption>
            </figure>
          {/each}
        </div>
      {/each}
    </section>
  {:else}
    <NaRow id="sec-rules" section="rules" title={t("cp.rules")} note={t("cp.na.rules")} />
  {/if}
  </div>

  <div class="contents min-[136rem]:flex min-[136rem]:flex-row min-[136rem]:flex-wrap min-[136rem]:content-start min-[136rem]:gap-x-1.5 min-[136rem]:gap-y-14 {PANE}" data-pane="reference">
  <!-- 7 · Accessibility -->
  <section aria-labelledby="sec-a11y" data-section="a11y" class="flex flex-col gap-4">
    <SectionHead id="sec-a11y" title={t("cp.a11y")} />
    <div class="grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
      <dl class="flex flex-col gap-4 text-body">
        <div>
          <!-- A real ARIA role leads the line ("Role and name"); a line that
               describes a composite in prose is its structure ("a header" read as a role). -->
          <dt class="text-meta font-semibold text-ink-500">{t(entry.a11y?.role && !roleLine(entry.a11y.role).role ? "cp.a11y.structure" : "cp.a11y.role")}</dt>
          <dd class="mt-1 text-body text-ink-900" lang={langOf(entry.a11y?.role ?? "")}>{#if entry.a11y?.role}{@const role = roleLine(entry.a11y.role)}{#if role.role}<code class="sc-mono">{role.role}</code>{/if}<Inline text={role.rest} />{:else}—{/if}</dd>
        </div>
        <div>
          <dt class="text-meta font-semibold text-ink-500">{t("cp.a11y.focus")}</dt>
          <dd class="mt-1 leading-6 text-ink-700" lang={langOf(L(entry.a11y?.focus))}>{keepUnits(L(entry.a11y?.focus))}</dd>
        </div>
        {#if entry.a11y?.hit}
          <div>
            <dt class="text-meta font-semibold text-ink-500">{t("cp.a11y.hit")}</dt>
            <dd class="mt-1 leading-6 text-ink-700" lang={langOf(L(entry.a11y.hit))}>{keepUnits(L(entry.a11y.hit))}</dd>
          </div>
        {/if}
        <!-- The test files that prove it are maintainer evidence. -->
        {#if INTERNAL && entry.a11y?.provedBy?.length}
          <div>
            <dt class="text-meta font-semibold text-ink-500">{t("cp.a11y.proved")}</dt>
            <dd class="mt-1 flex flex-col gap-0.5">
              {#each entry.a11y.provedBy as p (p)}<code class="sc-mono text-meta text-ink-700"><CodeText text={p} /></code>{/each}
            </dd>
          </div>
        {/if}
      </dl>
      <div class="flex flex-col gap-4">
        {#if entry.a11y?.keys?.length}
          <table class="w-full text-left text-body">
            <caption class="pb-2 text-left text-meta font-semibold text-ink-500">{t("cp.a11y.keys")}</caption>
            <tbody>
              {#each entry.a11y.keys as k, i (`${i}:${k.keys}`)}
                {@const chip = keyChip(k.keys)}
                <tr class="border-t border-(--sc-chrome-edge)">
                  <th scope="row" class="py-2 pr-4 font-normal whitespace-nowrap"><kbd class="sc-mono rounded bg-(--sc-chrome-sunk) px-1.5 py-0.5 text-meta text-ink-900">{chip.keys}</kbd></th>
                  <td class="py-2 text-ink-700" lang={langOf(L(k.effect))}>{#if chip.when}<span class="text-ink-500" lang="en">{`${chip.when[0]!.toUpperCase() + chip.when.slice(1)}: `}</span>{/if}{keepUnits(L(k.effect))}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}
      </div>
    </div>
  </section>

  {#if INTERNAL}
  <!-- 8 · Known gaps: every dated gap the Handbook page records, a11y or
       not, in a block of its own (an API debt and a missing test sat under Accessibility). Remarks on record (kind "note") are not gaps. -->
  {#if gaps.length}
    <section aria-labelledby="sec-gaps" data-section="gaps" class="flex flex-col gap-4">
      <SectionHead id="sec-gaps" title={t("cp.a11y.gaps")} />
      <ul class="flex flex-col gap-2">
        {#each gaps as g, i (i)}
          <li class="flex gap-3 rounded-xl bg-(--sc-chrome-sunk) px-3 py-2.5 text-body leading-5">
            <span class="mt-0.5 text-(--sc-warn)"><MarkIcon mark="gap" class="size-3.5" /></span>
            <span class="flex min-w-0 flex-col gap-0.5 [overflow-wrap:anywhere]"
              ><span class="text-ink-900" lang={ui.lang === "de" ? "en" : undefined}><Inline text={g.what} /></span><span class="sc-num text-meta text-ink-500"
                ><time datetime={g.date}>{day(g.date)}</time>{#if g.ticket}&nbsp;·&nbsp;<CodeText text={g.ticket} />{/if}</span
              ></span
            >
          </li>
        {/each}
      </ul>
    </section>
  {:else}
    <NaRow id="sec-gaps" section="gaps" title={t("cp.a11y.gaps")} note={t("cp.a11y.noGaps")} />
  {/if}

  <!-- 9 · Props reference — last, never first -->
  {#snippet propsTable(rows: ReturnType<typeof rowsOf>, fwd: boolean, label: string)}
    <!-- A sideways scroller must take keyboard focus to scroll (WCAG 2.1.1, axe scrollable-region-focusable): under 40rem the table does. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <!-- From sm a table; below it each prop stacks (name and type, then
         the default, then the note), so the note is never off-screen. -->
    <div class="sc-scroll-x rounded-xl ring-1 ring-(--sc-chrome-edge)" tabindex="0" role="region" aria-label={label}>
      <!-- Explicit roles: below sm the rows are display:block, and WebKit drops a
           table's semantics for that (VoiceOver read a list of text). -->
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <table role="table" class="w-full text-left text-body max-sm:block sm:min-w-[40rem]" data-props>
        <!-- svelte-ignore a11y_no_redundant_roles -->
        <thead role="rowgroup" class="bg-(--sc-chrome-sunk) text-meta text-ink-500 max-sm:sr-only">
          <!-- svelte-ignore a11y_no_redundant_roles -->
          <tr role="row">
            <th role="columnheader" scope="col" class="px-4 py-2.5 font-semibold">{t("cp.props.name")}</th>
            <th role="columnheader" scope="col" class="px-4 py-2.5 font-semibold">{t("cp.props.type")}</th>
            <th role="columnheader" scope="col" class="px-4 py-2.5 font-semibold">{t("cp.props.default")}</th>
            <th role="columnheader" scope="col" class="px-4 py-2.5 font-semibold">{t("cp.props.note")}</th>
          </tr>
        </thead>
        <!-- svelte-ignore a11y_no_redundant_roles -->
        <tbody role="rowgroup" class="max-sm:block">
          {#each rows as p (p.name)}
            <!-- svelte-ignore a11y_no_redundant_roles -->
            <tr role="row" class="border-t border-(--sc-chrome-edge) align-top first:border-t-0 sm:first:border-t max-sm:flex max-sm:flex-col max-sm:gap-1 max-sm:px-4 max-sm:py-3">
              <th role="rowheader" scope="row" class="sc-mono font-medium whitespace-nowrap text-ink-900 max-sm:block sm:px-4 sm:py-2.5"
                >{p.name}{#if p.required}<span class="ml-1 font-sans text-micro font-normal text-ink-500">{t("cp.props.required")}</span>{/if}{#if p.bindable}<span class="ml-1 font-sans text-micro font-normal text-ink-500">{t("cp.props.bindable")}</span>{/if}</th
              >
              <td role="cell" class="sc-mono text-meta break-words text-ink-700 max-sm:block sm:max-w-[18rem] sm:px-4 sm:py-2.5">{#each typeBreaks(p.type) as part, i (i)}{#if i}<wbr />{/if}{part}{/each}</td>
              <!-- On a phone an empty Default or Note line is left out, not printed as a dash. -->
              <td role="cell" class="sc-mono text-meta text-ink-700 max-sm:block sm:px-4 sm:py-2.5 {p.default === undefined ? 'max-sm:hidden' : ''}"><span class="mr-1 font-sans text-ink-500 sm:hidden">{t("cp.props.default")}:</span>{p.default ?? "—"}</td>
              <td role="cell" class="leading-5 text-ink-700 max-sm:block sm:px-4 sm:py-2.5 {p.note ? '' : 'max-sm:hidden'}" lang={p.noteLang}>{#if !p.note}<span class="text-ink-500">—</span>{:else if p.noteLang}{keepUnits(p.note)}{:else}<Note text={p.note} />{/if}</td>
            </tr>
          {/each}
          {#if fwd}
            <!-- svelte-ignore a11y_no_redundant_roles -->
            <tr role="row" class="border-t border-(--sc-chrome-edge) align-top max-sm:flex max-sm:flex-col max-sm:gap-1 max-sm:px-4 max-sm:py-3" data-forwarded>
              <th role="rowheader" scope="row" class="font-medium text-ink-900 max-sm:block sm:px-4 sm:py-2.5"><code class="sc-mono">…rest</code></th>
              <td role="cell" class="text-meta text-ink-700 max-sm:block sm:px-4 sm:py-2.5" colspan="3">{t("cp.props.forwarded")}</td>
            </tr>
          {/if}
        </tbody>
      </table>
    </div>
  {/snippet}
  {#if apiRows.length}
    <section aria-labelledby="sec-props" data-section="props" class="flex flex-col gap-4">
      <SectionHead id="sec-props" title={t("cp.props")} lede={t("cp.props.lede")} />
      {@render propsTable(apiRows, forwarded, t("cp.props.scroll"))}
    </section>
  {:else if partGroups.length}
    <section aria-labelledby="sec-props" data-section="props" class="flex flex-col gap-4">
      <SectionHead id="sec-props" title={t("cp.props")} lede={t("cp.props.lede")} />
      {#if attrsType}<p class="text-body text-ink-700" data-props-root><code class="sc-mono">{entry.importName}.Root</code>: {t("cp.props.root", { type: attrsType })}</p>{/if}
      {#each partGroups as g (g.src)}
        <h3 class="sc-mono mt-2 text-lead font-semibold text-ink-900" data-props-part={g.name}>{g.name}</h3>
        {@render propsTable(g.rows, g.forwarded, `${t("cp.props.scroll")}: ${g.name}`)}
      {/each}
    </section>
  {:else}
    <NaRow id="sec-props" section="props" title={t("cp.props")} note={attrsType ? t("cp.props.attrs", { type: attrsType }) : entry.importNamespace ? t("cp.na.props.compound") : t("cp.na.props")} />
  {/if}

  <!-- 10 · Provenance -->
  <section aria-labelledby="sec-prov" data-section="provenance" class="flex scroll-mt-20 flex-col gap-4" id="prov">
    <SectionHead id="sec-prov" title={t("cp.provenance")} />
    <div class="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div>
        <h3 class="text-meta font-semibold text-ink-500">{t("cp.history")}</h3>
        {#if history.length}
          <ol class="mt-2 flex flex-col">
            {#each history as h (h.sha)}
              <!-- The date over the subject below 30rem, and the subject may break
                   anywhere: at 320 "(Ausgaben/Einnahmen/Spenden)" ran past the screen. -->
              <li class="grid grid-cols-1 gap-x-3 gap-y-0.5 border-t border-(--sc-chrome-edge) py-2.5 text-body min-[30rem]:grid-cols-[6.5rem_minmax(0,1fr)]">
                <span class="sc-num text-ink-500 max-[30rem]:text-meta">{h.date}</span>
                <span class="flex min-w-0 flex-col gap-0.5"
                  ><span class="text-ink-900 [overflow-wrap:anywhere]" lang={langOf(h.subject)}>{h.subject}</span><code class="sc-mono text-micro text-ink-500">{h.sha}</code></span
                >
              </li>
            {/each}
          </ol>
          {#if earlier}<p class="border-t border-(--sc-chrome-edge) pt-2.5 text-meta text-ink-500" data-history-earlier>{t("cp.history.earlier", { n: earlier })}</p>{/if}
        {:else}<p class="mt-2 text-sm text-ink-500" data-history-unavailable={historyUnavailable(entry.source) || undefined}>{historyUnavailable(entry.source) ? t("cp.history.unavailable") : earlier ? t("cp.history.earlierOnly", { n: earlier }) : t("cp.history.none")}</p>{/if}
      </div>
      <div class="flex flex-col gap-6">
        <div>
          <h3 class="text-meta font-semibold text-ink-500">{t("cp.stub.callers")}</h3>
          {#if callers.length}
            <ul class="mt-2 flex flex-col gap-0.5 text-meta">
              {#each callers.slice(0, 8) as c (c)}<li class="sc-mono text-ink-700"><CodeText text={shortFile(c)} /></li>{/each}
              {#if callers.length > 8}<li class="pt-1 text-ink-500">{t("cp.callers.more", { n: callers.length - 8 })}</li>{/if}
            </ul>
          {:else}<p class="mt-2 text-sm text-ink-500">{t("cp.callers.none")}</p>{/if}
        </div>
        {#if entry.related?.length}
          <div>
            <h3 class="text-meta font-semibold text-ink-500">{t("cp.related")}</h3>
            <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {#each entry.related as r (r)}
                {@const it = INDEX_BY_ID.get(r)}
                {#if it}<li>
                    <a
                      href="#/c/{it.id}"
                      class="inline-flex min-h-6 items-center text-lead text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
                      >{it.title}</a
                    >
                  </li>{/if}
              {/each}
            </ul>
          </div>
        {/if}
      </div>
    </div>
  </section>
  {:else if hb}
    <!-- Public: the reference lives in the Handbook. -->
    <section aria-labelledby="sec-api" data-section="api" class="flex scroll-mt-20 flex-col gap-4">
      <SectionHead id="sec-api" title={t("cp.api")} lede={t("cp.api.lede", { name: entry.title })} />
      <p>
        <a
          href={hb}
          target="_blank"
          rel="noopener"
          class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink-900 px-4 text-body font-semibold text-(--sc-chrome-bg) transition-opacity duration-(--sc-dur-quick) hover:opacity-90"
          >{t("cp.api.link")}<span class="sc-sr">{` (${t("newTab")})`}</span><ArrowUpRight class="size-4" aria-hidden="true" /></a
        >
      </p>
    </section>
  {/if}
  </div>
</article>
