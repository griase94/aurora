<script lang="ts">
	import { docsHref, TOP } from "./links";
	import { STRINGS } from "./strings";
	import { status } from "./generated";

	/**
	 * How far the kit is, as one measured sentence that hands over to the
	 * Status board. It used to be four big numbers with small labels and a
	 * pink link under them: the hero-metric template. The
	 * numbers are the same; the board holds the per-folder evidence.
	 */
	const T = STRINGS.start.stats;
	const rows = $derived(status ?? []);
	const stable = $derived(rows.filter((r) => r.status === "stable").length);
	const withStory = $derived(rows.filter((r) => r.hasStory).length);
	const withDoc = $derived(rows.filter((r) => r.hasDoc).length);
</script>

{#if status === null}
	<p class="text-ink-500 text-sm">
		{STRINGS.common.notGenerated.before} <code>{STRINGS.common.notGenerated.command}</code>
		{STRINGS.common.notGenerated.after}
	</p>
{:else}
	<p data-kit-bare class="not-prose text-ink-900 m-0 max-w-[34rem] text-base leading-relaxed text-pretty tabular-nums">
		<strong class="font-semibold">{T.stable(stable, rows.length)}</strong>
		{T.areStable}
		{T.rest(withStory, withDoc)}
		<a
			class="text-primary-text focus-visible:ring-ring rounded-sm underline underline-offset-4 hover:decoration-2 focus-visible:ring-2 focus-visible:outline-hidden"
			href={docsHref("workshop-status-board--docs")}
			target={TOP}>{T.board}</a
		>
		{T.boardAfter}
		<code class="bg-secondary text-ink-900 rounded px-1 py-px font-mono text-[0.8125em]"><span class="kit-nb">pnpm kit:gen</span></code>.
	</p>
{/if}
