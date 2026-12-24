<script lang="ts">
	import BarList from "./BarList.svelte";
	import { AREAS, type DemoBar } from "./demo-bars.js";
</script>

<BarList
	label="Result by area"
	items={AREAS.en}
	getKey={(b: DemoBar) => b.id}
	getLabel={(b: DemoBar) => b.name}
	getValue={(b: DemoBar) => b.amount}
	getDetail={(b: DemoBar) => b.detail}
	result={{ label: "All areas", value: 2800 }}
/>
