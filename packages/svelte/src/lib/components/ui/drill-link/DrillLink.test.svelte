<script lang="ts">
	import DrillLink, { type DrillLinkTone } from './DrillLink.svelte';

	let {
		tone = undefined,
		back = false,
		fold = false,
		open = undefined,
		form = 'a',
		label = 'Alle Ausgaben',
		onclick = () => {}
	}: {
		tone?: DrillLinkTone;
		back?: boolean;
		fold?: boolean;
		open?: boolean;
		/** span: inside a legacy `cs-host` row; host-span: inside a row marked only with data-chevron-host. */
		form?: 'a' | 'button' | 'span' | 'host-span';
		label?: string;
		onclick?: (e: MouseEvent) => void;
	} = $props();
</script>

{#if form === 'a'}
	{#if back}
		<DrillLink href="/app/ausgaben" {tone} back {fold}>{label}</DrillLink>
	{:else}
		<DrillLink href="/app/ausgaben" {tone} {open} {fold}>{label}</DrillLink>
	{/if}
{:else if form === 'button'}
	<DrillLink {onclick} {tone} {open}>{label}</DrillLink>
{:else if form === 'host-span'}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- static test fixture -->
	<a href="/app/inbox" data-chevron-host data-testid="row">
		<span>Row</span>
		<DrillLink {tone}>{label}</DrillLink>
	</a>
{:else}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- static test fixture -->
	<a href="/app/inbox" class="cs-host" data-testid="row">
		<span>Row</span>
		<DrillLink {tone}>{label}</DrillLink>
	</a>
{/if}
