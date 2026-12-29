<!--
@component
The menu under a thumb: its rows in the kit's bottom Sheet, driven by the
menu's own `open`. The Sheet closes it (Esc, the X, the scrim, a drag, Back)
and returns focus; bits-ui keeps the menu's roles and keys. Loaded on demand
(sheet-surface.svelte.ts). Internal.
-->
<script lang="ts">
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import { onMount, untrack, type ComponentProps } from "svelte";
	import { cn } from "../../../utils.js";
	import SheetRoot from "../sheet/sheet.svelte";
	import SheetContent from "../sheet/sheet-content.svelte";
	import SheetHeader from "../sheet/sheet-header.svelte";
	import SheetTitle from "../sheet/sheet-title.svelte";
	import SheetBody from "../sheet/sheet-body.svelte";
	import SheetFocus from "../popover/popover-sheet-focus.svelte";
	import { getMenuContext } from "./context.js";
	import Scope from "./dropdown-menu-sheet-scope.svelte";
	import { outsideContexts } from "./outside.js";
	import type DropdownMenuContent from "./dropdown-menu-content.svelte";

	let {
		ref = $bindable(null),
		id,
		name,
		portal,
		class: className,
		children,
		onkeydown,
		onOpenAutoFocus,
		onCloseAutoFocus,
		onEscapeKeydown,
		onInteractOutside,
		interactOutsideBehavior = "close",
		escapeKeydownBehavior = "close",
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
		...restProps
	}: Omit<ComponentProps<typeof DropdownMenuContent>, "child" | "id" | "presentation" | "portalProps"> & {
		/** On the menu itself: bits-ui keeps it, and the direction, to itself. */
		id: string;
		/** The sheet's title, and the menu's name. */
		name: string;
		/** The Sheet's own `portal`. */
		portal?: HTMLElement | null | undefined;
	} = $props();

	const uid = $props.id();
	const menu = getMenuContext()!;
	const outside = outsideContexts();

	// Mounted while already open (its code arrived after the tap): open a
	// tick later, so it arrives and completes like any other opening.
	let ready = $state(untrack(() => !menu.open));
	onMount(() => {
		ready = true;
	});

	/** Ask a caller's focus handler; true when it took over. */
	function takenOver(handler: ((event: Event) => void) | undefined): boolean {
		if (!handler) return false;
		const event = new Event("focus", { cancelable: true });
		handler(event);
		return event.defaultPrevented;
	}

	/**
	 * bits-ui picks a row also as a mouse lifts that was pressed elsewhere, so
	 * that one press opens a menu and chooses. Here the rows rise from the edge
	 * and may come under the very press that opened the sheet: until one has
	 * begun in the menu, the end of a press and its click are not for a row.
	 */
	let pressed = false;
	$effect.pre(() => {
		void menu.open;
		pressed = false;
	});
	function unmeant(event: MouseEvent): void {
		// A click without a pointer (a key, a screen reader) has no count.
		if (pressed || (event.type === "click" && event.detail === 0)) return;
		event.preventDefault();
		event.stopPropagation();
	}

	/**
	 * The sheet holds focus, so Tab goes from the rows to the X and back
	 * instead of closing the menu and moving on in the page behind it.
	 */
	function keydown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }, own: unknown): void {
		if (event.key !== "Tab") return (own as typeof onkeydown)?.(event);
		onkeydown?.(event);
		if (event.defaultPrevented) return;
		const x = ref
			?.closest('[data-slot="sheet-content"]')
			?.querySelector<HTMLElement>('[data-slot="sheet-close-anchor"] button');
		// The Sheet's own trap would see the X as the last stop and go on from it.
		event.preventDefault();
		event.stopPropagation();
		x?.focus();
	}
</script>

<SheetRoot
	bind:open={() => menu.open && ready, (next) => menu.setOpen(next)}
	onOpenChangeComplete={(next) => menu.complete(next)}
>
	<!-- Focus returns to the menu's trigger, not to a field that had it before. -->
	<SheetFocus />
	<Scope run={outside.note} />
	<SheetContent
		side="bottom"
		dir={menu.dir}
		{portal}
		data-menu-sheet=""
		initialFocus={() => (takenOver(onOpenAutoFocus) ? (document.activeElement as HTMLElement | null) : ref)}
		returnFocus={() => (takenOver(onCloseAutoFocus) ? (document.activeElement as HTMLElement | null) : menu.trigger)}
		onEscapeKeydown={(e) => {
			onEscapeKeydown?.(e);
			if (escapeKeydownBehavior === "ignore") e.preventDefault();
		}}
		onInteractOutside={(e) => {
			onInteractOutside?.(e as PointerEvent);
			if (interactOutsideBehavior === "ignore") e.preventDefault();
		}}
	>
		<SheetHeader>
			<SheetTitle id="{uid}-title">{name}</SheetTitle>
		</SheetHeader>
		<SheetBody>
			<!-- Mounted as long as the Sheet: the rows leave with it. Esc and a
			     press elsewhere are the Sheet's, and so is where focus goes. -->
			<DropdownMenuPrimitive.ContentStatic
				bind:ref
				{id}
				forceMount
				preventScroll={false}
				interactOutsideBehavior="defer-otherwise-ignore"
				escapeKeydownBehavior="defer-otherwise-ignore"
				onOpenAutoFocus={(e) => e.preventDefault()}
				onCloseAutoFocus={(e) => e.preventDefault()}
				aria-label={ariaLabel}
				aria-labelledby={ariaLabelledby ?? (ariaLabel ? undefined : `${uid}-title`)}
				class={cn("focus-visible:outline-hidden", className)}
				{onkeydown}
				{...restProps}
			>
				{#snippet child({ props })}
					<!-- A menu by the props' role: a stop, so Tab comes back from the X. -->
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
					<div
						{...props}
						{id}
						dir={menu.dir}
						tabindex="0"
						data-presentation="sheet"
						onkeydown={(e) => keydown(e, props.onkeydown)}
						onpointerdowncapture={() => (pressed = true)}
						onpointerupcapture={unmeant}
						onclickcapture={unmeant}
					>
						<Scope run={outside.restore}>{@render children?.()}</Scope>
					</div>
				{/snippet}
			</DropdownMenuPrimitive.ContentStatic>
		</SheetBody>
	</SheetContent>
</SheetRoot>
