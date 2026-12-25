<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import Copy from "@lucide/svelte/icons/copy";
	import Settings from "@lucide/svelte/icons/settings";
	import Trash from "@lucide/svelte/icons/trash-2";
	import { Tooltip, TooltipProvider } from "@aurora/svelte/tooltip";
	import { Toggletip } from "@aurora/svelte/toggletip";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Button } from "../button/index.js";
	import * as Dialog from "../dialog/index.js";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const SIDES = ["top", "bottom", "start", "end"] as const;
	const ALIGNS = ["start", "center", "end"] as const;
	/** The comparison looks of the surface: the shipped ink bubble, a raised card, the brand. */
	const LOOKS = {
		ink: {},
		raised: {
			"--au-tooltip-surface": "var(--au-surface-raised)",
			"--au-tooltip-ink": "var(--au-ink-1)",
		},
		brand: {
			"--au-tooltip-surface": "var(--au-primary)",
			"--au-tooltip-ink": "var(--au-primary-on)",
		},
	} as const;

	/** A look as the inline style that sets its two knobs. */
	const lookStyle = (name: unknown) =>
		Object.entries(LOOKS[(name as keyof typeof LOOKS) ?? "ink"] ?? {})
			.map(([k, v]) => `${k}:${v}`)
			.join(";");

	const kit: KitParameters = {
		importLine: 'import { Tooltip } from "@aurora/svelte/tooltip";',
		status: "unverified",
		purpose:
			"Name an icon-only control or add a quiet hint on hover and keyboard focus; the text is in the page from the server on, and the bubble never shows on touch.",
		lineage: "bits-ui",
		source: "packages/svelte/src/lib/components/ui/tooltip/Tooltip.svelte",
		anatomy: [
			{ n: 1, label: "Bubble", selector: '[data-slot="tooltip-content"]' },
			{ n: 2, label: "Shortcut", selector: '[data-slot="tooltip-shortcut"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Moves focus to the trigger and shows the tooltip.", provenBy: "Keyboard" },
			{ keys: "Esc", effect: "Closes the tooltip first, before the dialog it sits in; focus stays on the trigger.", provenBy: "Keyboard" },
		],
		canon: [],
		tokens: ["--au-tooltip-surface", "--au-tooltip-ink", "--au-overlay-layer"],
		related: ["Components/Overlays/Toggletip", "Components/Overlays/Popover", "Components/Data display/Kbd"],
		guards: [
			"packages/svelte/src/lib/components/ui/tooltip/Tooltip.test.ts",
			"packages/svelte/src/lib/components/ui/tooltip/Tooltip.ssr.test.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Overlays/Tooltip",
		component: Tooltip,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			label: { control: "text" },
			type: { control: "inline-radio", options: ["description", "label"] },
			side: { control: "inline-radio", options: [...SIDES] },
			align: { control: "inline-radio", options: [...ALIGNS] },
			shortcut: { control: "object" },
			disabled: { control: "boolean" },
			look: { control: "inline-radio", options: Object.keys(LOOKS) },
		},
		args: { label: "Copy link", type: "label", side: "top", align: "center", look: "ink" },
	});
</script>

