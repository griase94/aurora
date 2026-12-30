<!--
	The same three options, once per look, as RadioGroup's cards and as an
	OptionGrid: a label of one line, one of two lines and one with a description.
	The browser spec choice-card.spec.ts measures the two against each other.
-->
<script lang="ts">
	import { OptionGrid } from "../option-grid/index.js";
	import { RadioGroup, type ChoiceCardVariant } from "./index.js";

	let { id, looks = ["dot", "ring"] }: { id: string; looks?: ChoiceCardVariant[] } = $props();

	const channels = [
		{ value: "email", label: "Email" },
		{ value: "post", label: "Letter by post to the address in your member profile" },
		{ value: "phone", label: "Phone call", description: "Between nine and five on weekdays" },
	];
	const options = channels.map(({ value, label, description }) => ({ value, label, sub: description }));
</script>

<div class="flex max-w-full flex-wrap gap-8">
	{#each looks as look (look)}
		<form data-look={look} class="flex w-80 max-w-full flex-col gap-6" onsubmit={(e) => e.preventDefault()}>
			<p class="m-0 text-meta text-ink-500">variant="{look}"</p>
			<div data-cards="radio-group">
				<RadioGroup layout="cards" columns={1} variant={look} label="RadioGroup" items={channels} value="email" name="{id}-{look}-items" />
			</div>
			<div data-cards="option-grid">
				<OptionGrid columns={1} variant={look} legend="OptionGrid" {options} value="email" name="{id}-{look}-options" testid="{id}-{look}" />
			</div>
		</form>
	{/each}
</div>
