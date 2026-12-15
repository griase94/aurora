<script lang="ts">
	import { useFieldControl } from "./index.js";

	let { testid }: { testid: string } = $props();

	const field = useFieldControl(() => ({}));
</script>

<span data-testid={testid}>{field.inField}</span>
