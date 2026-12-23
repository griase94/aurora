<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import * as Sheet from "../sheet/index.js";
	import * as Dialog from "../dialog/index.js";
	import * as Popover from "../popover/index.js";
	import * as DropdownMenu from "../dropdown-menu/index.js";
	import { BottomSheet } from "../bottom-sheet/index.js";
	import { Button } from "../button/index.js";
	import { OVERLAY_CURVES } from "./index.js";

	// One arrival for every modal surface (the spring) and one for every
	// anchored one (fade + scale from the trigger). Each story frames a surface
	// in a phone, once as it moves and once under reduced motion.
	const { Story } = defineMeta({
		title: "Foundations/Overlay motion",
		tags: ["status:stable"],
		parameters: {
			layout: "padded",
			docs: {
				description: {
					component:
						"How every overlay arrives and leaves. Modal surfaces (Dialog, Sheet, BottomSheet, ConfirmDialog) arrive on the house spring over --dur-overlay (no bounce, settled by 380 ms) and leave on --ease-exit over --dur-fast; the scrim dims over --dur-base while they land. Anchored surfaces (Popover, DropdownMenu) fade and scale from .97 out of their trigger: 150 ms in on --ease-out-expo, 90 ms out on --ease-exit. All of it runs as CSS transitions from a @starting-style, so a close during the open retargets from where the surface is. Reduced motion fades only, at the same durations.",
				},
			},
		},
	});

	type Kind = "sheet" | "dialog" | "bottom-sheet";
	const SEP = " · ";
	const CAPTION = {
		move: `${OVERLAY_CURVES.spring.label} · ${OVERLAY_CURVES.exit.label}`,
		reduce: "Reduced motion · opacity only, same durations",
	};
</script>

<script lang="ts">
	import { onMount } from "svelte";

	let open = $state<Record<string, boolean>>({});
	let frames = $state<Record<string, HTMLElement | undefined>>({});
	const key = (kind: Kind, reduce = false) => `${kind}${reduce ? "-r" : ""}`;

	// BottomSheet closes through history.back() (shallow routing). Inside a
	// story, that would leave the page: close the sheet opened last instead.
	let stack: string[] = [];
	function show(k: string) {
		open[k] = true;
		stack = [...stack.filter((s) => s !== k), k];
	}
	function hide(k: string) {
		open[k] = false;
		stack = stack.filter((s) => s !== k);
	}
	onMount(() => {
		const orig = history.back.bind(history);
		history.back = () => {
			const top = stack.at(-1);
			if (top) hide(top);
		};
		return () => {
			history.back = orig;
		};
	});

	/** Open both frames of a family at once; with `interrupt`, close them 40 % into the open. */
	function play(kind: Kind, interrupt = false) {
		const keys = [key(kind, false), key(kind, true)];
		for (const k of keys) hide(k);
		requestAnimationFrame(() => {
			for (const k of keys) show(k);
			if (interrupt) setTimeout(() => keys.forEach(hide), OVERLAY_CURVES.spring.ms * 0.4);
		});
	}

	// `contain: layout paint` makes the frame the containing block of the
	// surfaces' `position: fixed`, so each phone keeps its own sheet and scrim.
	const frameClass =
		"relative isolate [contain:layout_paint] flex h-[440px] w-full max-w-[300px] flex-col items-center justify-center gap-2 overflow-hidden rounded-stage bg-background p-4 shadow-elev-1";
</script>

