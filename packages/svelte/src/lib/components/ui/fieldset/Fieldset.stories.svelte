<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import * as Fieldset from "./index.js";
	import * as Field from "../field/index.js";
	import { Input } from "../input/index.js";
	import { Checkbox } from "../checkbox/index.js";
	import { Button } from "../button/index.js";
	import * as Dialog from "../dialog/index.js";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import * as Fieldset from "@aurora/svelte/fieldset";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Groups several controls that answer one question, or heads a section of a long form.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/fieldset/FieldsetRoot.svelte",
		anatomy: [
			{ n: 1, label: "Root: a native <fieldset> without a box", selector: '[data-slot="fieldset"]' },
			{ n: 2, label: "Legend: a label, or a heading in a section", selector: '[data-slot="fieldset-legend"]' },
			{ n: 3, label: "Line: the group's description and error", selector: '[data-slot="fieldset-line"]' },
		],
		keymap: [],
		canon: [{ size: "only", classes: "gap 1rem; section heading text-title-s font-semibold, in a Dialog or Sheet 13 / 600 caps with a line", guard: "fieldset-heading.test.ts" }],
		tokens: [],
		related: ["Components/Fields/Field"],
		guards: [
			"packages/svelte/src/lib/components/ui/field/field.test.ts",
			"packages/svelte/src/lib/components/ui/fieldset/fieldset-heading.test.ts",
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/Fieldset",
		component: Fieldset.Root,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			variant: { control: "inline-radio", options: ["group", "section"] },
			heading: { control: "inline-radio", options: ["title", "caps", "lead"] },
			orientation: { control: "inline-radio", options: ["vertical", "horizontal", "auto"] },
			error: { control: "text" },
		},
		args: { variant: "group", orientation: "vertical", disabled: false, error: "" },
	});
</script>

