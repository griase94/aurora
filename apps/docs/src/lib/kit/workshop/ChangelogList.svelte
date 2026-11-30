<script lang="ts">
	/**
	 * What changed in the kit, per folder, from `kit-changelog.json`.
	 *
	 * The entries are git log subjects — the repo's own record, not a
	 * hand-curated one. A hand-curated changelog is a changelog somebody stops
	 * curating; this one cannot fall behind the commits because it IS the
	 * commits.
	 */
	import { changelog, type ChangelogRow } from "../handbuch/generated";

	interface Props {
		/** How many commits to show per folder. */
		limit?: number;
	}

	let { limit = 5 }: Props = $props();

	function short(folder: string): string {
		return folder.replace(/^src\/lib\/components\//, "");
	}

	const rows = $derived(
		(changelog ?? [])
			.filter((row: ChangelogRow) => row.entries.length > 0)
			.slice()
			.sort((a: ChangelogRow, b: ChangelogRow) => {
				// Most recently touched first: the folder someone is working on is
				// the folder someone is looking for.
				const newest = (r: ChangelogRow) => r.entries[0]?.date ?? "";
				return newest(b).localeCompare(newest(a));
			}),
	);
</script>

{#if changelog === null}
	<p class="text-ink-500 text-sm">
		<code>kit-changelog.json</code> has not been generated yet — run
		<code>pnpm kit:gen</code>.
	</p>
{:else if rows.length === 0}
	<p class="text-ink-500 text-sm">
		History is not available in this build.
	</p>
{:else}
	<div class="flex flex-col gap-6">
		{#each rows as row (row.folder)}
			<section>
				<h3 class="text-ink-900 text-sm font-semibold">{short(row.folder)}</h3>
				<ul class="mt-2 flex flex-col gap-1.5">
					{#each row.entries.slice(0, limit) as entry (entry.sha)}
						<li class="flex gap-3 text-sm">
							<span class="text-ink-500 shrink-0 tabular-nums">{entry.date}</span>
							<span class="text-ink-700">{entry.subject}</span>
						</li>
					{/each}
				</ul>
				{#if row.entries.length > limit}
					<p class="text-ink-500 mt-1.5 text-xs">
						… and {row.entries.length - limit} more.
					</p>
				{/if}
			</section>
		{/each}
	</div>
{/if}
