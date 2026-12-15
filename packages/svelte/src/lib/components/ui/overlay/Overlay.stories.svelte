<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import * as Dialog from "../dialog/index.js";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import { Button } from "../button/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { OverlayScope } from "./index.js";
	import { sheetFor, overlayPresentation } from "./presentation.svelte.js";
	// Internal: the kit's own stories read the policy relatively to show its options.
	import { setOverlayPolicy, SHEET_RULE, type OverlaySheetRule } from "./policy.js";

	/** The sheet rules, as the policy names them. */
	const SHEET_RULES: OverlaySheetRule[] = ["touch-small", "never", "narrow-viewport"];

	const { Story } = defineMeta({
		title: "Foundations/Overlay",
		tags: ["status:stable"],
		parameters: {
			layout: "padded",
			docs: {
				description: {
					component:
						"What every overlay shares: one presentation rule, one layering ladder, background hiding, dismiss reasons, Back, nesting by tree and the OverlayScope.",
				},
			},
		},
	});
</script>

<script lang="ts">
	import { MediaQuery } from "svelte/reactivity";

	let narrowOpen = $state(true);
	let wideOpen = $state(true);
	let parentOpen = $state(true);
	let childOpen = $state(true);

	// The rule is the story's arg. The policy lives in context and is read once
	// per component, so the page applies it through the pure rule function the
	// policy resolves with, over the live viewport and pointer.
	setOverlayPolicy({ sheetRule: SHEET_RULE });
	const pres = overlayPresentation();
	const narrowQuery = new MediaQuery("(width < 768px)", false);
	const verdict = (rule: OverlaySheetRule): boolean =>
		sheetFor(rule, { compact: pres.compact, short: pres.short, coarse: pres.coarse, narrow: narrowQuery.current });

	const LAYERS = [
		{ layer: 60, name: "Toasts", note: "stay pressable over a modal" },
		{ layer: 50, name: "Overlays", note: "scrim and surface of every dialog, sheet and popover" },
		{ layer: 40, name: "Sticky bars", note: "action bars, sticky headers" },
	];
</script>

<!-- Two boxes of different width on one page, each holding a live dialog: the
     dialog docks by the scope's width (20rem), not by the window's. -->
