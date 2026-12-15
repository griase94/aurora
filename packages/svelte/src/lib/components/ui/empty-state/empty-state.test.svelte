<script lang="ts">
	import EmptyState from "./empty-state.svelte";
	import type {
		EmptyCharacter,
		EmptyIllustrationState,
		EmptyStatePose,
		EmptyStateVariant,
	} from "./empty-state.svelte";

	let {
		title,
		description,
		size = "page",
		tone = "brand",
		variant = "empty",
		character,
		onReset,
		withCta = false,
		withIcon = false,
		withIllustration = false,
		pose,
		surface,
		headingLevel = 3,
		live,
	}: {
		title?: string;
		description?: string;
		size?: "page" | "inline";
		tone?: "brand" | "neutral";
		variant?: EmptyStateVariant;
		character?: EmptyCharacter;
		onReset?: () => void;
		withCta?: boolean;
		withIcon?: boolean;
		withIllustration?: boolean;
		pose?: EmptyStatePose;
		surface?: "plain" | "well" | "card";
		/** `null` leaves the prop out, the way a caller before 0.6 did. */
		headingLevel?: 1 | 2 | 3 | 4 | null;
		live?: boolean;
	} = $props();
</script>

<EmptyState
	headingLevel={(headingLevel ?? undefined) as 1 | 2 | 3 | 4}
	{live}
	{title}
	{description}
	{size}
	{tone}
	{variant}
	{onReset}
	{surface}
	{...character ? { character } : {}}
	{...pose ? { pose } : {}}
	illustration={withIllustration ? picture : undefined}
	icon={withIcon ? icon : undefined}
	cta={withCta ? cta : undefined}
/>

{#snippet icon()}
	<svg width="40" height="40"><circle cx="20" cy="20" r="10" /></svg>
{/snippet}
{#snippet cta()}
	<button>Create one</button>
{/snippet}
{#snippet picture(state: EmptyIllustrationState)}
	<svg data-testid="own-picture" data-pose={state.pose} data-variant={state.variant} data-size={state.size}></svg>
{/snippet}
