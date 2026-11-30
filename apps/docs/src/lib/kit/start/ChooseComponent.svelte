<script lang="ts">
	import CopyButton from "../handbuch/CopyButton.svelte";
	import InlineText from "../handbuch/InlineText.svelte";
	import CodeText from "../handbuch/CodeText.svelte";
	import { choose, chooseMissing, type ChooseRow } from "../handbuch/generated";
	import { docsHref, TOP } from "../handbuch/links";
	import { STRINGS } from "../handbuch/strings";
	import { PUBLIC_BUILD } from "../handbuch/build";
	import { PUBLIC_CHOOSE_GROUP } from "../handbuch/public-groups";
	import { COMPONENT_GROUPS, KIT_ROOTS } from "../taxonomy";
	import Search from "@lucide/svelte/icons/search";
	import X from "@lucide/svelte/icons/x";
	import { filterMissing, marked, matchRows, nameMatches } from "./choose-search";

	/**
	 * Intent → component → import, read from chapter 03 of every page.
	 *
	 * `pnpm kit:gen` turns each page's first "Yes" (and every later "Yes" that
	 * names a task) into a row for that component, and each "Instead" line
	 * ("Several equal options side by side → SegmentedControl") into a row for
	 * the component it points at. A component no page sends anyone to stands
	 * with its purpose sentence. A page that sharpens its chapter 03 sharpens
	 * this table; nothing here is typed by hand.
	 */
	const T = STRINGS.choose;

	let query = $state("");
	const searching = $derived(query.trim().length > 0);

	// The phone search row scrolls sideways; while chips sit past its right
	// edge, that edge fades (preview.css, `data-kit-more`) so the cut at
	// "Status & feedba" reads as "scrolls".
	let chipRow = $state<HTMLUListElement>();
	let chipsMore = $state(false);
	function syncChips() {
		if (!chipRow) return;
		chipsMore = chipRow.scrollLeft + chipRow.clientWidth < chipRow.scrollWidth - 1;
	}

	/** Sidebar order: the Components groups, then the other roots. */
	const ORDER = [
		...COMPONENT_GROUPS.map((g) => `Components/${g}`),
		"Components",
		...KIT_ROOTS.filter((r) => r !== "Components" && r !== "Start"),
		"Undocumented",
	];

	/**
	 * The public build lists what a reader can open and import: the Handbook's
	 * own groups. The app's product parts, the undocumented rest and the
	 * coverage list ("not reachable from a task yet") are the maintainer's
	 * view and stay in the internal build.
	 */
	const inTree = (group: string) => !PUBLIC_BUILD || PUBLIC_CHOOSE_GROUP.test(group);
	const all = $derived((choose ?? []).filter((r) => inTree(r.group)));
	const rank = (g: string) => (ORDER.indexOf(g) < 0 ? 99 : ORDER.indexOf(g));
	// Every query word, at a word start, against what the row shows; a word
	// found only in the hidden purpose sentence marks the row `viaPurpose`
	// (choose-search.ts).
	const matches = $derived(matchRows(all, query));
	const shown = $derived(matches.map((m) => m.row));

	interface Entry {
		component: string;
		docsId: string | null;
		importLine?: string;
		purpose?: string;
		rows: ChooseRow[];
		/** A row of this entry matched only through its purpose sentence. */
		viaPurpose: boolean;
	}

	/** Group → component → its intents: one import line per component, not per row. */
	const groups = $derived.by(() => {
		// Plain records: this is a derived value rebuilt on every change, not
		// reactive state, so Svelte's reactive collections would buy nothing.
		const by: Record<string, Record<string, Entry>> = {};
		for (const { row: r, viaPurpose } of matches) {
			const g = (by[r.group] ??= {});
			const e = (g[r.component] ??= {
				component: r.component,
				docsId: r.docsId,
				importLine: r.importLine,
				purpose: r.purpose,
				rows: [],
				viaPurpose: false,
			});
			e.rows.push(r);
			e.viaPurpose ||= viaPurpose;
		}
		// Rows arrive in the generator's order: the page's own tasks first, as
		// the page wrote them, then the ones other pages send.
		return Object.entries(by)
			.map(([group, entries]) => {
				const list = Object.values(entries).sort((x, y) => x.component.localeCompare(y.component));
				return [group, list] as const;
			})
			.sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b));
	});

	const groupName = (g: string) => T.groups[g] ?? g.replace(/^Components\//, "");

	/** An id without spaces or `&`: aria-labelledby splits on whitespace. */
	const slug = (g: string) =>
		`choose-${g
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "")}`;

	/** Every group, in page order, for the jump row (independent of the search). */
	const allGroups = $derived(
		[...new Set(all.map((r) => r.group))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)),
	);

	const missing = $derived(PUBLIC_BUILD ? [] : (chooseMissing ?? []));
	const shownMissing = $derived(filterMissing(missing, query));
	const MISSING_ID = "choose-missing";
	const NAMES_ID = "choose-names";

	/**
	 * Every component the page knows, by name, for the block that answers a
	 * name first: "date" puts DateField at the top, not after twelve groups.
	 */
	const byName = $derived.by(() => {
		const map: Record<string, { docsId: string | null; importLine?: string; line?: string }> = {};
		for (const r of all) {
			map[r.component] ??= { docsId: r.docsId, importLine: r.importLine };
		}
		// The line under a name: its purpose, else its own first task, else
		// the first page that sends a reader to it ("Date (instead of Input)").
		for (const [name, entry] of Object.entries(map)) {
			const rows = all.filter((r) => r.component === name);
			const own = rows.find((r) => r.kind !== "instead");
			const sent = rows.find((r) => r.kind === "instead");
			entry.line =
				rows[0]?.purpose ??
				own?.intent ??
				(sent ? `${sent.intent} (${T.insteadOf([sent.from, ...(sent.alsoFrom ?? [])])})` : undefined);
		}
		for (const m of missing) map[m.component] ??= { docsId: m.docsId, line: m.purpose };
		return map;
	});
	const nameHits = $derived(nameMatches(Object.keys(byName), query).slice(0, 6));

	/** Groups with at least one row under the current search. */
	const live = $derived(new Set(shown.map((r) => r.group)));

	$effect(() => {
		// Re-measure when the search starts or the live chips change: the row
		// can widen without its own box changing size.
		void searching;
		void live.size;
		if (!chipRow || typeof ResizeObserver === "undefined") return;
		const watch = new ResizeObserver(syncChips);
		watch.observe(chipRow);
		syncChips();
		return () => watch.disconnect();
	});

	function jump(event: MouseEvent, id: string) {
		// A same-page anchor inside the preview iframe: scroll, no navigation.
		// stopPropagation keeps the click from the preview's link handler
		// (preview.ts), which would scroll a second time, instantly.
		event.preventDefault();
		event.stopPropagation();
		const target = document.getElementById(id);
		const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		target?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
		target?.focus({ preventScroll: true });
	}

	let input = $state<HTMLInputElement | null>(null);
	function clear() {
		query = "";
		input?.focus();
	}

	/** A jump chip: 44px under a finger, 32px under a mouse. */
	const CHIP =
		"border-hairline inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 text-sm whitespace-nowrap pointer-fine:min-h-8";
	const CHIP_LINK =
		"text-ink-700 hover:bg-secondary focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-hidden";
	/** Nothing under this chip matches the search: shown, not offered. */
	const CHIP_DEAD = "text-ink-500 border-ink-300 border-dashed";
	const NAME_LINK =
		"text-primary-text focus-visible:ring-ring inline-flex min-h-11 w-fit min-w-11 items-center rounded-sm text-base font-semibold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-hidden pointer-fine:min-h-0 pointer-fine:min-w-0";
	const MARK = "bg-primary/15 text-ink-900 rounded-sm px-px";