<!-- A bubble pinned open: a function binding that always reads true and refuses every change. -->
{#snippet pinned(label: string, side: "top" | "bottom" | "start" | "end" = "top", extra: { shortcut?: string[]; type?: "label" | "description"; style?: string } = {})}
	<Tooltip {label} {side} type={extra.type ?? "label"} shortcut={extra.shortcut} contentProps={{ style: extra.style }} bind:open={() => true, () => {}}>
		{#snippet child({ props })}
			<Button {...props} variant="secondary" size="icon"><Copy aria-hidden="true" /></Button>
		{/snippet}
	</Tooltip>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template({ look, ...args })}
		<div class="flex min-h-32 items-center justify-center">
			<Tooltip {...args} contentProps={{ style: lookStyle(look) }}>
				{#snippet child({ props })}
					<Button {...props} variant="secondary" size="icon"><Copy aria-hidden="true" /></Button>
				{/snippet}
			</Tooltip>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex min-h-24 items-end justify-center pb-2">{@render pinned("Copy link")}</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="flex min-h-24 items-end justify-center pb-2">
					{@render pinned("Save", "top", { shortcut: ["mod", "S"] })}
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The icon button has no name of its own: the tooltip's text is its name, written once."
			badWhy="A tooltip holds what a person needs to finish the task, and a touch screen never shows it."
		>
			{#snippet good()}
				<div class="flex min-h-24 items-end justify-center pb-2">{@render pinned("Delete draft")}</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex min-h-24 items-end justify-center pb-2">
					<Tooltip label="At least 12 characters, one digit" type="description" bind:open={() => true, () => {}}>
						{#snippet child({ props })}
							<input {...props} aria-label="Password" type="password" class="h-10 rounded-control border border-field-edge bg-(--au-field-ground) px-3 text-body" />
						{/snippet}
					</Tooltip>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- `label` names the trigger; `description` adds to a name it already has. -->
		<div class="flex min-h-28 flex-wrap items-end gap-8 pb-2">
			<figure class="m-0 flex flex-col items-center gap-2">
				{@render pinned("Copy link", "top", { type: "label" })}
				<figcaption class="text-meta text-ink-500"><code>type="label"</code></figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-center gap-2">
				<Tooltip label="Opens in a new tab" type="description" bind:open={() => true, () => {}}>
					{#snippet child({ props })}<Button {...props} variant="secondary">Open report</Button>{/snippet}
				</Tooltip>
				<figcaption class="text-meta text-ink-500"><code>type="description"</code></figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex min-h-28 flex-wrap items-end gap-x-8 gap-y-14 pt-14 pb-2">
			<figure class="m-0 flex flex-col items-center gap-2">
				<Tooltip label="Copy link" type="label">
					{#snippet child({ props })}<Button {...props} variant="secondary" size="icon"><Copy aria-hidden="true" /></Button>{/snippet}
				</Tooltip>
				<figcaption class="text-meta text-ink-500">closed</figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-center gap-2">
				{@render pinned("Copy link")}
				<figcaption class="text-meta text-ink-500">open</figcaption>
			</figure>
			<figure class="m-0 ms-6 flex flex-col items-center gap-2">
				{@render pinned("Save", "top", { shortcut: ["mod", "S"] })}
				<figcaption class="text-meta text-ink-500">with a shortcut</figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-center gap-2">
				<Tooltip label="Settings" type="label" disabled>
					{#snippet child({ props })}<Button {...props} variant="secondary" size="icon"><Settings aria-hidden="true" /></Button>{/snippet}
				</Tooltip>
				<figcaption class="text-meta text-ink-500">disabled: still named</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Sides" exportName="Sides" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex min-h-40 flex-wrap items-center justify-center gap-24 px-24 py-12">
			{#each SIDES as side (side)}
				{@render pinned(side, side)}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Looks" exportName="Looks" tags={["!dev"]}>
	{#snippet template()}
		<!-- The two knobs, --au-tooltip-surface and --au-tooltip-ink; the bubble is in a portal, so they are set on it. -->
		<OverlayFrame height="9rem" label="The ink bubble, a raised card and the brand">
			<div class="absolute inset-0 flex items-end justify-center gap-16 pb-4">
				{#each Object.keys(LOOKS) as name (name)}
					{@render pinned(name, "top", { style: lookStyle(name) })}
				{/each}
			</div>
		</OverlayFrame>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent, step }) => {
		const bubble = () => document.querySelector<HTMLElement>('[data-slot="tooltip-content"]');
		const dialog = () => document.querySelector<HTMLElement>('[data-slot="dialog-content"]');

		await step("Focus shows the tooltip, Esc closes it, focus stays", async () => {
			await userEvent.tab();
			const copy = canvas.getByRole("button", { name: "Copy link" });
			await expect(copy).toHaveFocus();
			await waitFor(() => expect(bubble()).not.toBeNull());
			await expect(bubble()).toHaveTextContent("Copy link");
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(bubble()).toBeNull());
			await expect(copy).toHaveFocus();
		});

		await step("Esc closes the tooltip before the dialog it sits in", async () => {
			const open = canvas.getByRole("button", { name: "Share" });
			open.focus();
			await userEvent.keyboard("{Enter}");
			await waitFor(() => expect(dialog()).not.toBeNull());
			const inside = await waitFor(() => {
				const b = document.querySelector<HTMLElement>('[data-slot="dialog-content"] [data-testid="in-dialog"]');
				if (!b) throw new Error("the dialog's button is not there yet");
				return b;
			});
			for (let i = 0; i < 4 && document.activeElement !== inside; i++) await userEvent.tab();
			await expect(inside).toHaveFocus();
			await waitFor(() => expect(bubble()).not.toBeNull());
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(bubble()).toBeNull());
			await expect(dialog()).not.toBeNull();
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(dialog()).toBeNull());
		});
	}}
>
	{#snippet template()}
		<div class="flex min-h-40 items-center gap-4">
			<Tooltip label="Copy link" type="label">
				{#snippet child({ props })}<Button {...props} variant="secondary" size="icon"><Copy aria-hidden="true" /></Button>{/snippet}
			</Tooltip>
			<Dialog.Root>
				<Dialog.Trigger>{#snippet child({ props })}<Button {...props} variant="secondary">Share</Button>{/snippet}</Dialog.Trigger>
				<Dialog.Content>
					<Dialog.Header>
						<Dialog.Title>Share this report</Dialog.Title>
					</Dialog.Header>
					<Tooltip label="Copy link" type="label">
						{#snippet child({ props })}<Button {...props} data-testid="in-dialog" variant="secondary" size="icon"><Copy aria-hidden="true" /></Button>{/snippet}
					</Tooltip>
				</Dialog.Content>
			</Dialog.Root>
		</div>
	{/snippet}
</Story>

<Story
	name="Icon button"
	exportName="IconButton"
	tags={["!dev"]}
	play={async ({ canvas }) => {
		// The name comes from the tooltip's text through aria-labelledby: no aria-label on the button.
		const button = canvas.getByRole("button", { name: "Delete draft" });
		await expect(button).not.toHaveAttribute("aria-label");
		await expect(button).toHaveAttribute("aria-labelledby");
	}}
>
	{#snippet template()}
		<div class="flex min-h-24 items-center gap-2">
			<Tooltip label="Delete draft" type="label">
				{#snippet child({ props })}<Button {...props} variant="ghost" size="icon"><Trash aria-hidden="true" /></Button>{/snippet}
			</Tooltip>
			<Tooltip label="Settings" type="label">
				{#snippet child({ props })}<Button {...props} variant="ghost" size="icon"><Settings aria-hidden="true" /></Button>{/snippet}
			</Tooltip>
		</div>
	{/snippet}
</Story>

<Story name="Touch" exportName="Touch" tags={["!dev"]}>
	{#snippet template()}
		<!-- On touch a tooltip does not exist: the name still reaches a screen reader (it is in the page), but nothing shows. A hint a touch user needs is a Toggletip or visible text. -->
		<div class="flex max-w-sm flex-col gap-3 text-body text-ink-700">
			<p class="m-0">
				On a touch screen the tooltip never shows. A hint the person needs sits beside the control as text, or
				behind a Toggletip.
			</p>
			<div class="flex items-center gap-2">
				<span>Hourly rate</span>
				<Toggletip aria-label="About the hourly rate">The rate excludes tax and travel.</Toggletip>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<!-- `start` and `end` follow the writing direction: here the bubble opens on the right of the button. -->
		<AuroraRoot dir="rtl" locale="ar" class="flex min-h-28 items-center justify-center gap-24 px-24">
			{@render pinned("نسخ الرابط", "start")}
			{@render pinned("حفظ", "end", { shortcut: ["mod", "S"] })}
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="In dialog" exportName="InDialog" tags={["!dev"]}>
	{#snippet template()}
		<OverlayFrame height="22rem" label="A tooltip over a dialog: it sits above it and closes first">
			{#snippet children(to)}
				<Dialog.Root open>
					<Dialog.Content portal={to}>
						<Dialog.Header>
							<Dialog.Title>Share this report</Dialog.Title>
						</Dialog.Header>
						<div class="flex items-center gap-2 pb-10">
							{@render pinned("Copy link", "bottom")}
						</div>
					</Dialog.Content>
				</Dialog.Root>
			{/snippet}
		</OverlayFrame>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		<div data-fit-part="narrow" class="flex w-[320px] max-w-full flex-wrap items-center justify-between gap-2" style="container-type: inline-size">
			<span class="text-body text-ink-900">Invoice 2041</span>
			<TooltipProvider>
				<span class="flex gap-1">
					<Tooltip label="Copy link" type="label">
						{#snippet child({ props })}<Button {...props} variant="ghost" size="icon"><Copy aria-hidden="true" /></Button>{/snippet}
					</Tooltip>
					<Tooltip label="Delete draft" type="label">
						{#snippet child({ props })}<Button {...props} variant="ghost" size="icon"><Trash aria-hidden="true" /></Button>{/snippet}
					</Tooltip>
				</span>
			</TooltipProvider>
		</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex min-h-40 w-[320px] max-w-full items-end justify-center pb-2">
			{@render pinned("Copies the shareable link to the clipboard, including the access token and the expiry date of the report")}
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-4">
			{#each [120, 240, 480] as w (w)}
				<div data-fit-part="width-{w}" class="flex items-center justify-between gap-2" style="width: {w}px; max-width: 100%">
					<span class="truncate text-body text-ink-900">Invoice 2041</span>
					<Tooltip label="Copy link" type="label">
						{#snippet child({ props })}<Button {...props} variant="ghost" size="icon"><Copy aria-hidden="true" /></Button>{/snippet}
					</Tooltip>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-4">
			{#each [240, 480] as w (w)}
				<div data-fit-part="container-{w}" class="rounded-surface border border-field-edge p-3" style="width: {w}px; max-width: 100%; container-type: inline-size">
					<div class="flex items-center justify-between gap-2">
						<span class="truncate text-body text-ink-900">Invoice 2041</span>
						<Tooltip label="Copy link" type="label">
							{#snippet child({ props })}<Button {...props} variant="ghost" size="icon"><Copy aria-hidden="true" /></Button>{/snippet}
						</Tooltip>
					</div>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>
