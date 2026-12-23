<!--
	The bar ListHead shows while claims are being picked: how many, what they
	add up to, every waiting claim at once, and the one commit.

	SelectionBar docks itself to the window's bottom edge, so the bar leaves
	ListHead's line empty from `md`; the line then says what can be picked.
-->
<script lang="ts" module>
	import type { ListHeadSelection } from "@aurora/svelte/list-toolbar";

	/** What the screen hands ListHead as `selection`. */
	export interface ApproveSelection extends ListHeadSelection {
		/** What the picked claims add up to, in cents; absent when it is not known. */
		pickedCents?: number;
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

	let { count, pickedCents, approving, onApprove, onExit, allOpenLabel, allOpenChecked, allOpenIndeterminate, allOpenDisabled, onToggleAllOpen }: ApproveSelection = $props();

	const aurora = useAurora();
	// Below `md` ListHead's own title line holds the "all" box.
	const wide = new MediaQuery("width >= 48rem", true);

	const amount = $derived(
		pickedCents === undefined ? "" : ` · ${formatMoney(pickedCents, "auto", { locale: aurora.locale, currency: aurora.currency })}`,
	);
	const commitLabel = $derived(count === 0 ? "Approve claims" : `Approve ${formatCount(count, aurora.locale)} ${count === 1 ? "claim" : "claims"}`);
</script>

<div class="min-w-0">
	<p class="text-meta text-ink-500 max-md:hidden">New claims and claims being checked can be approved. The others stay as they are.</p>
	<!-- The dock's height is reserved at the end of the list, not up here. -->
	<SelectionBar
		placement="dock"
		reserve={false}
		{count}
		countLabel={(n) => `${formatCount(n, aurora.locale)} selected${n > 0 ? amount : ""}`}
		{commitLabel}
		oncommit={onApprove}
		onexit={onExit}
		submitting={approving}
		selectAll={wide.current && !allOpenDisabled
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