</script>

{#snippet head(component: string, docsId: string | null, importLine: string | undefined)}
	{#if docsId}
		<a class={NAME_LINK} href={docsHref(docsId)} target={TOP}>{component}</a>
	{:else}
		<span class="text-ink-900 text-base font-semibold"
			>{component}<span class="sr-only"> ({T.noPage})</span></span
		>
	{/if}
	{#if importLine}
		<div class="flex min-w-0 items-start gap-1">
			<code class="text-ink-700 min-w-0 pt-1.5 font-mono text-xs leading-snug"><CodeText text={importLine} /></code>
			<CopyButton text={importLine} label={T.copyImport(component)} compact class="-mt-1" />
		</div>
	{/if}
{/snippet}

{#snippet markedText(text: string)}
	{#each marked(text, query) as run, i (i)}{#if run.mark}<mark class={MARK}>{run.text}</mark>{:else}{run.text}{/if}{/each}
{/snippet}

{#if choose === null}
	<p class="text-ink-500 text-sm">
		{STRINGS.common.notGenerated.before} <code>{STRINGS.common.notGenerated.command}</code>
		{STRINGS.common.notGenerated.after}
	</p>
{:else}
	<div data-kit-bare class="not-prose @container flex flex-col gap-6">
		<div class="flex flex-col gap-1.5">
			<label for="choose-search" class="text-ink-900 text-sm font-medium">{T.search}</label>
			<div class="relative w-full max-w-md">
				<Search
					class="text-ink-500 pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
					aria-hidden="true"
				/>
				<input
					id="choose-search"
					type="search"
					autocomplete="off"
					aria-describedby="choose-hint choose-count"
					class="border-input bg-card text-ink-900 placeholder:text-ink-500 focus-visible:ring-ring min-h-11 w-full rounded-md border pr-11 pl-9 text-base focus-visible:ring-2 focus-visible:outline-hidden md:text-sm [&::-webkit-search-cancel-button]:appearance-none"
					bind:this={input}
					bind:value={query}
				/>
				{#if query}
					<button
						type="button"
						class="text-ink-500 hover:text-ink-900 focus-visible:ring-ring absolute top-0 right-0 inline-flex size-11 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-hidden"
						aria-label={T.clear}
						onclick={clear}
					>
						<X class="size-4" aria-hidden="true" />
					</button>
				{/if}
			</div>
			<p id="choose-hint" class="text-ink-500 m-0 text-xs text-pretty">{T.searchHint}</p>
			<p id="choose-count" class="text-ink-500 m-0 text-xs tabular-nums" aria-live="polite">
				{T.count(shown.length, all.length, searching ? nameHits.length : 0)}
			</p>
		</div>

		<!-- While a search runs on a narrow column, the index is one row that
		     scrolls sideways, so the first result sits under the count instead
		     of below five rows of chips (phone). `relative` keeps the
		     chips' absolute sr-only text inside the scroller: without it the text
		     escaped and widened the page to 1166px. -->
		<nav aria-label={T.jump} class="min-w-0">
			<ul
				bind:this={chipRow}
				onscroll={syncChips}
				data-kit-scroll={searching ? "" : undefined}
				data-kit-more={searching && chipsMore ? "" : undefined}
				class="relative m-0 flex list-none flex-wrap gap-1.5 p-0 {searching
					? '@max-2xl:-mx-1 @max-2xl:flex-nowrap @max-2xl:overflow-x-auto @max-2xl:px-1 @max-2xl:pb-1'
					: ''}"
			>
				{#each allGroups as group (group)}
					<li class="shrink-0">
						{#if live.has(group)}
							<a class="{CHIP} {CHIP_LINK}" href="#{slug(group)}" onclick={(e) => jump(e, slug(group))}
								>{groupName(group)}</a
							>
						{:else}
							<span class="{CHIP} {CHIP_DEAD}"
								>{groupName(group)}<span class="sr-only"> ({T.noMatch})</span></span
							>
						{/if}
					</li>
				{/each}
				{#if missing.length > 0}
					<li class="shrink-0">
						{#if shownMissing.length > 0}
							<a class="{CHIP} {CHIP_LINK}" href="#{MISSING_ID}" onclick={(e) => jump(e, MISSING_ID)}
								>{T.missingTitle}</a
							>
						{:else}
							<span class="{CHIP} {CHIP_DEAD}"
								>{T.missingTitle}<span class="sr-only"> ({T.noMatch})</span></span
							>
						{/if}
					</li>
				{/if}
			</ul>
		</nav>

		{#if searching && nameHits.length > 0}
			<section aria-labelledby={NAMES_ID}>
				<h2
					id={NAMES_ID}
					class="text-ink-900 border-hairline m-0 border-b pb-2 text-xl font-semibold"
				>
					{T.byName}
				</h2>
				<ul class="m-0 list-none p-0">
					{#each nameHits as name (name)}
						{@const hit = byName[name]!}
						<li
							class="border-hairline grid gap-x-8 gap-y-2 border-b py-4 @2xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] @4xl:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]"
						>
							<div class="flex min-w-0 flex-col gap-1">{@render head(name, hit.docsId, hit.importLine)}</div>
							{#if hit.line}
								<p class="text-ink-700 m-0 max-w-[34rem] text-sm leading-relaxed text-pretty">
									<InlineText text={hit.line} />
								</p>
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if shown.length === 0}
			<p class="text-ink-700 m-0 text-sm text-pretty">{nameHits.length > 0 ? T.noneButNames : T.none}</p>
		{/if}

		<!-- From a 88rem column (a 2560 or 3440 screen) the groups stand in two
		     columns; each group stays whole. Below that, one column. -->
		<div class="flex flex-col gap-6 @min-[88rem]:block @min-[88rem]:columns-2 @min-[88rem]:gap-x-12">
			{#each groups as [group, entries] (group)}
				<section aria-labelledby={slug(group)} class="@container break-inside-avoid @min-[88rem]:mb-8">
					<h2
						id={slug(group)}
						tabindex="-1"
						class="text-ink-900 border-hairline m-0 scroll-mt-4 border-b pb-2 text-xl font-semibold focus:outline-hidden"
					>
						{groupName(group)}
					</h2>
					<ul class="m-0 list-none p-0">
						{#each entries as entry (entry.component)}
							<li
								class="border-hairline grid gap-x-8 gap-y-2 border-b py-4 @2xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] @4xl:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]"
							>
								<div class="flex min-w-0 flex-col gap-1">
									{@render head(entry.component, entry.docsId, entry.importLine)}
								</div>
								<div class="flex max-w-[34rem] min-w-0 flex-col gap-1.5">
									<ul class="m-0 flex list-none flex-col gap-1.5 p-0">
										{#each entry.rows as row (row.intent + row.from)}
											<li class="text-ink-700 text-sm leading-relaxed text-pretty">
												<InlineText text={row.intent} />{#if row.props?.length}<span class="text-ink-500"
														>{T.with}</span
													>{#each row.props as prop, i (prop)}{#if i > 0}<span class="text-ink-500">{T.and}</span
														>{/if}<code class="bg-secondary text-ink-900 rounded px-1 py-px text-xs"
															><CodeText text={prop} /></code
														>{/each}{/if}
												{#if row.kind === "instead"}
													<span class="text-ink-500 text-sm"
														>({T.insteadOf([row.from, ...(row.alsoFrom ?? [])])})</span
													>
												{/if}
											</li>
										{/each}
									</ul>
									{#if searching && entry.viaPurpose && entry.purpose}
										<p class="text-ink-500 m-0 text-xs leading-relaxed text-pretty">
											<span class="text-ink-700 font-medium">{T.matchedPurpose}</span>
											{@render markedText(entry.purpose)}
										</p>
									{/if}
								</div>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>

		{#if shownMissing.length > 0}
			<section aria-labelledby={MISSING_ID} class="text-ink-700 text-sm">
				<h2
					id={MISSING_ID}
					tabindex="-1"
					class="text-ink-900 border-hairline m-0 mb-3 scroll-mt-4 border-b pb-2 text-xl font-semibold focus:outline-hidden"
				>
					{T.missingTitle}
				</h2>
				<p class="m-0 mb-3 max-w-[34rem] leading-relaxed text-pretty">{T.missing(missing.length)}</p>
				<ul class="m-0 flex list-none flex-wrap gap-1.5 p-0">
					{#each shownMissing as m (m.component + m.group)}
						<li>
							{#if m.docsId}
								<a
									class="bg-secondary text-primary-text focus-visible:ring-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 font-mono text-xs underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:ring-2 focus-visible:outline-hidden pointer-fine:min-h-6 pointer-fine:min-w-0"
									href={docsHref(m.docsId)}
									target={TOP}>{m.component}</a
								>
							{:else}
								<span
									class="border-ink-300 text-ink-500 inline-flex min-h-11 items-center rounded-md border border-dashed px-2 font-mono text-xs pointer-fine:min-h-6"
									>{m.component}<span class="sr-only"> ({T.noPage})</span></span
								>
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
{/if}
