<script lang="ts">
	import type { Snippet } from "svelte";
	import * as Popover from "./index.js";
	import type { PopoverContentProps } from "./index.js";
	import { ScopeBox, setScopeBox } from "../overlay/scope.svelte.js";

	let {
		open = $bindable(false),
		content = {},
		parts = false,
		link = false,
		scope,
		dir,
		refuse = false,
		cell = false,
		noTrigger = false,
		hover = false,
		removed = false,
		drills = false,
		portalWrapper,
		reverts = false,
		onOpenChange,
		onOpenChangeComplete,
		onRef,
		body,
	}: {
		open?: boolean;
		content?: Partial<PopoverContentProps>;
		/** Header, Body and Footer instead of plain text. */
		parts?: boolean;
		/** One link in the plain content. */
		link?: boolean;
		/** The width of an OverlayScope around it, measured by hand. */
		scope?: ScopeBox;
		dir?: "ltr" | "rtl";
		/** A controlled `open` that never closes. */
		refuse?: boolean;
		/** The first closing is taken back in `onOpenChange`. */
		reverts?: boolean;
		/** Anchor to the table cell. */
		cell?: boolean;
		noTrigger?: boolean;
		/** The trigger opens on hover, at once. */
		hover?: boolean;
		/** The app takes the Content away, open or not. */
		removed?: boolean;
		/** A list whose entry swaps the content and the surface's class in place. */
		drills?: boolean;
		/** Wrap the Content in the deprecated Popover.Portal. */
		portalWrapper?: { to?: string; disabled?: boolean };
		onOpenChange?: (open: boolean) => void;
		onOpenChangeComplete?: (open: boolean) => void;
		/** The Content's bound `ref`, each time it changes. */
		onRef?: (el: HTMLElement | null) => void;
		body?: Snippet;
	} = $props();
	// svelte-ignore state_referenced_locally
	if (scope) setScopeBox(scope);
	let contentRef = $state<HTMLElement | null>(null);
	$effect(() => {
		onRef?.(contentRef);
	});
	let drilled = $state(false);
	let cellEl = $state<HTMLElement | null>(null);
</script>

<div {dir}>
	<button data-testid="before">before</button>
	<table><tbody><tr><td bind:this={cellEl} data-testid="cell">12</td></tr></tbody></table>
	<Popover.Root
		bind:open={
			() => open,
			(next) => {
				if (next || !refuse) open = next;
			}
		}
		onOpenChange={(next) => {
			if (!next && reverts) {
				reverts = false;
				open = true;
			}
			onOpenChange?.(next);
		}}
		{onOpenChangeComplete}
	>
		{#if !noTrigger}<Popover.Trigger openOnHover={hover} openDelay={0}>open</Popover.Trigger>{/if}
		{#snippet surface()}
			{#if !removed}<Popover.Content bind:ref={contentRef} anchor={cell ? cellEl : undefined} class={drills && drilled ? "w-96" : undefined} {...content}>
				{#if drills}
					{#if drilled}
						<button data-testid="back" onclick={() => (drilled = false)}>back</button>
						<input data-testid="value" aria-label="Value" />
					{:else}
						<button data-testid="entry" onclick={() => (drilled = true)}>entry</button>
					{/if}
				{:else if body}
					{@render body()}
				{:else if parts}
					<Popover.Header>
						<Popover.Title level={3}>Edit amount</Popover.Title>
						<Popover.Description>Applies to this row.</Popover.Description>
					</Popover.Header>
					<Popover.Body>
						<input data-testid="first" aria-label="Amount" />
						<input data-testid="second" aria-label="Note" />
					</Popover.Body>
					<Popover.Footer>
						<Popover.Close data-dialog-cancel="" data-testid="cancel">Cancel</Popover.Close>
						<Popover.Close data-testid="save">Save</Popover.Close>
					</Popover.Footer>
				{:else}
					hello
					{#if link}<a href="#x" data-testid="link">more</a>{/if}
				{/if}
			</Popover.Content>{/if}
		{/snippet}
		{#if portalWrapper}
			<Popover.Portal {...portalWrapper}>{@render surface()}</Popover.Portal>
		{:else}
			{@render surface()}
		{/if}
	</Popover.Root>
	<button data-testid="after">after</button>
	<div data-slot="toaster"><button data-testid="undo">Undo</button></div>
	<div data-testid="target"></div>
	<!-- The app closes it by itself: a click here moves no focus. -->
	<button data-testid="shut" onclick={() => (open = false)}>shut</button>
</div>
