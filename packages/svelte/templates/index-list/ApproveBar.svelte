<!--
	The bar ListHead shows while claims are being picked: what they add up to,
	what is unusual about them, and the one commit.

	From medium widths SelectionBar holds all of it, with the exit, the count
	and every claim on screen at once, docked to the window's bottom edge. On a
	phone those three stand in ListHead's own line, so the page's foot holds
	only what the decision needs. ListHead's line for the bar stays empty at
	both widths; it says what can be picked.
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
		/** The last try was refused; the same claims are still picked. */
		refused: boolean;
		onApprove: () => void;
	}
</script>

<script lang="ts">
	import { MediaQuery } from "svelte/reactivity";
	import { Button } from "@aurora/svelte/button";
	import { useAurora } from "@aurora/svelte/context";
	import { formatCount } from "@aurora/svelte/list-query";
	import { allOpenMixed } from "@aurora/svelte/list-toolbar";
	import { formatMoney } from "@aurora/svelte/money-display";
	import { SelectionBar } from "@aurora/svelte/selection-bar";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { StickyActionBar } from "@aurora/svelte/sticky-action-bar";
	import FileX from "@lucide/svelte/icons/file-x";

	let {
		count,
		pickedCents,
		missingProof,
		pickable,
		approving,
		refused,
		onApprove,
		onExit,
		allOpenLabel,
		allOpenChecked,
		allOpenIndeterminate,
		onToggleAllOpen,
	}: ApproveSelection = $props();

	const aurora = useAurora();
	// Below `md` ListHead's own title line holds the exit, the count and the "all" box.
	const wide = new MediaQuery("width >= 48rem", true);

	const amount = $derived(formatMoney(pickedCents, "auto", { locale: aurora.locale, currency: aurora.currency }));
	const noun = $derived(count === 1 ? "claim" : "claims");
	const commitLabel = $derived(count === 0 ? "Approve claims" : `Approve ${formatCount(count, aurora.locale)} ${noun}`);

	/** Whose Escape is their own, as SelectionBar has it: what is open above the page, and a field that is typed in. */
	const ESCAPE_OWNERS =
		'[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="combobox"], ' +
		'input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"], [type="range"], [type="color"], [type="file"], [type="image"]), ' +
		'textarea, select, [contenteditable]:not([contenteditable="false"])';
	/** Escape leaves the selection. From medium widths SelectionBar hears it itself. */
	function onkeydown(event: KeyboardEvent) {
		if (wide.current || approving || event.key !== "Escape" || event.defaultPrevented) return;
		if (event.target instanceof Element && event.target.closest(ESCAPE_OWNERS)) return;
		onExit();
	}
</script>

<svelte:window {onkeydown} />

{#snippet notes()}
	{#if missingProof > 0}
		<!-- The pill the rows wear, so it is known at a glance. -->
		<StatusPill tone="warn">
			{#snippet icon()}<FileX />{/snippet}
			{formatCount(missingProof, aurora.locale)} without a receipt
		</StatusPill>
	{/if}
	<!-- Beside the button that tries again, and heard as it appears. -->
	<span role="alert" class="flex empty:hidden">{#if refused}<StatusPill tone="critical">Not approved<span class="sr-only">. Try again.</span></StatusPill>{/if}</span>
{/snippet}

<!-- The dock is wider than its default 48rem, so that both notes and the commit share one line. -->
<div class="min-w-0 [--au-selection-bar-dock-max:54rem]">
	<p class="text-meta text-ink-500">Only New and Checking claims can be approved.</p>
	{#if wide.current}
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
			extra={missingProof > 0 || refused ? notes : undefined}
			selectAll={pickable > 0 && !approving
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
	{/if}
	<!-- Always there, and out of sight from medium widths: ListHead looks for the foot once, when picking starts, and
	     reserves its height from then on, also after a tablet is turned. -->
	<StickyActionBar desktop="hidden">
		<div class="flex items-center justify-between gap-4">
			<div class="flex min-w-0 flex-col items-start gap-1">
				{#if count > 0}
					<p class="text-lead font-semibold text-ink-900 tabular-nums">{amount}</p>
					{@render notes()}
				{:else}
					<p class="text-body text-pretty text-ink-500">Pick the claims to approve</p>
				{/if}
			</div>
			<!-- On the narrowest phones the sum's side needs the room: the head says what is counted. -->
			<Button pending={approving} disabled={count === 0} onclick={onApprove}>
				{#if count === 0}{commitLabel}{:else}<span>Approve {formatCount(count, aurora.locale)} <span class="max-[22rem]:sr-only">{noun}</span></span>{/if}
			</Button>
		</div>
	</StickyActionBar>
</div>
