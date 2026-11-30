<script lang="ts" generics="T">
	/**
	 * A live list query for a Handbuch story: the real controller over the
	 * fixture, an in-memory URL instead of a router (`createDemoQuery`). The
	 * story renders whatever it shows with the controller and its snapshot.
	 */
	import { onDestroy, onMount, untrack, type Snippet } from 'svelte';
	import type { ListQueryController, ListQuerySnapshot } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/controller.js';
	import type { FieldGetter } from '../../../../../../packages/svelte/src/lib/engines/query/matcher.js';
	import type { ListQueryContext, ListQueryDef } from '../../../../../../packages/svelte/src/lib/engines/query/types.js';
	import type { ContinuationForm } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/knobs.js';
	import type { ListFormat } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/list-format.js';
	import { useListFormat } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/use-list-format.js';
	import { createDemoQuery, type DemoQuery } from '../fixtures/list-query/demo.js';

	interface Props {
		def: ListQueryDef;
		rows: readonly T[];
		get?: FieldGetter<T>;
		ctx?: ListQueryContext;
		search?: string;
		latencyMs?: number;
		yearOf?: (row: T) => number;
		customViews?: readonly { id: string; params: string }[];
		/** The continuation the demo answers in (its rows and `more()`). */
		continuation?: ContinuationForm;
		/** Once, after mount: a story starts an interaction (a refine, say). */
		onready?: (demo: DemoQuery<T>) => void;
		children: Snippet<[{ query: ListQueryController<T>; snap: ListQuerySnapshot<T>; demo: DemoQuery<T>; lf: ListFormat }]>;
	}

	let { def, rows, get, ctx, search, latencyMs, yearOf, customViews, continuation, onready, children }: Props = $props();

	/** The list format in effect (the toolbar's locale), for a story that calls a label helper. */
	const lf = useListFormat();
	const demo = untrack(() => createDemoQuery(def, rows, { get, ctx, search, latencyMs, yearOf, customViews, continuation }));
	let snap = $state.raw(demo.query.get());
	$effect(() => demo.query.subscribe((v) => (snap = v)));
	onMount(() => onready?.(demo));
	onDestroy(() => demo.destroy());
</script>

{@render children({ query: demo.query, snap, demo, lf })}
