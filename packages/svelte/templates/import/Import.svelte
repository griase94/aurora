<!--
	A file in, a look at what it would do, and the act that does it.

	The page keeps one shape through the whole course: the first card says how it
	stands and has the next step, beside it stands what that is based on. First
	what the file has to hold, then its rows: those that cannot be taken, what
	changes from what to what, and who is new.

	Nothing is written until the reader has seen that. The screen fetches
	nothing and reads no file: checking and importing are posts of their own,
	and their answer is the page with `check`, `result` or `refusal`.
-->
<script lang="ts" module>
	/** A row that cannot be taken. */
	export type ProblemRow = {
		/** The row's number as a spreadsheet shows it: the headings are row 1. */
		row: number;
		/** Who it is about, as far as the row says it. */
		name?: string;
		/** What is wrong and what would be right, in a sentence. */
		reason: string;
	};

	/** Somebody who is here already, with what the file says differently. */
	export type ChangedRow = {
		id: string;
		name: string;
		/** `before` is missing where nothing stood yet, `after` where the file removes it. */
		changes: { label: string; before?: string; after?: string }[];
	};

	export type NewRow = { id: string; name: string; email: string; role?: string };

	/** What the file would do. Every count is of the whole file; the lists may hold only the first of them. */
	export type ImportCheck = {
		/** Posted with the import, so that exactly what was looked at is written. */
		id: string;
		fileName: string;
		added: { count: number; rows: NewRow[]; /** Everyone new as a file, for more of them than the page holds. */ fileHref?: string };
		changed: {
			count: number;
			/** Those that lose a value first: nobody should have to look for them. */
			rows: ChangedRow[];
			/** How many values the file removes, in all its rows. */
			removed?: number;
			/** Every change as a file, for more of them than the page holds. */
			fileHref?: string;
		};
		unchanged: number;
		problems: { count: number; rows: ProblemRow[]; /** The same rows as a file, each with its reason. */ fileHref?: string };
		/** Headings of the file that nothing is read from. */
		unusedColumns?: string[];
	};

	export type ImportAct = "check" | "import";

	/** A post the server refused; why, in a sentence. */
	export type ImportRefusal = { ok: false; act: ImportAct; message: string };

	/** What the import wrote. */
	export type ImportResult = { added: number; changed: number };
</script>

