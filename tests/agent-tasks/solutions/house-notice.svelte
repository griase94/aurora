<script lang="ts">
	import { Callout } from "@aurora/svelte/callout";

	let { title, text }: { title: string; text: string } = $props();
</script>

<Callout tone="info" {title} subtitle={text} />
