<script lang="ts">
	/**
	 * Test host of the German golden test: one showcase entry, every snippet it
	 * has (playground at its defaults, demos, rules, matrix cells, tile,
	 * poster), under the German configuration (German messages, de-DE, EUR,
	 * Europe/Berlin, a frozen today): what the reference app provides at its
	 * root. On the snapshot's commit the host set the two packs that existed
	 * then (field, selection bar); every other German came from core.
	 */
	import type { Snippet } from 'svelte';
	import { provideAurora } from '../components/ui/_shared/aurora-context.js';
	import { de } from './de/index.js';

	type Args = Record<string, string | number | boolean | undefined>;
	interface Entry {
		playground: Snippet<[Args]>;
		demos?: { render: Snippet }[];
		rules?: { good: Snippet; bad: Snippet }[];
		matrix?: { rows: string[]; states: string[]; cell: Snippet<[string, never]> };
		tile?: Snippet;
		poster?: Snippet;
	}

	let { entry, args }: { entry: Entry; args: Args } = $props();

	provideAurora({
		locale: 'de-DE',
		currency: 'EUR',
		timeZone: 'Europe/Berlin',
		today: () => '2026-03-15',
		messages: de
	});
</script>

<section data-golden="playground">{@render entry.playground(args)}</section>
{#each entry.demos ?? [] as demo, i (i)}
	<section data-golden="demo">{@render demo.render()}</section>
{/each}
{#each entry.rules ?? [] as rule, i (i)}
	<section data-golden="good">{@render rule.good()}</section>
	<section data-golden="bad">{@render rule.bad()}</section>
{/each}
{#if entry.matrix}
	{#each entry.matrix.rows as row (row)}
		{#each entry.matrix.states as state (state)}
			<section data-golden="cell">{@render entry.matrix.cell(row, state as never)}</section>
		{/each}
	{/each}
{/if}
{#if entry.tile}<section data-golden="tile">{@render entry.tile()}</section>{/if}
{#if entry.poster}<section data-golden="poster">{@render entry.poster()}</section>{/if}
