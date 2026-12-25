<script lang="ts">
	import BarList from "./BarList.svelte";
	import { AREAS, type DemoBar } from "./demo-bars.js";

	let { loading = false, own = false }: { loading?: boolean; own?: boolean } = $props();
</script>

{#snippet amount(b: DemoBar)}<b>{b.amount}</b>{/snippet}

<BarList
	label="Result by area"
	items={AREAS.en}
	getKey={(b: DemoBar) => b.id}
	getLabel={(b: DemoBar) => b.name}
	getValue={(b: DemoBar) => b.amount}
	getDetail={(b: DemoBar) => b.detail}
	result={{ label: "All areas", value: 2800 }}
	{loading}
	amount={own ? amount : undefined}
/>
