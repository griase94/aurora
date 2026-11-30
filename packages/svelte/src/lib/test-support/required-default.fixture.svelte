<script lang="ts">
	// Test fixture (not exported from the kit): a prop the type requires and the
	// destructuring also defaults, for the Handbook generator's "required, even
	// with a default" reading (tests/unit/kit-index.test.ts).
	let {
		tone = 'default',
		label
	}: {
		tone: 'default' | 'warn';
		label: string;
	} = $props();
</script>

<p data-tone={tone}>{label}</p>
