<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import { Toggletip, type ToggletipProps } from "@aurora/svelte/toggletip";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Input } from "@aurora/svelte/input";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const SIZES = ["sm", "md", "lg", "xl"] as const;
	const SIDES = ["top", "bottom", "start", "end"] as const;
	const ALIGNS = ["start", "center", "end"] as const;
	const TOUCH_TARGETS = ["overlay", "box"] as const;
	const VARIANTS = ["outline", "solid"] as const;

	const kit: KitParameters = {
		importLine: 'import { Toggletip } from "@aurora/svelte/toggletip";',
		status: "unverified",
		purpose:
			"Explain something behind an info button on a press or tap, announced to screen readers and anchored at every width.",
		lineage: "bits-ui",
		source: "packages/svelte/src/lib/components/ui/toggletip/Toggletip.svelte",
		anatomy: [
			{ n: 1, label: "Info mark", selector: '[data-slot="toggletip-trigger"]' },
			{ n: 2, label: "Bubble", selector: '[data-slot="toggletip-content"]' },
			{ n: 3, label: "Tip", selector: '[data-slot="toggletip-pointer"]' },
			{ n: 4, label: "Status region", selector: '[data-slot="toggletip-status"]' },
		],
		keymap: [
			{ keys: "Enter / Space", effect: "Opens and closes the bubble; focus stays on the button.", provenBy: "Keyboard" },
			{ keys: "Esc", effect: "Closes the bubble; focus is on the button.", provenBy: "Keyboard" },
			{ keys: "Tab", effect: "Goes into the bubble's link when it has one, else on to the next control and closes the bubble.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "sm", classes: "16 px circle; the tap target reaches 44 px, less what a control beside it covers", guard: "Toggletip.test.ts" },
			{ size: "md", classes: "20 px circle; the same target", guard: "Toggletip.test.ts" },
			{ size: "lg", classes: "24 px circle; the same target", guard: "Toggletip.test.ts" },
			{ size: "xl", classes: "32 px circle; the same target", guard: "Toggletip.test.ts" },
		],
		tokens: [
			"--au-toggletip-size",
			"--au-toggletip-touch-box",
			"--au-toggletip-mark",
			"--au-toggletip-mark-ink",
			"--au-toggletip-mark-edge",
			"--au-toggletip-mark-open",
			"--au-toggletip-mark-ink-open",
			"--au-toggletip-surface",
			"--au-toggletip-ink",
			"--au-overlay-layer",
			"--au-elev-3",
		],
		related: ["Components/Overlays/Tooltip", "Components/Overlays/Popover"],
		guards: [
			"packages/svelte/src/lib/components/ui/toggletip/Toggletip.test.ts",
			"packages/svelte/src/lib/components/ui/toggletip/Toggletip.ssr.test.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Overlays/Toggletip",
		component: Toggletip,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			size: { control: "inline-radio", options: [...SIZES] },
			side: { control: "inline-radio", options: [...SIDES] },
			align: { control: "inline-radio", options: [...ALIGNS] },
			touchTarget: { control: "inline-radio", options: [...TOUCH_TARGETS] },
			variant: { control: "inline-radio", options: [...VARIANTS] },
		},
		args: { size: "md", side: "top", align: "start", variant: "outline", "aria-label": "About the hourly rate" },
	});
</script>

