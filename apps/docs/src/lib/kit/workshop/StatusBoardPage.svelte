<script lang="ts">
	/**
	 * The Status board: every kit folder with its MEASURED ladder position.
	 *
	 * Every value here comes from `kit-status.json`, which `apps/docs/scripts/kit-gen.ts`
	 * writes by globbing the repo. Nothing is typed by hand, because a
	 * hand-typed status table is a table that says "stable" about a component
	 * whose test was deleted last month.
	 *
	 * It reads `StatusRow` from `handbuch/generated` directly. It briefly could
	 * not: the interface promised `hasLocalTest` and `guards` while the
	 * generator wrote `hasTest` and no guards, and because the JSON arrives
	 * through a cast, TypeScript could not see it — only the first render did,
	 * with `Cannot read properties of undefined (reading 'length')`. L1 aligned
	 * the two, verified key by key, so the local stand-in type is gone.
	 */
	import {
		status as generatedStatus,
		type StatusRow,
	} from "../handbuch/generated";
	import { STATUS_LABEL, type KitStatus } from "../kit-parameters";
	import ScrollRegion from "../handbuch/ScrollRegion.svelte";
	import CodeText from "../handbuch/CodeText.svelte";
	import { STRINGS } from "../handbuch/strings";

	interface Props {
		/** Show only rows at this rung. Omit for all of them. */
		only?: KitStatus;
	}

	let { only }: Props = $props();

	/**
	 * A reason reads as a sentence in both layouts: the phone list used
	 * first-letter:uppercase and the table did not, so the same reason was
	 * "Needs …" on a phone and "needs …" on a desktop.
	 */
	const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

	/** The ladder, best rung first. */
	const RUNGS: KitStatus[] = ["stable", "gap", "unverified"];

	const TONE: Record<KitStatus, string> = {
		stable: "bg-severity-success-tint text-severity-success-text",
		gap: "bg-severity-warn-tint text-severity-warn-text",
		unverified: "bg-secondary text-ink-700",
	};

	/** `packages/svelte/src/lib/components/ui/button` reads as `ui/button` in a table this narrow. */
	function short(folder: string): string {
		return folder.replace(/^src\/lib\/components\//, "");
	}

	const all = $derived(generatedStatus ?? []);

	const rows = $derived(
		all
			.filter((r: StatusRow) => (only ? r.status === only : true))
			.slice()
			.sort((a: StatusRow, b: StatusRow) => a.folder.localeCompare(b.folder)),
	);

	const counts = $derived.by(() => {
		const tally: Record<KitStatus, number> = {
			stable: 0,
			gap: 0,
			unverified: 0,
		};
		for (const row of all) tally[row.status] += 1;
		return tally;
	});

	/**
	 * A guard as the reader needs it: relative to the component's own folder
	 * (`../overlay-motion/overlay-motion.test.svelte`),
	 * since the Component column already names that folder; a guard under
	 * tests/ keeps its path. Most guards fit one line at 1024 this way.
	 * The full path stays in the title.
	 */
	function guardLabel(guard: string, folder: string): string {
		const dir = /\.(svelte|ts)$/.test(folder) ? folder.replace(/\/[^/]+$/, "") : folder;
		if (guard.startsWith(`${dir}/`)) return guard.slice(dir.length + 1);
		// tests/unit/x.test.ts reads as unit/x.test.ts, as before round 3.
		if (!guard.startsWith("src/")) return guard.replace(/^tests\//, "");
		const from = dir.split("/");
		const to = guard.split("/");
		let common = 0;
		while (common < from.length && from[common] === to[common]) common += 1;
		return [...from.slice(common).map(() => ".."), ...to.slice(common)].join("/");
	}

	/** Evidence present reads quiet; evidence missing is the signal. */
	const YES = "text-ink-500";
	const NO = "text-severity-warn-text font-medium";
	const evidence = (value: boolean | undefined) => (value === true ? "yes" : "no");
</script>

{#if generatedStatus === null}
	<p class="text-ink-500 text-sm">
		<code>kit-status.json</code> has not been generated yet — run
		<code>pnpm kit:gen</code> (or <code>pnpm kit:build</code>, which calls it). Until
		then nothing stands here, on purpose: an empty board is more honest than an
		invented one.
	</p>
{:else}
	<div data-kit-bare class="flex flex-wrap items-center gap-2 text-xs">
		{#each RUNGS as rung (rung)}
			<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 {TONE[rung]}">
				{STATUS_LABEL[rung]}
				<span class="tabular-nums font-semibold">{counts[rung]}</span>
			</span>
		{/each}
	</div>

	<div data-kit-bare data-kit-wide class="@container mt-4">
		<!-- Below a 56rem column (a phone, a tablet beside the sidebar) each row
		     is two lines: the folder with its rung, then the reason and the
		     evidence. Nine columns scrolled sideways showed four of them, mostly
		     "yes yes", with the Reason off-screen. -->
		<ul class="m-0 list-none p-0 @4xl:hidden">
			{#each rows as row (row.folder)}
				<li class="border-hairline flex flex-col gap-1.5 border-b py-3 last:border-0">
					<!-- Name | pill: a long folder wraps at its "/", the pill keeps its column. -->
					<div class="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
						<span class="text-ink-900 font-mono text-xs font-medium"
							><CodeText text={short(row.folder)} /></span
						>
						<span class="inline-flex rounded-full px-2 py-0.5 text-xs whitespace-nowrap {TONE[row.status]}">
							{STATUS_LABEL[row.status]}
						</span>
					</div>
					<p class="text-ink-700 m-0 text-sm">{sentence(row.reason)}</p>
					<dl class="text-ink-500 m-0 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
						{#each [{ k: "Story", v: row.hasStory }, { k: "Page", v: row.hasDoc }, { k: "Own test", v: row.hasLocalTest }] as item (item.k)}
							<div class="flex gap-1">
								<dt>{item.k}</dt>
								<dd class="m-0 {item.v ? 'text-ink-900' : NO}">{evidence(item.v)}</dd>
							</div>
						{/each}
						<div class="flex gap-1">
							<dt>Callers</dt>
							<dd class="text-ink-900 m-0 tabular-nums">{row.callers}</dd>
						</div>
						{#if row.guards.length > 0}
							<div class="flex w-full gap-1">
								<dt>Guards</dt>
								<dd class="m-0 min-w-0">
									{#each row.guards as g (g)}<span class="block font-mono" title={g}
											><CodeText text={guardLabel(g, row.folder)} /></span
										>{/each}
								</dd>
							</div>
						{/if}
					</dl>
				</li>
			{/each}
		</ul>

		<!-- Fixed columns: a long guard list or reason wraps inside its own
		     column instead of pushing the table wider than the page. -->
		<div class="hidden @4xl:block">
			<ScrollRegion label={STRINGS.scroll.table("Status board")} bare>
				<table class="w-full table-fixed border-collapse text-left text-sm">
					<colgroup>
						<!-- Guards get the most room (a unit/ path fits one line from 1024);
						     the Component column fits "BeitragCellDialog.svelte". -->
						<col class="w-[21%]" />
						<col class="w-[10%]" />
						<col class="w-[5%]" />
						<col class="w-[5%]" />
						<col class="w-[7%]" />
						<col class="w-[28%]" />
						<col class="w-[6%]" />
						<col class="w-[18%]" />
					</colgroup>
					<thead>
						<tr class="border-hairline text-ink-500 border-b text-xs">
							<th scope="col" class="py-2 pr-3 font-medium">Component</th>
							<th scope="col" class="py-2 pr-3 font-medium">Status</th>
							<th scope="col" class="py-2 pr-3 font-medium">Story</th>
							<th scope="col" class="py-2 pr-3 font-medium">Page</th>
							<th scope="col" class="py-2 pr-3 font-medium whitespace-nowrap">Own test</th>
							<th scope="col" class="py-2 pr-3 font-medium">Guards</th>
							<th scope="col" class="py-2 pr-3 text-right font-medium">Callers</th>
							<th scope="col" class="py-2 font-medium">Reason</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as row (row.folder)}
							<tr class="border-hairline border-b align-top last:border-0">
								<!-- break-normal: the row header breaks only at the <wbr>
								     points (after / and -, before the extension). -->
								<th scope="row" class="text-ink-900 py-2 pr-3 font-mono text-xs font-medium break-normal"
									><CodeText text={short(row.folder)} /></th
								>
								<td class="py-2 pr-3">
									<span class="inline-flex rounded-full px-2 py-0.5 text-xs whitespace-nowrap {TONE[row.status]}">
										{STATUS_LABEL[row.status]}
									</span>
								</td>
								<td class="py-2 pr-3 {row.hasStory ? YES : NO}">{evidence(row.hasStory)}</td>
								<td class="py-2 pr-3 {row.hasDoc ? YES : NO}">{evidence(row.hasDoc)}</td>
								<td class="py-2 pr-3 {row.hasLocalTest ? YES : NO}">{evidence(row.hasLocalTest)}</td>
								<td class="text-ink-500 py-2 pr-3 font-mono text-xs leading-snug break-normal">
									{#if row.guards.length > 0}
										<!-- One guard per line: a comma-joined list put ", src/…" at
										     the start of a line. -->
										{#each row.guards as g (g)}<span class="block" title={g}
												><CodeText text={guardLabel(g, row.folder)} /></span
											>{/each}
									{:else}
										—
									{/if}
								</td>
								<td class="py-2 pr-3 text-right tabular-nums">{row.callers}</td>
								<td class="text-ink-500 py-2 text-xs">{sentence(row.reason)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</ScrollRegion>
		</div>
	</div>
{/if}
