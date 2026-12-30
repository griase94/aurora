<script lang="ts">
	/** A heading whose page can hold its title out of the bar, as ListHead does. */
	import { handPageTitle } from '../_shared/page-title.js';

	let { title, held }: { title: string; held: boolean } = $props();
	const hand = handPageTitle();
	let heading = $state<HTMLElement | null>(null);
	let claim: ReturnType<NonNullable<typeof hand>> | undefined;
	$effect(() => {
		if (!hand || !heading) return;
		claim = hand(heading, title);
		return () => claim?.leave();
	});
	$effect(() => {
		void heading;
		const now = held;
		claim?.hold(now);
	});
</script>

<h1 bind:this={heading}>{title}</h1>
