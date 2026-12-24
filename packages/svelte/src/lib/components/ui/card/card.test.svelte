<script lang="ts">
	/** Test host: a Card with the parts a test asks for, and on request a second one inside. */
	import Card, { type CardProps } from "./Card.svelte";

	let {
		title,
		href,
		parts = [],
		marked = false,
		nested = false,
		emptyTitle = false,
		...props
	}: Omit<CardProps, "title" | "href" | "aside" | "actions" | "children"> & {
		title?: string;
		href?: string;
		parts?: ("aside" | "actions" | "content")[];
		/** The title and the description as snippets. */
		marked?: boolean;
		nested?: boolean;
		/** A title that is there and says nothing. */
		emptyTitle?: boolean;
	} = $props();
</script>

{#snippet name()}Lease <em>12</em>{/snippet}
{#snippet line()}Runs until <strong>May</strong>{/snippet}
{#snippet menu()}<button type="button">Edit</button>{/snippet}
{#snippet foot()}<button type="button">Renew</button>{/snippet}
{#snippet content()}
	<p>Two rooms</p>
	{#if nested}<Card title="Inner">Deep.</Card>{/if}
{/snippet}

<Card
	{...props}
	{...(marked ? { title: name, href } : emptyTitle ? { title: "", href } : title ? { title, href } : {})}
	description={marked ? line : props.description}
	aside={parts.includes("aside") ? menu : undefined}
	actions={parts.includes("actions") ? foot : undefined}
	children={parts.includes("content") || nested ? content : undefined}
	data-testid="card"
/>