<script lang="ts">
	import { onMount } from "svelte";
	import { announce } from "@aurora/svelte/a11y";
	import { Button } from "@aurora/svelte/button";
	import { Callout } from "@aurora/svelte/callout";
	import { CARD_SURFACE } from "@aurora/svelte/classes";
	import { useAurora } from "@aurora/svelte/context";
	import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
	import { FactsTable, type FactRow } from "@aurora/svelte/facts-table";
	import * as Field from "@aurora/svelte/field";
	import { FileField } from "@aurora/svelte/file-field";
	import { GateReason } from "@aurora/svelte/gate-line";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { Progress } from "@aurora/svelte/progress";
	import { Result } from "@aurora/svelte/result";
	import { StickyActionBar } from "@aurora/svelte/sticky-action-bar";
	import ArrowRight from "@lucide/svelte/icons/arrow-right";
	import CircleCheckBig from "@lucide/svelte/icons/circle-check-big";
	import Download from "@lucide/svelte/icons/download";
	import TriangleAlert from "@lucide/svelte/icons/triangle-alert";

	let {
		listHref,
		newHref,
		exampleHref,
		maxBytes = 5 * 1024 * 1024,
		check,
		result,
		pending = null,
		done = null,
		refusal = null,
		formActions = { check: "?/check", import: "?/import" },
		onact,
	}: {
		/** The list the people go into. */
		listHref: string;
		/** This page from its start, for another file. */
		newHref: string;
		/** A small file with the right headings. */
		exampleHref?: string;
		/** The largest file the server takes, in bytes. */
		maxBytes?: number;
		/** What the file would do; missing until one has been checked. */
		check?: ImportCheck;
		/** What was written, once it is. Hand over `check` with it: the rows that stayed out are still shown. */
		result?: ImportResult;
		/** What is on its way: set it in `onact`, whether or not you take the post over, and keep it until the answer stands on the page. */
		pending?: ImportAct | null;
		/** How many rows are through, of how many; `null` while nobody can say. */
		done?: { rows: number; of: number } | null;
		/** The last post that was refused; `null` otherwise. */
		refusal?: ImportRefusal | null;
		/** Where the two posts go: `file` with the first, `check` (its id) with the second. */
		formActions?: Record<ImportAct, string>;
		/** A post is about to be sent; `event.preventDefault()` takes it over. */
		onact?: (act: ImportAct, event: SubmitEvent) => void;
	} = $props();

	const uid = $props.id();
	const aurora = useAurora();

	/** The state on the left from 45rem of page width, its rows beside it; from 96rem they take two columns where there are two kinds. */
	const COLUMNS = "grid gap-x-8 gap-y-section @[45rem]:grid-cols-[18rem_minmax(0,1fr)] @[52rem]:grid-cols-[22rem_minmax(0,1fr)] @[60rem]:grid-cols-[26rem_minmax(0,1fr)]";
	/** The state and its button stay beside the rows while those are read: under the app's bar, or, higher than the window, with its end in sight. */
	const STAYS =
		"@[45rem]:sticky @[45rem]:top-[min(var(--au-app-shell-inset-top,0px)+1.5rem,100dvh-var(--au-app-shell-inset-bottom,0px)-var(--state-height)-1.5rem)] @[45rem]:self-start";
	let stateHeight = $state(0);
	const BLOCK = "flex min-w-0 flex-col gap-stack";
	const HEADING = "text-title-s font-semibold text-balance text-ink-900";
	const CARD = `${CARD_SURFACE} flex flex-col gap-stack p-(--card-pad)`;
	/** Rows of more than a name and a line of facts, drawn as an EntityList draws its own: the line starts with the text and runs to the edge. */
	const ROWS = `${CARD_SURFACE} ps-(--card-pad)`;
	const ROW = "flex-col gap-1 border-(--hairline) py-3 pe-(--card-pad) not-first:border-t";
	const NAME = "min-w-0 text-lead font-medium break-words text-ink-900";
	/** A button under a list: as wide as the list on a phone, as its words from there on. */
	const UNDER = "grid @[34rem]:flex";
	/** The headings the server reads, and what each one is for. */
	const HEADINGS = [
		{ name: "Name", needed: true, about: "First and last name." },
		{ name: "Email", needed: true, about: "Finds people who are already here, so they are changed and not added twice." },
		{ name: "Role", needed: false, about: "Member, Reviewer or Treasurer. New people without one become members, the others keep theirs." },
		{ name: "Phone", needed: false, about: "With the country code. An empty cell removes the number that is here; without the column every number stays." },
	];
	/** So many rows show what kind they are; the rest is one press away. */
	const FIRST = 5;

	const number = (n: number) => n.toLocaleString(aurora.locale);
	const people = (n: number) => (n === 1 ? "1 person" : `${number(n)} people`);
	const rowsOf = (n: number) => (n === 1 ? "1 row" : `${number(n)} rows`);

	/** A post the browser sends itself is under way. It leaves out a form that is no longer in the page, so the form stays until it has been read. */
	let sending = $state(false);
	/** The post the page shows as on its way. */
	const under = $derived(sending ? null : pending);

	const writes = $derived(check ? check.added.count + check.changed.count : 0);
	const total = $derived(check ? writes + check.unchanged + check.problems.count : 0);

	type Stage = "choose" | "checking" | "checked" | "importing" | "done";
	const stage = $derived<Stage>(
		result ? "done" : under === "check" ? "checking" : !check ? "choose" : under === "import" ? "importing" : "checked",
	);

	const heading = $derived.by(() => {
		if (stage === "choose") return "Start with a file";
		if (stage === "checking") return "Checking the file";
		if (stage === "importing") return `Importing ${people(writes)}`;
		if (writes > 0) return `${people(writes)} can be imported`;
		return check?.problems.count ? "No row can be imported" : "Nothing to import";
	});
	const meaning = $derived.by(() => {
		if (!check) return "";
		const out = check.problems.count;
		if (total === 0) return "The file has no rows under its headings.";
		if (writes === 0) {
			if (out === 0) return "Everyone in the file is already here, just as the file has them.";
			const way = `Put the ${out === 1 ? "row" : "rows"} right in your file${check.problems.fileHref ? `, or download ${out === 1 ? "it" : "them"} here,` : ""} and choose the file again.`;
			return check.unchanged ? `${way} Everyone else in the file is already here.` : way;
		}
		if (out === 0) return "There is nothing to put right in this file.";
		return out === 1 ? "One row cannot be imported until it is put right." : `${rowsOf(out)} cannot be imported until they are put right.`;
	});

	const outcome = $derived.by(() => {
		if (!result) return "";
		const out = check?.problems.count ?? 0;
		const wrote = `${number(result.added)} new, ${number(result.changed)} changed.`;
		return out === 0 ? wrote : `${wrote} ${out === 1 ? "One row was" : `${rowsOf(out)} were`} not imported.`;
	});
	const unused = $derived(check?.unusedColumns?.length ? ` Not used: ${new Intl.ListFormat(aurora.locale).format(check.unusedColumns)}.` : "");
	/** For a reader who does not see the arrow; the space is part of it, or the word runs into the value. */
	const FROM = "from ";
	const TO = "to ";
	const removed = $derived(check?.changed.removed ?? 0);

	/** The rows of the file, counted out: they come to the number a spreadsheet shows. Where nothing can be written, only the kinds there are. */
	const counts = $derived<FactRow[]>(
		check
			? [
					...(writes ? [{ label: "New", value: number(check.added.count), variant: "num" } as const, { label: "Changed", value: number(check.changed.count), variant: "num" } as const] : []),
					...(writes || check.unchanged ? [{ label: "Already the same", value: number(check.unchanged), variant: "num" } as const] : []),
					...(check.problems.count ? [{ label: "Cannot be imported", value: number(check.problems.count), variant: "num" } as const] : []),
					{ label: "Rows in the file", value: number(total), variant: "num", total: true },
				]
			: [],
	);

	/** The refusal the reader has answered with another try: over, although the app may still hold it. */
	let past = $state.raw<ImportRefusal | null>(null);
	const refused = $derived(refusal && refusal !== past && pending === null && !result ? refusal : null);

	let file = $state<File | null>(null);
	/** The page runs its script: only then can the button know that no file is chosen. Before, the field's own check stops the form. */
	let awake = $state(false);
	onMount(() => {
		awake = true;
	});
	const gated = $derived(awake && !file);
	/**
	 * No press counts before this moment: a second one was meant for the first. A post that loads the page holds the next
	 * one for longer, but not for good: the reader may have stopped it. One that an app takes over without `pending`, for a moment.
	 */
	let quietUntil = 0;
	const AFTER_A_POST_MS = 2_000;
	const WHILE_THE_PAGE_LOADS_MS = 10_000;
	$effect(() => {
		// The answer is there, or `pending` says from here on when the next post may go.
		// Another file is another try.
		void [check, refusal, pending, result, file];
		quietUntil = 0;
	});
	const send = (act: ImportAct) => (event: SubmitEvent) => {
		if (pending !== null || performance.now() < quietUntil) {
			event.preventDefault();
			return;
		}
		past = refusal;
		// The browser reads the form right after this event, before the next task. Said before `onact`, which may draw the page at once.
		sending = true;
		setTimeout(() => (sending = false));
		onact?.(act, event);
		if (event.defaultPrevented) sending = false;
		if (pending === null) quietUntil = performance.now() + (event.defaultPrevented ? AFTER_A_POST_MS : WHILE_THE_PAGE_LOADS_MS);
	};

	/**
	 * Each step takes the place of the one before, and the button that led to it is gone: the page is read from the new
	 * heading, or from the file field where the file was refused. A page that a refused post has loaded is read the same way.
	 */
	let stood: Stage | undefined;
	let told: ImportRefusal | null = null;
	$effect(() => {
		const from = stood;
		const moved = from !== undefined && stage !== from;
		const news = refused !== null && refused !== told;
		stood = stage;
		if (news) told = refused;
		if (!moved && !news) return;
		// Another file starts with an empty field; a check that came to nothing keeps the one it was about.
		if (stage === "choose" && from !== "checking" && refused?.act !== "check") file = null;
		// The Result takes the focus itself.
		if (stage === "done") return;
		if (refused?.act === "check" && stage === "choose") {
			document.getElementById(`${uid}-file`)?.focus();
			return;
		}
		const title = document.getElementById(`${uid}-title`);
		title?.focus();
		if (news && refused) announce(`Nothing was imported. ${refused.message}`, { from: title });
	});

	let allAdded = $state(false);
	let allChanged = $state(false);
	let allProblems = $state(false);
	const checked = $derived(check?.id);
	$effect(() => {
		// Another file starts with its first rows again.
		void checked;
		allAdded = allChanged = allProblems = false;
	});
	/** An address may break before its domain and after a dot or a hyphen, not at the letter where a line happens to end. */
	const pieces = (value: string) => value.split(/(?=@)|(?<=[.-])/);
	/** Every row is in the page; those after the first ones wait for a press, or show where no script can answer one. */
	const waits = (i: number, given: number, all: boolean) => !all && given > FIRST + 1 && i >= FIRST;
