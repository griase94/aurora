<!-- The size and density rows of the token list as one table: a value per
     density and pointer. Read from the list itself (@aurora/tokens/tokens), so
     the page cannot drift from the generated stylesheet. -->
<script lang="ts">
	import { CORE_TOKENS, type TokenDef } from "@aurora/tokens/tokens";

	interface Props {
		/** The table's accessible name. */
		caption: string;
	}
	let { caption }: Props = $props();

	const rows = CORE_TOKENS.filter((t) => t.group === "Size" || t.group === "Density");

	/** A value with its coarse-pointer value beside it, and the one from 48rem, where they differ. */
	const pair = (fine: string, coarse?: string, wide?: string) =>
		[
			coarse === undefined || coarse === fine ? fine : `${fine} / ${coarse}`,
			...(wide === undefined || wide === fine ? [] : [`${wide} from 48rem`]),
		].join(", ");
	const comfortable = (t: TokenDef) => pair(t.light, t.coarse, t.wide);
	const scoped = (t: TokenDef, d: "compact" | "touch") => {
		const v = t.density?.[d];
		return v ? pair(v.value, v.coarse, v.wide) : "";
	};
</script>

<!-- A scroll the table needs on a phone must take focus (axe scrollable-region-focusable). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="overflow-x-auto" tabindex="0" role="region" aria-label={caption}>
	<table class="text-body w-full border-collapse text-start">
		<caption class="sr-only">{caption}</caption>
		<thead>
			<tr class="border-hairline text-ink-500 text-meta border-b">
				<th scope="col" class="py-2 pe-4 text-start font-medium">Token</th>
				<th scope="col" class="py-2 pe-4 text-start font-medium">Comfortable</th>
				<th scope="col" class="py-2 pe-4 text-start font-medium">Compact</th>
				<th scope="col" class="py-2 pe-4 text-start font-medium">Touch</th>
				<th scope="col" class="py-2 text-start font-medium">What it is for</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as t (t.name)}
				<tr class="border-hairline border-b align-top" data-density-token={t.name}>
					<th scope="row" class="py-2 pe-4 font-normal whitespace-nowrap"><code class="text-meta">--{t.name}</code></th>
					<td class="text-ink-900 py-2 pe-4 whitespace-nowrap tabular-nums">{comfortable(t)}</td>
					<td class="text-ink-700 py-2 pe-4 whitespace-nowrap tabular-nums">{scoped(t, "compact")}</td>
					<td class="text-ink-700 py-2 pe-4 whitespace-nowrap tabular-nums">{scoped(t, "touch")}</td>
					<td class="text-ink-700 py-2">{t.description}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
