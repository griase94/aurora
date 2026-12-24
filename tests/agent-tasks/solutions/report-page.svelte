<script lang="ts">
	import PublicSubmission from "$lib/screens/public-submission/PublicSubmission.svelte";
	import type { PageProps } from "./$types";

	let { form }: PageProps = $props();
</script>

<svelte:head><title>Report a broken tool · Toolshed</title></svelte:head>

<main>
	<PublicSubmission {form} />
</main>
