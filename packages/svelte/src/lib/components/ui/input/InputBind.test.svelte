<script lang="ts">
	import Input from "./input.svelte";
	let { type = "number" }: { type?: "number" | "text" } = $props();
	let v = $state<string | number | null | undefined>(undefined);
</script>

<Input {type} bind:value={v} clearable data-testid="field" />
<output data-testid="out">{typeof v}:{String(v)}</output>