</script>

{#snippet head(id: string, words: string, count: number, waits = false)}
	<h2 {id} class={HEADING}>{#if waits}<TriangleAlert class="me-1.5 inline size-4.5 align-[-0.15em] text-severity-warn-text" aria-hidden="true" />{/if}{words} <span class="font-normal text-ink-500 tabular-nums">{number(count)}</span></h2>
{/snippet}

<!-- What a list leaves out: first a press, then, where the file holds more than the page was given, a word about it. -->
{#snippet rest(name: string, given: number, count: number, all: boolean, set: (all: boolean) => void)}
	{@const more = given > FIRST + 1}
	{#if given < count}
		<p class="text-meta text-ink-500">
			{#if more && !all}<span class="noscript:hidden">These are the first {number(FIRST)} of {number(count)}.</span>{/if}
			<span class={more && !all ? "hidden noscript:inline" : undefined}>{given === 1 ? "This is the first" : `These are the first ${number(given)}`} of {number(count)}.</span>
		</p>
	{/if}
	{#if more}
		<!-- One button for both ways, so the focus keeps its place. -->
		<div class="{UNDER} noscript:hidden"><Button variant="outline" onclick={() => set(!all)}>{all ? "Show fewer" : given === count ? `Show all ${number(count)}` : `Show ${number(given - FIRST)} more`}<span class="sr-only">{` ${name}`}</span></Button></div>
	{/if}
{/snippet}

<!-- The parts of a value that is too long for its line stand under each other. -->
{#snippet value(words: string)}<bdi>{#each pieces(words) as piece, i (i)}{#if i > 0}<wbr />{/if}{piece}{/each}</bdi>{/snippet}

{#snippet nothing(message: string)}
	<!-- Quiet: it is spoken with the heading that takes the focus. -->
	<Callout role="note" tone="critical" title="Nothing was imported" subtitle={message} />
{/snippet}

{#snippet problems(of: ImportCheck)}
	<section class={BLOCK} aria-labelledby="{uid}-problems">
		{@render head(`${uid}-problems`, stage === "done" ? "Not imported" : "Cannot be imported", of.problems.count, true)}
		<ul role="list" class={ROWS}>
			{#each of.problems.rows as at, i (at.row)}
				<li class={[ROW, waits(i, of.problems.rows.length, allProblems) ? "hidden noscript:flex" : "flex"]}>
					<p class="flex flex-wrap items-baseline justify-between gap-x-4">
						<span class={NAME}><bdi>{at.name ?? "No name"}</bdi></span>
						<span class="text-meta text-ink-500 tabular-nums">Row {number(at.row)}</span>
					</p>
					<p class="text-body text-pretty break-words text-ink-700">{at.reason}</p>
				</li>
			{/each}
		</ul>
		{@render rest("rows that cannot be imported", of.problems.rows.length, of.problems.count, allProblems, (all) => (allProblems = all))}
		{#if of.problems.fileHref}
			<div class={UNDER}><Button variant="outline" href={of.problems.fileHref} download><Download aria-hidden="true" />Download {of.problems.count === 1 ? "this row" : `all ${rowsOf(of.problems.count)}`} to put right</Button></div>
		{/if}
	</section>
{/snippet}

<!-- Back from the page the post led to, on a page the browser had kept. -->
<svelte:window onpageshow={() => (quietUntil = 0)} />

<PageShell width="wide">
	<PageHeader title="Import people" back={{ href: listHref, label: "People" }} />

	<!-- In one column the last rows can scroll out from under the pinned button. -->
	<div class={[COLUMNS, stage === "checked" && writes > 0 && "pb-[calc(6rem+var(--fab-overhang,0px))] @[45rem]:pb-0"]}>
		<section bind:clientHeight={stateHeight} style:--state-height="{stateHeight}px" class="{BLOCK} {STAYS}" aria-labelledby={stage === "done" ? undefined : `${uid}-title`}>
			{#if stage !== "done"}
				<!-- Focused only from the script, to be read. -->
				<!-- A new element for every step: one that has the focus already would not be read again. -->
				{#key stage}<h2 id="{uid}-title" tabindex="-1" class={HEADING}>{heading}</h2>{/key}
			{/if}
			<div class={CARD}>
				{#if result}
					<Result
						title="{people(result.added + result.changed)} imported"
						headingLevel={2}
						size="sm"
						align="start"
						focusTitle
					>
						{outcome}
						{#snippet actions()}
							<Button href={listHref}>See all people</Button>
							<Button variant="secondary" href={newHref}>Import another file</Button>
						{/snippet}
					</Result>
				{:else if stage === "choose"}
					<!-- What was checked is gone, so the import could not go on: the file is needed once more. -->
					{#if refused?.act === "import"}{@render nothing(refused.message)}{/if}
					<form method="POST" enctype="multipart/form-data" action={formActions.check} class="flex flex-col gap-stack" onsubmit={send("check")}>
						<Field.Root for="{uid}-file" name="file" required error={refused?.act === "check" ? refused.message : undefined} errorKey={refused}>
							<Field.Label>File</Field.Label>
							<FileField bind:value={file} accept=".csv,.xlsx" {maxBytes} />
						</Field.Root>
						<p class="text-meta text-pretty text-ink-500">You see what the file changes before anything is written.</p>
						<div class="flex flex-col gap-1.5">
							<Button type="submit" {gated} aria-describedby={gated ? `${uid}-why` : undefined} onclick={() => { if (gated) document.getElementById(`${uid}-file`)?.focus(); }}>Check the file</Button>
							{#if gated}<GateReason id="{uid}-why" live={false}>Choose a file first.</GateReason>{/if}
						</div>
					</form>
				{:else if stage === "checking"}
					<Progress label="Reading {file?.name ?? 'the file'}" value={done?.rows ?? null} max={done?.of} delay="none" />
					<p class="text-meta text-pretty text-ink-500">Nothing is written yet.</p>
				{:else if check}
					{#if refused?.act === "import"}{@render nothing(refused.message)}{/if}
					<div class="flex gap-2">
						{#if writes === 0 && check.problems.count === 0 && total > 0}<CircleCheckBig class="mt-0.5 size-4 shrink-0 text-severity-success-text" aria-hidden="true" />{/if}
						<p class="min-w-0 text-body text-pretty text-ink-700">{meaning} {#if removed}<span class="font-medium text-ink-900">{removed === 1 ? "One value is removed" : `${number(removed)} values are removed`}, see Changed.</span>{/if}</p>
					</div>
					<FactsTable rows={counts} />
					<p class="text-meta text-pretty break-words text-ink-500">
						From <bdi>{check.fileName}</bdi>. People who are not in it stay as they are.{unused}{writes > 0 && stage === "checked" && !refused ? " Nothing is written until you import." : ""}
					</p>
					<!-- The work takes the place of the buttons, at their height: the rows beside and under it stand still. -->
					<div class={["flex flex-col gap-3", writes > 0 && "@[45rem]:min-h-25", stage !== "importing" && "@[34rem]:items-end @[45rem]:items-stretch"]}>
						{#if stage === "importing"}
							<Progress label="Importing" value={done?.rows ?? null} max={done?.of} readout="of" delay="none" />
							<p class="text-meta text-pretty text-ink-500">You can leave this page, the import goes on. Everyone is in the list once it is through.</p>
						{:else if writes > 0}
							<!-- In one column it is the page's foot, in sight while the rows are read; there is one of it at every width. -->
							<StickyActionBar desktop="static" staticFrom="@45rem">
								<form method="POST" action={formActions.import} class="flex flex-col @[34rem]:items-end @[45rem]:items-stretch" onsubmit={send("import")}>
									<input type="hidden" name="check" value={check.id} />
									<Button type="submit">Import {people(writes)}</Button>
								</form>
							</StickyActionBar>
							<Button variant="secondary" href={newHref}>Choose another file</Button>
						{:else if check.problems.count || total === 0}
							<Button href={newHref}>Choose another file</Button>
						{:else}
							<Button href={listHref}>See all people</Button>
							<Button variant="secondary" href={newHref}>Choose another file</Button>
						{/if}
					</div>
				{/if}
			</div>
		</section>

		{#if result}
			{#if check?.problems.count}<div class="max-w-[48rem]">{@render problems(check)}</div>{/if}
		{:else if !check}
			<section class="{BLOCK} max-w-[40rem]" aria-labelledby="{uid}-needs">
				<div class="flex flex-col gap-1">
					<h2 id="{uid}-needs" class={HEADING}>What the file needs</h2>
					<p class="text-body text-pretty text-ink-700">One row for each person, and these headings in the first row, in any order.</p>
				</div>
				<ul role="list" class={ROWS}>
					{#each HEADINGS as column (column.name)}
						<li class="flex {ROW}">
							<p class="flex flex-wrap items-baseline justify-between gap-x-4">
								<span class={NAME}>{column.name}</span>
								<span class="text-meta text-ink-500">{column.needed ? "Needed" : "Can be left out"}</span>
							</p>
							<p class="text-body text-pretty text-ink-700">{column.about}</p>
						</li>
					{/each}
				</ul>
				{#if exampleHref}<div class={UNDER}><Button variant="outline" href={exampleHref} download><Download aria-hidden="true" />Download an example file</Button></div>{/if}
			</section>
		{:else}
			{@const left = check.problems.count > 0 || check.changed.count > 0}
			<div class={["grid content-start items-start gap-x-8 gap-y-section", left && check.added.count > 0 ? "@[96rem]:grid-cols-2" : "max-w-[48rem]"]}>
				{#if left}
					<div class="flex min-w-0 flex-col gap-section">
						{#if check.problems.count}{@render problems(check)}{/if}
						{#if check.changed.count}
							<section class={BLOCK} aria-labelledby="{uid}-changed">
								{@render head(`${uid}-changed`, "Changed", check.changed.count)}
								<!-- One grid for all of them, so the values stand on the same edges from person to person. -->
								<div class="@container">
								<ul role="list" class="{ROWS} grid grid-cols-[fit-content(5.5rem)_minmax(0,1fr)] gap-x-3 @[24rem]:grid-cols-[fit-content(8rem)_minmax(0,1fr)]">
									{#each check.changed.rows as at, i (at.id)}
										<li class={["col-span-full grid-cols-subgrid gap-y-1 border-(--hairline) py-3 pe-(--card-pad) not-first:border-t", waits(i, check.changed.rows.length, allChanged) ? "hidden noscript:grid" : "grid"]}>
											<p class="col-span-full {NAME}"><bdi>{at.name}</bdi></p>
											<!-- What stood there and what comes: under each other on a phone, in two columns where the list is wide enough, so the arrows stand on one edge at every width. -->
											<dl class="col-span-full grid grid-cols-subgrid gap-y-1">
												{#each at.changes as change (change.label)}
													<div class="col-span-full grid grid-cols-subgrid text-body">
														<dt class="min-w-16 break-words text-ink-500">{change.label}</dt>
														<dd class="grid min-w-0 content-start items-baseline gap-x-2 text-ink-900 @[28rem]:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] @[34rem]:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
															{#if change.after === undefined}
																<del class="min-w-0 break-words text-ink-500">{@render value(change.before ?? "")}</del>
																<span class="ps-5.5 font-medium">removed</span>
															{:else}
																<span class="min-w-0 break-words text-ink-500"><span class="sr-only">{FROM}</span>{@render value(change.before ?? "empty")}</span>
																<span class="inline-flex min-w-0 items-baseline gap-2">
																	<ArrowRight class="size-3.5 shrink-0 translate-y-0.5 text-ink-500 rtl:rotate-180" aria-hidden="true" />
																	<span class="min-w-0 break-words"><span class="sr-only">{TO}</span>{@render value(change.after)}</span>
																</span>
															{/if}
														</dd>
													</div>
												{/each}
											</dl>
										</li>
									{/each}
								</ul>
								</div>
								{@render rest("changed people", check.changed.rows.length, check.changed.count, allChanged, (all) => (allChanged = all))}
								{#if check.changed.fileHref}
									<div class={UNDER}><Button variant="outline" href={check.changed.fileHref} download><Download aria-hidden="true" />Download {check.changed.count === 1 ? "this change" : `all ${number(check.changed.count)} changes`}</Button></div>
								{/if}
							</section>
						{/if}
					</div>
				{/if}
				{#if check.added.count}
					<section class={BLOCK} aria-labelledby="{uid}-added">
						{@render head(`${uid}-added`, "New", check.added.count)}
						<EntityList label="New people">
							{#each check.added.rows as at, i (at.id)}
								<EntityRow role="listitem" title={at.name} class={waits(i, check.added.rows.length, allAdded) ? "hidden noscript:block" : undefined}>
									{#snippet meta()}<span class="truncate">{at.email}</span>{#if at.role}<span>{at.role}</span>{/if}{/snippet}
								</EntityRow>
							{/each}
						</EntityList>
						{@render rest("new people", check.added.rows.length, check.added.count, allAdded, (all) => (allAdded = all))}
						{#if check.added.fileHref}
							<div class={UNDER}><Button variant="outline" href={check.added.fileHref} download><Download aria-hidden="true" />Download {check.added.count === 1 ? "this person" : `all ${number(check.added.count)} new people`}</Button></div>
						{/if}
					</section>
				{/if}
			</div>
		{/if}
	</div>
</PageShell>
