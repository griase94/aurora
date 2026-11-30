<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import ListContinuation from "./ListContinuation.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";
	import QueryHarness from "$kit/list-query/QueryHarness.svelte";
	import DemoList from "$kit/list-query/DemoList.svelte";
	import { KIT_FEED_DEF, KIT_MEMBERS_DEF, feedGet, kitVerein, memberGet } from "$kit/fixtures/list-query/defs.js";

	const IMPORT_LINE = 'import { ListContinuation } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Let a list of 1,500 rows go on past its first page without losing its place, its month groups or its footer: pages, a page size, and where a list asks for it, „Mehr anzeigen“.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/ListContinuation.svelte",
		anatomy: [
			{ n: 1, label: "„Mehr anzeigen“ (opt-in, `appendMore`): appends the next page, the URL names the run (page=4-5)", selector: '[data-testid="list-query-more"]' },
			{ n: 2, label: "Range: „151–200 von 1.482“, the rows on screen", selector: '[data-testid="list-query-range"]' },
			{ n: 3, label: "Pager: 1-based page links, the pages on screen aria-current=page; below 28rem „‹ 4 von 30 ›“", selector: '[data-testid="list-query-pager"]' },
			{ n: 4, label: "„Einträge pro Seite“: a segmented track (or a select), ?pro=, remembered per list", selector: '[data-slot="list-page-size"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Walks „Mehr anzeigen“, the page links, then the page size", provenBy: "Seiten" },
			{ keys: "Enter (page link)", effect: "Shows that page; its first row takes the focus and comes into view, „Seite 5 von 30“ is announced", provenBy: "Seiten" },
			{ keys: "← → (page size)", effect: "Picks the next size (a radio group): back to page 1, every filter kept", provenBy: "PageSize" },
			{ keys: "Enter / Space (Mehr anzeigen)", effect: "Appends the next page; focus stays on the button, the last append hands it to the range", provenBy: "MehrAnzeigen" },
		],
		canon: [
			{ size: "button", classes: "Button size=row (44/40), secondary", guard: "control-height-canon.test.ts" },
			{ size: "page link (A)", classes: "min-h-11 min-w-11 md:pointer-fine:min-h-10 md:pointer-fine:min-w-10", guard: "ListContinuation.test.ts" },
			{ size: "page size", classes: "SegmentedControl size=sm (36, 44 touch) or Select (44/40)", guard: "ListContinuation.test.ts" },
		],
		tokens: ["--ink-500", "--secondary", "--popover", "--muted"],
		related: ["Components/Data display/Pagination", "Components/Data display/EntityList"],
		guards: ["packages/svelte/src/lib/components/ui/list-query/ListContinuation.test.ts", "tests/unit/list-query/row-model.test.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born (list-continuation B behind CONTINUATION). Paging is 1-based everywhere; Files' page=0 reads as 1." },
			{ date: "2026-11-02", ruling: "The owner's list-continuation pick A ships: pages with „Einträge pro Seite“ (?pro=, remembered per list, sizeSetter={false} hides it) and an opt-in „Mehr anzeigen“ that appends the next page (page=4-6 names the run). A view holds at most 500 rows; a page past the end shows the last page. B and C stay switchable." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/ListContinuation",
		component: ListContinuation,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const noun = { one: "Auslage", many: "Auslagen" };
	const pageHref = (n: number) => `#page-${n}`;
	const sizes = [25, 50, 100];
	/** The last step, live: pressing it shows every row and removes the button. */
	let lastShown = $state(1400);
	/** A size picked in a static frame: the frame follows it. */
	let pickedSize = $state(50);
	const v = kitVerein();
	const ctx = { scopeYear: 2026, today: "2026-10-28" };
</script>

<!-- A live list over the kit's Verein: the real controller and DemoList. -->
{#snippet liveMembers(search: string, extra: { appendMore?: boolean; sizeSetter?: "segmented" | "select" | false; pagerLabel?: string } = {})}
	<QueryHarness def={{ ...KIT_MEMBERS_DEF, pageSize: 25 }} rows={v.verein.members} get={memberGet} {ctx} {search} continuation="A">
		{#snippet children({ query, snap, demo })}
			<DemoList kind="members" {query} {snap} index={demo.index} continuation="A" cap={6} {...extra} />
		{/snippet}
	</QueryHarness>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}<div class="w-full max-w-284"><ListContinuation total={1482} shown={50} pageSize={50} page={4} hasMore {pageHref} onPage={() => {}} pageSizes={sizes} onPageSize={() => {}} {noun} /></div>{/snippet}
</Story>
<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>{#snippet specimen()}<div class="w-full max-w-2xl"><ListContinuation total={1482} shown={50} pageSize={50} page={4} hasMore {pageHref} onPage={() => {}} pageSizes={sizes} onPageSize={() => {}} {noun} /></div>{/snippet}</Stage>
	{/snippet}
</Story>
<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<!-- A set width, not w-full: the pager lays out by a container query, which
		     gives the bar no width of its own, and the Anatomy host shrinks to its
		     content, so a percentage folded the bar to a 140px column. -->
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>{#snippet specimen()}<div class="w-2xl max-w-full"><ListContinuation total={1482} shown={100} pageSize={50} page={5} from={4} hasMore {pageHref} onPage={() => {}} onMore={() => {}} appendMore pageSizes={sizes} onPageSize={() => {}} {noun} /></div>{/snippet}</Anatomy>
	{/snippet}
</Story>
<!-- The forms, A's options, and the end of a list. -->
<Story name="Forms" exportName="Forms">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "A", label: "A · Seiten, page 4 of 30, Einträge pro Seite (shipped)" },
				{ id: "Arun", label: "A · Mehr anzeigen appended pages 4 to 6 (page=4-6)" },
				{ id: "Aselect", label: "A · the page size as a select" },
				{ id: "Ahidden", label: "A · sizeSetter={false}: no page size" },
				{ id: "Aone", label: "A · one page: only the range and the size" },
				{ id: "Aplain", label: "A · „Mehr anzeigen“ in its plain words" },
				{ id: "B", label: "B · Weitere 100 anzeigen" },
				{ id: "Bbusy", label: "B · loading the next step" },
				{ id: "C", label: "C · Fortlaufend: the keyboard's button stays" },
				{ id: "end", label: "B · the end: every row shown" },
				{ id: "last", label: "B · the last step is shorter: „Weitere 82 anzeigen“" },
			]}
		>
			{#snippet frame(id)}
				{#if id === "A"}<ListContinuation pagerLabel="Seiten (A)" total={1482} shown={50} pageSize={pickedSize} page={4} {pageHref} onPage={() => {}} pageSizes={sizes} onPageSize={(n) => (pickedSize = n)} hasMore {noun} />
				{:else if id === "Arun"}<ListContinuation pagerLabel="Seiten (Arun)" total={1482} shown={150} pageSize={50} page={6} from={4} hasMore {pageHref} onPage={() => {}} onMore={() => {}} appendMore pageSizes={sizes} onPageSize={() => {}} {noun} />
				{:else if id === "Aselect"}<ListContinuation pagerLabel="Seiten (Aselect)" total={1482} shown={50} pageSize={50} page={4} hasMore {pageHref} onPage={() => {}} pageSizes={sizes} onPageSize={() => {}} sizeSetter="select" {noun} />
				{:else if id === "Ahidden"}<ListContinuation pagerLabel="Seiten (Ahidden)" total={1482} shown={50} pageSize={50} page={4} hasMore {pageHref} onPage={() => {}} pageSizes={sizes} onPageSize={() => {}} sizeSetter={false} {noun} />
				{:else if id === "Aone"}<ListContinuation pagerLabel="Seiten (Aone)" total={64} shown={64} pageSize={100} page={1} hasMore={false} {pageHref} onPage={() => {}} pageSizes={sizes} onPageSize={() => {}} {noun} />
				{:else if id === "Aplain"}<ListContinuation pagerLabel="Seiten (Aplain)" total={1482} shown={50} pageSize={50} page={1} hasMore {pageHref} onPage={() => {}} onMore={() => {}} appendMore moreLabel="plain" pageSizes={sizes} onPageSize={() => {}} {noun} />
				{:else if id === "B"}<ListContinuation form="B" total={1482} shown={100} pageSize={100} page={1} hasMore onMore={() => {}} {noun} />
				{:else if id === "Bbusy"}<ListContinuation form="B" total={1482} shown={200} pageSize={100} page={2} hasMore onMore={() => {}} pending {noun} />
				{:else if id === "C"}<ListContinuation form="C" total={1482} shown={300} pageSize={100} page={3} hasMore onMore={() => {}} {noun} />
				{:else if id === "end"}<ListContinuation form="B" total={237} shown={237} pageSize={100} page={3} hasMore={false} {noun} />
				{:else}<ListContinuation form="B" total={1482} shown={1400} pageSize={100} page={14} hasMore onMore={() => {}} {noun} />{/if}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<!-- A, live: 2,000 Mitglieder at 25 a page. Page links, the size and the
     URL are the real controller's (an in-memory URL). -->
<Story name="Seiten" exportName="Seiten">
	{#snippet template()}<div class="w-full max-w-284">{@render liveMembers("?page=3")}</div>{/snippet}
</Story>

<!-- A with „Mehr anzeigen“, live: each press appends the next page under
     the rows; the pager marks every page on screen. -->
<Story name="Mehr anzeigen" exportName="MehrAnzeigen">
	{#snippet template()}<div class="w-full max-w-284">{@render liveMembers("?page=2-3", { appendMore: true })}</div>{/snippet}
</Story>

<!-- „Einträge pro Seite“ in both looks and hidden. -->
<Story name="Page size" exportName="PageSize">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "segmented", label: "segmented: 25 · 50 · 100 side by side (recommended, shipped)" },
				{ id: "select", label: "select: a compact dropdown" },
				{ id: "hidden", label: "sizeSetter={false}: the list offers no size" },
			]}
		>
			{#snippet frame(id)}
				{@render liveMembers("?page=2", { sizeSetter: id === "hidden" ? false : (id as "segmented" | "select"), pagerLabel: `Seiten (${id})` })}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<!-- Month groups across pages: page 2 of the Ausgaben starts inside a
     month („(Fortsetzung)“, its earlier rows counted), and an appended run
     keeps a month that crosses its pages as ONE group. -->
<Story name="Months across pages" exportName="MonthsAcrossPages">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "page", label: "Page 2 alone: the first month reads „(Fortsetzung)“" },
				{ id: "run", label: "Pages 2 and 3 appended: the month across the page boundary stays one group" },
			]}
		>
			{#snippet frame(id)}
				<QueryHarness def={{ ...KIT_FEED_DEF, pageSize: 12 }} rows={v.verein.feed} get={feedGet} {ctx} search={id === "page" ? "?kind=ausgabe&sort=datum&dir=desc&page=2" : "?kind=ausgabe&sort=datum&dir=desc&page=2-3"} continuation="A">
					{#snippet children({ query, snap, demo })}
						<DemoList kind="feed" {query} {snap} index={demo.index} continuation="A" groupByMonth appendMore pagerLabel="Seiten ({id})" />
					{/snippet}
				</QueryHarness>
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<!-- A phone (a 390 frame): „‹ 4 von 30 ›“, then the range and „Pro Seite“. -->
<Story name="Phone" exportName="Phone">
	{#snippet template()}
		<div class="w-[22.375rem] max-w-full">
			<ListContinuation total={1482} shown={50} pageSize={50} page={4} hasMore {pageHref} onPage={() => {}} pageSizes={sizes} onPageSize={() => {}} onMore={() => {}} appendMore {noun} />
		</div>
	{/snippet}
</Story>

<!-- B's last step removes the focused button: focus moves to the end line
     (proven in Chromium by apps/docs/tests/kit/list-query.spec.ts). -->
<Story name="Last step" exportName="LastStep">
	{#snippet template()}
		<ListContinuation form="B" total={1482} shown={lastShown} pageSize={100} page={15} hasMore={lastShown < 1482} onMore={() => (lastShown = 1482)} {noun} />
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Pages with their numbers and the range on screen, a page size the list offers, and the URL names the page: Back, reload and a shared link return to it."
			badWhy="An endless scroll with no button: the footer can never be reached and Find in page only sees what has loaded."
		>
			{#snippet good()}<div class="w-full max-w-2xl"><ListContinuation total={1482} shown={50} pageSize={50} page={4} hasMore {pageHref} onPage={() => {}} pageSizes={sizes} onPageSize={() => {}} {noun} /></div>{/snippet}
			{#snippet bad()}<p class="py-3 text-center text-meta text-ink-500">Lädt beim Scrollen …</p>{/snippet}
		</DoDont>
	{/snippet}
</Story>
