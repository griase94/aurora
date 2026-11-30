<script lang="ts">
	import ScrollRegion from "./ScrollRegion.svelte";
	import { contrast } from "./generated";
	import { STRINGS } from "./strings";

	interface Props {
		/**
		 * The palette this table reports on. It is matched against the `mode`
		 * of each generated row, which kit-gen copies from MODES in
		 * tests/unit/helpers/aurora-tokens.ts.
		 */
		mode: "Light" | "Dark";
	}

	let { mode }: Props = $props();

	const T = STRINGS.contrast;

	const rows = $derived((contrast ?? []).filter((r) => r.mode === mode));
</script>

{#if contrast === null}
	<p class="text-ink-500 text-sm">
		{STRINGS.common.notGenerated.before} <code>{STRINGS.common.notGenerated.command}</code>
		{STRINGS.common.notGenerated.after}
	</p>
{:else}
	<p data-kit-bare class="text-ink-500 mb-2 text-sm" style="max-width: 65ch">
		{T.intro.count(rows.length)}
		{T.intro.before} <code>tests/unit/helpers/aurora-contrast-pairs.ts</code>{T.intro.middle}
		<code>aurora-theme-contrast.test.ts</code>{T.intro.after}
	</p>
	<ScrollRegion label={STRINGS.scroll.contrast(mode)} bare>
		<table class="w-full border-collapse text-sm">
			<thead>
				<tr class="border-hairline text-ink-500 border-b text-left text-xs">
					<th class="py-2 pr-4 font-medium">{T.pair}</th>
					<th class="py-2 pr-4 font-medium">{T.role}</th>
					<th class="py-2 pr-4 font-medium">{T.floor}</th>
					<th class="py-2 pr-4 font-medium">{T.measured}</th>
					<th class="py-2 font-medium">{T.lc}</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as row (row.name)}
					<tr class="border-hairline border-b last:border-0">
						<td class="py-2 pr-4">
							<span class="inline-flex items-center gap-2">
								<!-- A two-tone block, not a glyph: the pair's ground with its
									 ink as a solid bar across the middle. It used to be an
									 "Aa" set in the pair's own ink at 12 px — and the four
									 ink-300 pairs sit below the text floor ON PURPOSE, so axe
									 (contrast on) flagged the page documenting them. A bar is
									 not text, so no contrast rule applies to it, and no colour
									 had to be darkened to get there. The ratio stays as text
									 in its own cell; the swatch is a redundant picture of it,
									 hence aria-hidden. -->
								<span
									aria-hidden="true"
									data-kit-swatch
									class="border-hairline inline-flex size-6 shrink-0 items-center justify-center overflow-hidden rounded border"
									style="background: {row.bg}"
									><span class="block h-2 w-4 rounded-[1px]" style="background: {row.fg}"
									></span></span
								>
								{row.name}
							</span>
						</td>
						<td class="text-ink-500 py-2 pr-4 text-xs">{T.roles[row.role] ?? row.role}</td>
						<td class="py-2 pr-4 text-xs tabular-nums">{row.floor.toFixed(2)}:1</td>
						<td class="py-2 pr-4 text-xs tabular-nums">
							<span
								class={row.measured >= row.floor
									? "text-severity-success-text"
									: "text-severity-critical-text"}>{row.measured.toFixed(2)}:1</span
							>
						</td>
						<td class="py-2 text-xs tabular-nums">
							{row.lcMeasured}
							<span class="text-ink-500">{T.pin(row.lcPin)}</span>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</ScrollRegion>
{/if}
