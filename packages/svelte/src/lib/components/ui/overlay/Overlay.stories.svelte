<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import * as Dialog from "../dialog/index.js";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import { Button } from "../button/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { OverlayScope } from "./index.js";
	// Internal: the kit's own stories read the policy relatively to show its options.
	import { SHEET_RULE, type OverlaySheetRule } from "./policy.js";
	import SheetRuleProbe from "./SheetRuleProbe.svelte";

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
	let narrowOpen = $state(true);
	let wideOpen = $state(true);
	let parentOpen = $state(true);
	let childOpen = $state(true);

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
		<!-- The policy is read once per component: a new rule mounts a new probe. -->
		{#key rule}
			<SheetRuleProbe sheetRule={rule} />
		{/key}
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