<Story name="Scopes" exportName="Scopes">
	{#snippet template()}
		<div class="flex max-w-full flex-col gap-6">
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">OverlayScope · 20rem · the dialog docks, the scrim covers the scope only</figcaption>
				<OverlayScope
					data-overlay-frame="still"
					data-scope-width="20rem"
					class="h-[26rem] w-80 max-w-full overflow-hidden rounded-surface bg-background shadow-elev-1"
				>
					<div class="flex h-full items-start p-4">
						<Dialog.Root bind:open={narrowOpen}>
							<Dialog.Trigger>
								{#snippet child({ props })}<Button {...props} variant="secondary">Open dialog</Button>{/snippet}
							</Dialog.Trigger>
							<Dialog.Content>
								<Dialog.Header>
									<Dialog.Title>Rename category</Dialog.Title>
									<Dialog.Description>The new name applies to every booking at once.</Dialog.Description>
								</Dialog.Header>
								<Dialog.Footer>
									<Dialog.Close data-dialog-cancel>
										{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Cancel</Button>{/snippet}
									</Dialog.Close>
									<Dialog.Close>
										{#snippet child({ props })}<Button {...props} size="cta">Rename</Button>{/snippet}
									</Dialog.Close>
								</Dialog.Footer>
							</Dialog.Content>
						</Dialog.Root>
					</div>
				</OverlayScope>
			</figure>

			<figure class="m-0 flex min-w-0 flex-col gap-2">
				<figcaption class="text-meta text-ink-500">OverlayScope · 75rem · the same dialog, centred</figcaption>
				<!-- Wider than a phone: the box scrolls sideways instead of the page. -->
				<div class="max-w-full overflow-x-auto" role="region" aria-label="75rem scope, scrolls sideways" tabindex="0">
					<OverlayScope
						data-overlay-frame="still"
						data-scope-width="75rem"
						class="h-[26rem] w-[75rem] overflow-hidden rounded-surface bg-background shadow-elev-1"
					>
						<div class="flex h-full items-start p-4">
							<Dialog.Root bind:open={wideOpen}>
								<Dialog.Trigger>
									{#snippet child({ props })}<Button {...props} variant="secondary">Open dialog</Button>{/snippet}
								</Dialog.Trigger>
								<Dialog.Content>
									<Dialog.Header>
										<Dialog.Title>Rename category</Dialog.Title>
										<Dialog.Description>The new name applies to every booking at once.</Dialog.Description>
									</Dialog.Header>
									<Dialog.Footer>
										<Dialog.Close data-dialog-cancel>
											{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Cancel</Button>{/snippet}
										</Dialog.Close>
										<Dialog.Close>
											{#snippet child({ props })}<Button {...props} size="cta">Rename</Button>{/snippet}
										</Dialog.Close>
									</Dialog.Footer>
								</Dialog.Content>
							</Dialog.Root>
						</div>
					</OverlayScope>
				</div>
			</figure>
		</div>
	{/snippet}
</Story>

<!-- A nested stack: the confirm is rendered inside the form dialog's Content, so
     one scrim shows and the parent steps back. Framed, so the page is not covered. -->
<Story name="Nested" exportName="Nested">
	{#snippet template()}
		<OverlayFrame height="30rem" label="A form dialog with its confirm open on top: one scrim, the parent stepped back">
			{#snippet children(to)}
				<Dialog.Root bind:open={parentOpen}>
					<Dialog.Content portal={to}>
						<Dialog.Header>
							<Dialog.Title>Edit customer</Dialog.Title>
							<Dialog.Description>Kranich Café · customer since 2024</Dialog.Description>
						</Dialog.Header>
						<FieldGroup label="Name" for="overlay-nested-name">
							{#snippet children({ describedBy })}
								<Input id="overlay-nested-name" class="w-full" value="Kranich Café" aria-describedby={describedBy} />
							{/snippet}
						</FieldGroup>
						<FieldGroup label="Billing email" for="overlay-nested-mail">
							{#snippet children({ describedBy })}
								<Input id="overlay-nested-mail" class="w-full" value="billing@example.test" aria-describedby={describedBy} />
							{/snippet}
						</FieldGroup>
						<Dialog.Root alert bind:open={childOpen}>
							<Dialog.Footer>
								<Button variant="ghost" size="cta">Cancel</Button>
								<Button size="cta">Save</Button>
							</Dialog.Footer>
							<Dialog.Content portal={to} size="sm">
								<Dialog.Header>
									<Dialog.Title>Discard changes?</Dialog.Title>
									<Dialog.Description>Your edits to Kranich Café are lost.</Dialog.Description>
								</Dialog.Header>
								<Dialog.Footer>
									<Button variant="ghost" size="cta">Keep editing</Button>
									<Button variant="critical" size="cta">Discard changes</Button>
								</Dialog.Footer>
							</Dialog.Content>
						</Dialog.Root>
					</Dialog.Content>
				</Dialog.Root>
			{/snippet}
		</OverlayFrame>
	{/snippet}
</Story>

<!-- The rule that turns an anchored surface (a popover, a picker) into a bottom
     sheet: the arg picks one of the three rules and the page shows its verdict. -->
<Story
	name="Sheet rule"
	exportName="SheetRule"
	args={{ sheetRule: "touch-small" }}
	argTypes={{
		sheetRule: {
			control: "radio",
			options: SHEET_RULES,
			description: "When an anchored surface opens as a bottom sheet instead.",
		},
	}}
>
	{#snippet template(args)}
		{@const rule = (args["sheetRule"] as OverlaySheetRule | undefined) ?? SHEET_RULE}
		{@const sheet = verdict(rule)}
		<div class="flex max-w-xl flex-col gap-3" data-sheet-rule={rule}>
			<p class="text-body m-0 text-ink-900">
				Rule <code>{rule}</code>: an anchored surface opens as
				<strong data-sheet-verdict>{sheet ? "a bottom sheet" : "an anchored popover"}</strong>.
			</p>
			<dl class="text-meta m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-ink-500">
				<dt>Inline size under 40rem</dt>
				<dd class="m-0">{pres.compact ? "yes" : "no"}</dd>
				<dt>Block size under 30rem</dt>
				<dd class="m-0">{pres.short ? "yes" : "no"}</dd>
				<dt>Inline size under 768px</dt>
				<dd class="m-0">{narrowQuery.current ? "yes" : "no"}</dd>
				<dt>Coarse pointer</dt>
				<dd class="m-0">{pres.coarse ? "yes" : "no"}</dd>
			</dl>
			<div class="relative h-24 overflow-hidden rounded-surface bg-card shadow-elev-1" aria-hidden="true">
				{#if sheet}
					<div class="absolute inset-x-0 bottom-0 flex h-14 items-start justify-center rounded-t-surface bg-popover pt-2 shadow-elev-4">
						<div class="h-1 w-10 rounded-full bg-ink-300"></div>
					</div>
				{:else}
					<div class="absolute start-6 top-4 h-9 w-24 rounded-control bg-primary"></div>
					<div class="absolute start-6 top-16 h-8 w-40 rounded-control bg-popover shadow-elev-4"></div>
				{/if}
			</div>
			<p class="text-meta m-0 text-ink-500">
				Under a mouse, <code>touch-small</code> keeps the anchored surface at any width; try
				<code>narrow-viewport</code> and narrow the window below 768px.
			</p>
		</div>
	{/snippet}
</Story>

<!-- The ladder as a drawing: one layer per row, the highest on top. -->
<Story name="Layers" exportName="Layers" tags={["!dev"]}>
	{#snippet template()}
		<ol class="m-0 flex max-w-xl list-none flex-col gap-2 p-0">
			{#each LAYERS as l (l.layer)}
				<li class="bg-card shadow-elev-1 flex items-baseline gap-4 rounded-control px-4 py-3">
					<span class="text-title-s w-10 font-semibold text-ink-900 tabular-nums">{l.layer}</span>
					<span class="text-body text-ink-900"><strong>{l.name}</strong> <span class="text-ink-500">· {l.note}</span></span>
				</li>
			{/each}
		</ol>
	{/snippet}
</Story>