<!-- A bubble pinned open: a function binding that always reads true and refuses every change. -->
{#snippet pinned()}
	<Toggletip aria-label="About the hourly rate" bind:open={() => true, () => {}}>
		The rate excludes tax and travel.
	</Toggletip>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="flex min-h-40 items-center gap-2 text-body text-ink-900">
			Hourly rate
			<Toggletip {...args}>The rate excludes tax and travel.</Toggletip>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex min-h-28 items-end gap-2 text-body text-ink-900">
					Hourly rate {@render pinned()}
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="flex min-h-28 items-end gap-2 text-body text-ink-900">
					Hourly rate {@render pinned()}
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="One sentence of explanation, beside the word it explains, with at most one link."
			badWhy="A toggletip with controls is a popover in disguise: focus never enters it."
		>
			{#snippet good()}
				<div class="flex min-h-28 items-end gap-2 text-body text-ink-900">Hourly rate {@render pinned()}</div>
			{/snippet}
			{#snippet bad()}
				<span class="text-body text-ink-700">A currency menu and a Save button inside the bubble</span>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex min-h-32 flex-wrap items-end gap-12 text-body text-ink-900">
			<figure class="m-0 flex flex-col items-start gap-2">
				<Toggletip aria-label="About the hourly rate">The rate excludes tax and travel.</Toggletip>
				<figcaption class="text-meta text-ink-500">closed</figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-2">
				{@render pinned()}
				<figcaption class="text-meta text-ink-500">open</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<!-- One letter in both looks: an i with a foot and a flag, also at 16px. -->
		<div class="grid gap-6">
			{#each VARIANTS as variant (variant)}
				<div class="flex flex-wrap items-end gap-6">
					{#each SIZES as size (size)}
						<figure class="m-0 flex flex-col items-start gap-1.5">
							<Toggletip {size} {variant} aria-label="About the {size} size, {variant}">One sentence.</Toggletip>
							<figcaption class="text-meta text-ink-500"><code>{size}</code></figcaption>
						</figure>
					{/each}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- The looks of the mark in a form, where it has to be found at a glance:
     closed, open, and inside a field. -->
<!-- One form in one look: at rest, on a toned ground, and with its bubble open.
     One mark per field. -->
{#snippet lookForm(variant: "outline" | "solid", id: string, contentProps?: ToggletipProps["contentProps"])}
	<div class="grid gap-4">
		{@render hours(`${id}-hours`)}
		<div class="grid gap-1.5">
			<div class="flex items-center gap-1.5">
				<label class="font-medium" for="{id}-rate">Hourly rate</label>
				<Toggletip {variant} aria-label="About the hourly rate">The rate excludes tax and travel.</Toggletip>
			</div>
			<Input id="{id}-rate" value="85.00" />
		</div>
		<div class="grid gap-1.5">
			<label class="font-medium" for="{id}-allowance">Tax-free allowance</label>
			<Input id="{id}-allowance" value="3,300.00">
				{#snippet trailing()}
					<Toggletip {variant} aria-label="About the allowance">Counts once per calendar year.</Toggletip>
				{/snippet}
			</Input>
		</div>
	</div>
	<div class="flex items-center justify-between gap-4 rounded-surface bg-severity-success-tint px-4 py-3">
		<span class="flex items-center gap-1.5 font-medium">
			Paid out so far
			<Toggletip {variant} aria-label="About the sum paid out">Without the claims still being checked.</Toggletip>
		</span>
		<span class="tabular-nums">1,240.00</span>
	</div>
	<div class="grid gap-4">
		{@render hours(`${id}-hours-open`)}
		<div class="grid gap-1.5">
			<div class="flex items-center gap-1.5">
				<label class="font-medium" for="{id}-rate-open">Hourly rate</label>
				<Toggletip {variant} aria-label="About the hourly rate" bind:open={() => true, () => {}} {contentProps}>
					The rate excludes tax and travel.
				</Toggletip>
			</div>
			<Input id="{id}-rate-open" value="85.00" />
		</div>
	</div>
{/snippet}

<Story name="Looks" exportName="Looks" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-x-16 gap-y-12 text-body text-ink-900">
			{#each VARIANTS as variant (variant)}
				<section class="grid w-[20rem] max-w-full gap-8">
					<h3 class="m-0 text-meta font-medium text-ink-500"><code>variant="{variant}"</code></h3>
					{@render lookForm(variant, `look-${variant}`)}
				</section>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Looks of your own, by the hooks: the mark in the brand's tint, and the bubble
     in ink. The bubble is in a portal, so an app sets its two hooks on `:root`. -->
<Story name="Own colours" exportName="OwnColours" tags={["!dev"]}>
	{#snippet template()}
		<div
			class="grid max-w-[20rem] gap-8 text-body text-ink-900"
			style="--au-toggletip-mark: var(--au-primary-tint); --au-toggletip-mark-ink: var(--au-primary-on-tint); --au-toggletip-mark-edge: var(--au-primary-edge); --au-toggletip-mark-open: var(--au-primary-fill); --au-toggletip-mark-ink-open: var(--au-primary-on)"
		>
			{@render lookForm("outline", "look-own", {
				style: "--au-toggletip-surface: var(--au-ink-1); --au-toggletip-ink: var(--au-surface-raised)",
			})}
		</div>
	{/snippet}
</Story>

<!-- The three ways to a comfortable target, in the form they matter for. Their
     boxes differ under a coarse pointer only; "Show the target" draws it at any.
     A field under its label lies over the target's lower edge: a tap on the
     field belongs to the field. -->
<Story
	name="Touch target"
	exportName="TouchTarget"
	args={{ showTarget: true }}
	argTypes={{ showTarget: { control: "boolean", name: "Show the target" } }}
>
	{#snippet template(args)}
		<div class="grid max-w-[24rem] gap-8 text-body text-ink-900" class:hit-debug={args.showTarget}>
			{#each TOUCH_TARGETS as touchTarget (touchTarget)}
				<section class="grid gap-4">
					<h3 class="m-0 text-meta font-medium text-ink-500"><code>touchTarget="{touchTarget}"</code></h3>
					{@render hours(`hours-${touchTarget}`)}
					{@render rate(`rate-${touchTarget}`, touchTarget)}
				</section>
			{/each}
			<section class="grid gap-4">
				<h3 class="m-0 text-meta font-medium text-ink-500">In the field's <code>trailing</code> slot</h3>
				{@render hours("hours-trailing")}
				<div class="grid gap-1.5">
					<label class="font-medium" for="rate-trailing">Hourly rate</label>
					<Input id="rate-trailing" value="85.00">
						{#snippet trailing()}{@render about()}{/snippet}
					</Input>
				</div>
			</section>
		</div>
	{/snippet}
</Story>

{#snippet about(touchTarget?: "overlay" | "box")}
	<Toggletip {touchTarget} aria-label="About the hourly rate">The rate excludes tax and travel.</Toggletip>
{/snippet}
{#snippet rate(id: string, touchTarget: "overlay" | "box")}
	<div class="grid gap-1.5">
		<div class="flex items-center gap-1.5" data-testid="{id}-row">
			<label class="font-medium" for={id}>Hourly rate</label>
			{@render about(touchTarget)}
		</div>
		<Input {id} value="85.00" />
	</div>
{/snippet}
{#snippet hours(id: string)}
	<div class="grid gap-1.5">
		<label class="font-medium" for={id}>Hours</label>
		<Input {id} value="12" />
	</div>
{/snippet}

<!-- The first field of a page has no room above, so the bubble opens below. The
     story asks for it: a docs page has room above every specimen. -->
<Story name="Below" exportName="Below" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-x-16 gap-y-12 text-body text-ink-900">
			{#each VARIANTS as variant (variant)}
				<div class="grid w-[20rem] max-w-full gap-4">
					<div class="grid gap-1.5">
						<div class="flex items-center gap-1.5">
							<label class="font-medium" for="rate-below-{variant}">Hourly rate</label>
							<Toggletip {variant} side="bottom" aria-label="About the hourly rate" bind:open={() => true, () => {}}>
								The rate excludes tax and travel.
							</Toggletip>
						</div>
						<Input id="rate-below-{variant}" value="85.00" />
					</div>
					{@render hours(`hours-below-${variant}`)}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="With a link" exportName="WithLink" tags={["!dev"]}>
	{#snippet template()}
		<!-- Text and at most one link; Tab from the button goes into the link. -->
		<div class="flex min-h-32 items-end gap-2 text-body text-ink-900">
			Hourly rate
			<Toggletip aria-label="About the hourly rate" bind:open={() => true, () => {}}>
				The rate excludes tax. <a href="#rates">See all rates</a>
			</Toggletip>
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		const bubble = () => document.querySelector<HTMLElement>('[data-slot="toggletip-content"]');
		const trigger = canvas.getByRole("button", { name: "About the hourly rate" });
		trigger.focus();
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(bubble()).not.toBeNull());
		// Focus stays on the button; the message is spoken through the status region beside it.
		await expect(trigger).toHaveFocus();
		await expect(trigger).toHaveAttribute("aria-expanded", "true");
		const status = canvas.getByRole("status");
		await waitFor(() => expect(status).toHaveTextContent("The rate excludes tax and travel."));
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(bubble()).toBeNull());
		await waitFor(() => expect(status).toHaveTextContent(""));
		await userEvent.keyboard(" ");
		await waitFor(() => expect(bubble()).not.toBeNull());
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(bubble()).toBeNull());
		await expect(trigger).toHaveFocus();
	}}
>
	{#snippet template()}
		<div class="flex min-h-40 items-start gap-2 text-body text-ink-900">
			Hourly rate
			<Toggletip aria-label="About the hourly rate">The rate excludes tax and travel.</Toggletip>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<!-- `start` and `end` follow the writing direction. -->
		<AuroraRoot dir="rtl" locale="ar" class="flex min-h-28 items-center gap-2 text-body text-ink-900">
			السعر بالساعة
			<Toggletip aria-label="حول السعر" side="end" bind:open={() => true, () => {}}>يشمل السعر الضريبة.</Toggletip>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		<!-- Anchored at every width: the bubble is at most the screen minus its gutters. -->
		<div data-fit-part="narrow" class="flex min-h-40 w-[320px] max-w-full items-end gap-2 text-body text-ink-900" style="container-type: inline-size">
			Hourly rate
			<Toggletip aria-label="About the hourly rate" bind:open={() => true, () => {}}>
				The rate excludes tax and travel, and it is set once a year for every contract in the account.
			</Toggletip>
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<!-- 24px between the rows: under a coarse pointer the targets are 44px. -->
		<div class="flex flex-wrap items-start gap-x-4 gap-y-6">
			{#each [120, 240, 480] as w (w)}
				<div data-fit-part="width-{w}" class="flex items-center gap-2 text-body text-ink-900" style="width: {w}px; max-width: 100%">
					<span class="truncate">Hourly rate</span>
					<Toggletip aria-label="About the hourly rate ({w})">The rate excludes tax and travel.</Toggletip>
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
					<span class="flex items-center gap-2 text-body text-ink-900">
						Hourly rate
						<Toggletip aria-label="About the hourly rate ({w})">The rate excludes tax and travel.</Toggletip>
					</span>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>
