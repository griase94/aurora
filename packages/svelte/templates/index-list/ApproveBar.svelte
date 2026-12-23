<!--
	The bar ListHead shows while claims are being picked: how many, what they
	add up to, what is unusual about them, every claim on screen at once, and
	the one commit.

	SelectionBar docks itself to the window's bottom edge, so the bar leaves
	ListHead's line empty; the line then says what can be picked.
-->
<script lang="ts" module>
	import type { ListHeadSelection } from "@aurora/svelte/list-toolbar";

	/** What the screen hands ListHead as `selection`. */
	export interface ApproveSelection extends ListHeadSelection {
		/** What the picked claims add up to, in cents. */
		pickedCents: number;
		/** How many of the picked claims have no receipt: an approval should not pass them unseen. */
		missingProof: number;
		/** How many claims on screen can be picked at all. */
		pickable: number;
		/** The approval is on its way. */
		approving: boolean;
		onApprove: () => void;
	}
</script>

<script lang="ts">
	import { MediaQuery } from "svelte/reactivity";
	import { useAurora } from "@aurora/svelte/context";
	import { formatCount } from "@aurora/svelte/list-query";
	import { allOpenMixed } from "@aurora/svelte/list-toolbar";
	import { formatMoney } from "@aurora/svelte/money-display";
	import { SelectionBar } from "@aurora/svelte/selection-bar";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import FileX from "@lucide/svelte/icons/file-x";

	let {
		count,
		pickedCents,
		missingProof,
		pickable,
		approving,
		onApprove,
		onExit,
		allOpenLabel,
		allOpenChecked,
		allOpenIndeterminate,
		onToggleAllOpen,
	}: ApproveSelection = $props();

	const aurora = useAurora();
	// Below `md` ListHead's own title line holds the "all" box.
	const wide = new MediaQuery("width >= 48rem", true);

	const amount = $derived(formatMoney(pickedCents, "auto", { locale: aurora.locale, currency: aurora.currency }));
	const commitLabel = $derived(count === 0 ? "Approve claims" : `Approve ${formatCount(count, aurora.locale)} ${count === 1 ? "claim" : "claims"}`);
</script>

{#snippet unusual()}
	<!-- The pill the rows wear, so it is known at a glance. -->
	<StatusPill tone="warn">
		{#snippet icon()}<FileX />{/snippet}
		{formatCount(missingProof, aurora.locale)} without a receipt
	</StatusPill>
{/snippet}

<div class="min-w-0">
	<p class="text-meta text-ink-500">Only New and Checking claims can be approved.</p>
	<!-- The dock's height is reserved at the end of the list, not up here. Its "all" box cannot be
	     switched off, so it steps aside while an approval is on its way. -->
	<SelectionBar
		placement="dock"
		reserve={false}
		{count}
		countLabel={(n) => `${formatCount(n, aurora.locale)} selected${n > 0 ? ` · ${amount}` : ""}`}
		{commitLabel}
		oncommit={onApprove}
		onexit={onExit}
		submitting={approving}
		extra={missingProof > 0 ? unusual : undefined}
		selectAll={wide.current && pickable > 0 && !approving
			? {
					checked: allOpenChecked,
					indeterminate: allOpenMixed({ count, allOpenChecked, allOpenIndeterminate }),
					label: allOpenLabel,
					onchange: onToggleAllOpen,
				}
			: undefined}
	>
		{#snippet gate()}Pick the claims to approve{/snippet}
	</SelectionBar>
</div>