{#snippet surface(kind: Kind, k: string)}
	{@const to = frames[k]}
	{#if to}
		{#if kind === "sheet"}
			<Sheet.Root bind:open={() => !!open[k], (v) => (v ? show(k) : hide(k))}>
				<Sheet.Content side="end" portal={to}>
					<Sheet.Header>
						<Sheet.Title>Filter</Sheet.Title>
						<Sheet.Description>Status, Sphäre und Zeitraum.</Sheet.Description>
					</Sheet.Header>
				</Sheet.Content>
			</Sheet.Root>
		{:else if kind === "dialog"}
			<Dialog.Root bind:open={() => !!open[k], (v) => (v ? show(k) : hide(k))}>
				<Dialog.Content portal={to}>
					<Dialog.Header>
						<Dialog.Title>Auslage ablehnen?</Dialog.Title>
						<Dialog.Description>Leyla bekommt eine Mail mit deinem Grund.</Dialog.Description>
					</Dialog.Header>
					<Dialog.Footer>
						<Dialog.Close>{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Abbrechen</Button>{/snippet}</Dialog.Close>
						<Button variant="critical" size="cta">Auslage ablehnen</Button>
					</Dialog.Footer>
				</Dialog.Content>
			</Dialog.Root>
		{:else}
			<BottomSheet bind:open={() => !!open[k], (v) => (v ? show(k) : hide(k))} title="Neu anlegen" description="Was möchtest du erfassen?" portal={to}>
				<div class="flex flex-col gap-2 px-4 pt-3 pb-2">
					<Button variant="secondary" size="cta">Auslage</Button>
					<Button variant="secondary" size="cta">Einnahme</Button>
				</div>
			</BottomSheet>
		{/if}
	{/if}
{/snippet}

{#snippet phone(kind: Kind, reduce: boolean)}
	{@const k = key(kind, reduce)}
	<figure class="m-0 flex min-w-0 flex-col gap-2">
		<!-- A token stays whole, so it never breaks at its hyphen („--ease-|exit“);
		     prose between the dots wraps as usual. -->
		<figcaption class="text-meta font-semibold text-ink-500">{#each (reduce ? CAPTION.reduce : CAPTION.move).split(SEP) as part, i (i)}{#if i > 0}{SEP}{/if}{#if part.startsWith("--")}<span class="whitespace-nowrap">{part}</span>{:else}{part}{/if}{/each}</figcaption>
		<div class={frameClass} data-motion-reduce={reduce || undefined} data-overlay-frame={k} bind:this={frames[k]}>
			<Button variant="secondary" size="cta" onclick={() => show(k)}>Öffnen</Button>
			<span class="text-meta text-center text-ink-500">{kind === "bottom-sheet" ? "Drag the grabber, also mid-open" : "Esc or the scrim closes"}</span>
		</div>
		{@render surface(kind, k)}
	</figure>
{/snippet}

{#snippet family(kind: Kind)}
	<div class="flex max-w-3xl flex-col gap-4">
		<div class="grid gap-6 sm:grid-cols-2">
			{@render phone(kind, false)}
			{@render phone(kind, true)}
		</div>
		<div class="flex flex-wrap gap-2">
			<Button variant="secondary" onclick={() => play(kind)}>Open both</Button>
			<Button variant="secondary" onclick={() => play(kind, true)}>Open both, close at 40 %</Button>
		</div>
		<p class="text-meta m-0 text-ink-500">
			„Close at 40 %“ interrupts the open: each surface turns back from where it is, on the close curve, instead of jumping to a keyframe.
		</p>
	</div>
{/snippet}

<Story tags={["!dev"]} name="Dialog" exportName="DialogCurves">
	{#snippet template()}{@render family("dialog")}{/snippet}
</Story>

<Story tags={["!dev"]} name="Sheet" exportName="Sheet">
	{#snippet template()}{@render family("sheet")}{/snippet}
</Story>

<Story tags={["!dev"]} name="BottomSheet" exportName="BottomSheetCurves">
	{#snippet template()}{@render family("bottom-sheet")}{/snippet}
</Story>

<!-- The anchored pair: no travel, a fade and a .97 scale out of the trigger. -->
<Story tags={["!dev"]} name="Anchored (Popover, DropdownMenu)" exportName="Anchored">
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-4">
			<Popover.Root>
				<Popover.Trigger>
					{#snippet child({ props })}<Button {...props} variant="secondary">Filter</Button>{/snippet}
				</Popover.Trigger>
				<Popover.Content aria-label="Filter">
					<p class="text-body m-0 text-ink-700">Status, Sphäre und Zeitraum.</p>
				</Popover.Content>
			</Popover.Root>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}<Button {...props} variant="secondary">Aktionen</Button>{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>Bearbeiten</DropdownMenu.Item>
					<DropdownMenu.Item>Duplizieren</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item variant="destructive">Löschen</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	{/snippet}
</Story>