{#snippet address(id: string, props: Record<string, unknown> = {})}
	<Fieldset.Root description="Where we send the membership card." {...props}>
		<Fieldset.Legend>Home address</Fieldset.Legend>
		<Field.Root for="{id}-street" name="street" required>
			<Field.Label>Street and number</Field.Label>
			<Input autocomplete="street-address" />
		</Field.Root>
		{#if (props.orientation ?? "vertical") === "vertical"}
			<!-- One line of an address: the two share a row and end with the street. -->
			<div class="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3">{@render place(id)}</div>
		{:else}
			<!-- Labels beside the fields: each field has a row of its own. -->
			{@render place(id)}
		{/if}
	</Fieldset.Root>
{/snippet}

{#snippet place(id: string)}
	<Field.Root for="{id}-postcode" name="postcode" required>
		<Field.Label>Postcode</Field.Label>
		<Input autocomplete="postal-code" />
	</Field.Root>
	<Field.Root for="{id}-city" name="city" required>
		<Field.Label>City</Field.Label>
		<Input autocomplete="address-level2" />
	</Field.Root>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args, ctx)}
		<div class="w-full max-w-xl">{@render address(ctx.id, { ...args, error: args.error || undefined })}</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<div class="w-80 max-w-full">{@render address(ctx.id)}</div>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<div class="w-80 max-w-full">{@render address(ctx.id)}</div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Group" exportName="Group" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-3xl gap-8 sm:grid-cols-2">
			{@render address(`${ctx.id}-a`)}
			<Fieldset.Root error="Choose at least one day.">
				<Fieldset.Legend>Training days</Fieldset.Legend>
				{#each ["Monday", "Wednesday", "Friday"] as day (day)}
					<Field.Root for="{ctx.id}-{day}" name="days">
						<Checkbox value={day}>{day}</Checkbox>
					</Field.Root>
				{/each}
			</Fieldset.Root>
		</div>
	{/snippet}
</Story>

<!-- Two sections of an invented personnel form: each legend holds a heading. -->
<Story name="Section" exportName="Section" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<form class="form-rows flex max-w-2xl flex-col" onsubmit={(e) => e.preventDefault()}>
			<Fieldset.Root variant="section" orientation="auto" description="As on the ID card.">
				<Fieldset.Legend>Person</Fieldset.Legend>
				<Field.Root for="{ctx.id}-name" name="name" required>
					<Field.Label>Full name</Field.Label>
					<Input autocomplete="name" />
				</Field.Root>
				<Field.Root for="{ctx.id}-email" name="email" optional>
					<Field.Label>Email</Field.Label>
					<Input type="email" autocomplete="email" />
				</Field.Root>
			</Fieldset.Root>
			<Fieldset.Root variant="section" orientation="auto" error="Weekly hours are missing.">
				<Fieldset.Legend>Contract</Fieldset.Legend>
				<Field.Root for="{ctx.id}-hours" name="hours" required width="xs" error="Enter the agreed hours.">
					<Field.Label>Weekly hours</Field.Label>
					<Input type="number" inputmode="decimal" />
				</Field.Root>
			</Fieldset.Root>
		</form>
	{/snippet}
</Story>

{#snippet headed(id: string, props: Record<string, unknown> = {})}
	<form class="form-rows flex flex-col" onsubmit={(e) => e.preventDefault()}>
		<Fieldset.Root variant="section" {...props}>
			<Fieldset.Legend>Contact</Fieldset.Legend>
			<Field.Root for="{id}-name" name="name">
				<Field.Label>Full name</Field.Label>
				<Input autocomplete="name" />
			</Field.Root>
			<Field.Root for="{id}-email" name="email">
				<Field.Label>Email</Field.Label>
				<Input type="email" autocomplete="email" />
			</Field.Root>
		</Fieldset.Root>
		<Fieldset.Root variant="section" {...props}>
			<Fieldset.Legend>Home address</Fieldset.Legend>
			<Field.Root for="{id}-street" name="street">
				<Field.Label>Street and number</Field.Label>
				<Input autocomplete="street-address" />
			</Field.Root>
		</Fieldset.Root>
	</form>
{/snippet}

<!-- The three looks of a section's heading, side by side on a page. -->
<Story name="Headings" exportName="Headings" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-5xl gap-10 md:grid-cols-3">
			{#each ["title", "caps", "lead"] as heading (heading)}
				<figure class="m-0 flex min-w-0 flex-col gap-4">
					<figcaption class="text-meta text-ink-500"><code>heading="{heading}"</code></figcaption>
					{@render headed(`${ctx.id}-${heading}`, { heading })}
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Nothing set: inside a Dialog the headings are caps with a line, one rank below its title. -->
<Story name="In a dialog" exportName="InDialog" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<OverlayFrame fit height="30rem">
			{#snippet children(to)}
				<Dialog.Root open>
					<Dialog.Content portal={to}>
						<Dialog.Header>
							<Dialog.Title>Edit member</Dialog.Title>
						</Dialog.Header>
						{@render headed(ctx.id)}
						<Dialog.Footer>
							<Button variant="ghost" size="cta">Cancel</Button>
							<Button size="cta">Save member</Button>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
			{/snippet}
		</OverlayFrame>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths">
	{#snippet template(_args, ctx)}
		<div class="flex max-w-full flex-col gap-6">
			{#each [280, 360, 600, 960, 1400] as w (w)}
				<figure class="m-0 flex max-w-full flex-col gap-2" style="width: {w}px">
					<figcaption class="text-meta text-ink-500">{w}px</figcaption>
					{@render address(`${ctx.id}-${w}`, { variant: "section", orientation: "auto", error: "The postcode does not match the city." })}
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-3xl gap-8 sm:grid-cols-2">
			<Fieldset.Root disabled>
				<Fieldset.Legend>Bank account</Fieldset.Legend>
				<Field.Root for="{ctx.id}-holder">
					<Field.Label>Account holder</Field.Label>
					<Input value="Marlene Haberl" />
				</Field.Root>
				<Field.Root for="{ctx.id}-mandate">
					<Checkbox checked>Collect the fee by direct debit</Checkbox>
				</Field.Root>
			</Fieldset.Root>
			<Fieldset.Root required>
				<Fieldset.Legend>Training days</Fieldset.Legend>
				{#each ["Monday", "Wednesday", "Friday"] as day (day)}
					<Field.Root for="{ctx.id}-{day}" name="days">
						<Checkbox value={day}>{day}</Checkbox>
					</Field.Root>
				{/each}
			</Fieldset.Root>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<DoDont
			goodWhy="A fieldset names the group, and each control keeps its own Field, label and tab stop."
			badWhy="One Field around several controls: only the first gets the label's ids, and the others go unnamed."
		>
			{#snippet good()}<div class="w-64">{@render address(`${ctx.id}-good`)}</div>{/snippet}
			{#snippet bad()}
				<div class="w-64">
					<Field.Root for="{ctx.id}-bad">
						<Field.Label>Postcode and city</Field.Label>
						<Input />
					</Field.Root>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
