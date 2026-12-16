<script lang="ts">
	import * as Field from "../field/index.js";
	import { RadioGroup } from "./index.js";

	let {
		inField = false,
		labelable = false,
		refuse = false,
		onValueChange,
	}: {
		inField?: boolean;
		labelable?: boolean;
		refuse?: boolean;
		onValueChange?: (v: string | null) => void;
	} = $props();

	const plans = [
		{ value: "monthly", label: "Monthly", description: "Billed on the first." },
		{ value: "yearly", label: "Yearly" },
		{ value: "lifetime", label: "Lifetime", disabled: "Not offered this year" },
	];
	let plan = $state<string | null>(null);
</script>

{#if inField}
	<Field.Root {labelable} required description="You can change it later.">
		<Field.Label>Plan</Field.Label>
		<RadioGroup items={plans} bind:value={plan} />
	</Field.Root>
{:else}
	<RadioGroup
		label="Plan"
		name="plan"
		required
		items={plans}
		bind:value={() => plan, (v) => (plan = refuse ? plan : v)}
		{onValueChange}
	/>
{/if}
