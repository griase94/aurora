<script lang="ts">
	import { Button } from "@aurora/svelte/button";
</script>

<svelte:head><title>Toolshed</title></svelte:head>

<main class="mx-auto max-w-2xl px-4 py-6">
	<h1 class="text-title">Toolshed</h1>
	<p class="mt-2 text-body">What the tool library lends, and to whom.</p>
	<nav class="mt-4 flex flex-wrap gap-3" aria-label="Areas">
		<Button variant="secondary" href="/tools">Tools</Button>
		<Button variant="secondary" href="/settings">Settings</Button>
	</nav>
</main>
