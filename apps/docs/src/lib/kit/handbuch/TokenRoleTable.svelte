<!-- The roles of the token list as a table: the token, what it is for and the
     old names that still resolve to it. Read from the list itself
     (@aurora/tokens/tokens), so a page cannot drift from the stylesheet. -->
<script lang="ts">
	import { AURORA_TOKENS, type TokenDef } from "@aurora/tokens/tokens";

	interface Props {
		/** `core`: the same in every brand. `brand`: the slots of the brand contract. */
		owner: TokenDef["owner"];
		/** The table's accessible name. */
		caption: string;
	}
	let { owner, caption }: Props = $props();

	/** The owner's tokens by section, in list order. */
	const groups = $derived.by(() => {
		const mine = AURORA_TOKENS.filter((t) => t.owner === owner);
		const names = mine.map((t) => t.group).filter((g, i, all) => all.indexOf(g) === i);
		return names.map((g) => [g, mine.filter((t) => t.group === g)] as const);
	});
</script>

<!-- A scroll the table needs on a phone must take focus (axe scrollable-region-focusable). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="overflow-x-auto" tabindex="0" role="region" aria-label={caption}>
	<table class="text-body w-full border-collapse text-left">
		<caption class="sr-only">{caption}</caption>
		<thead>
			<tr class="border-hairline text-ink-500 text-meta border-b">
				<th scope="col" class="py-2 pr-4 font-medium">Token</th>
				<th scope="col" class="py-2 pr-4 font-medium">Tier</th>
				<th scope="col" class="py-2 pr-4 font-medium">What it is for</th>
				<th scope="col" class="py-2 font-medium">Old names</th>
			</tr>
		</thead>
		{#each groups as [group, tokens] (group)}
			<tbody>
				<tr>
					<th scope="colgroup" colspan="4" class="text-ink-900 text-meta pt-5 pb-1 font-semibold">
						{group}
					</th>
				</tr>
				{#each tokens as t (t.name)}
					<tr class="border-hairline border-b align-top">
						<th scope="row" class="py-2 pr-4 font-normal whitespace-nowrap">
							<span class="inline-flex items-center gap-2">
								{#if t.type === "color"}
									<span
										aria-hidden="true"
										class="rounded-inner shadow-elev-0 inline-block size-4 shrink-0"
										style="background: var(--{t.name})"
									></span>
								{/if}
								<code class="text-meta">--{t.name}</code>
							</span>
						</th>
						<td class="text-ink-500 text-meta py-2 pr-4">{t.tier}</td>
						<td class="text-ink-700 py-2 pr-4">{t.description}</td>
						<td class="text-ink-500 text-meta py-2">
							{#each t.aliases ?? [] as alias, i (alias)}
								{#if i > 0}<span aria-hidden="true">, </span>{/if}<code>--{alias}</code>
							{/each}
						</td>
					</tr>
				{/each}
			</tbody>
		{/each}
	</table>
</div>
