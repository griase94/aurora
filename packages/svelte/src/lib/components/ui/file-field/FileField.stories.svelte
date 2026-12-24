<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import * as Field from "../field/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { Textarea } from "../textarea/index.js";
	import { Button } from "../button/index.js";
	import { FileField } from "./index.js";
	import Demo, { LONG, PHOTO, RECEIPT, TAKES } from "./FileField.demo.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const kit: KitParameters = {
		importLine: 'import { FileField } from "@aurora/svelte/file-field";',
		status: "unverified",
		purpose: "One field for one file: choose it, drop it or take a photo, then see, replace or remove it.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/file-field/FileField.svelte",
		anatomy: [
			{ n: 1, label: "Frame: the field's edge and ground, and the place to drop a file", selector: '[data-slot="file-field-frame"]' },
			{ n: 2, label: "Place, 44 px in a row: the picture, the type's glyph or the spinner", selector: '[data-slot="file-field-place"]' },
			{ n: 3, label: "Words: the name, cut in its middle, over size and type", selector: '[data-slot="file-field-words"]' },
			{ n: 4, label: "Actions: replace and remove, or cancel", selector: '[data-slot="file-field-actions"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Reaches the empty or the read-only field; once it holds a file, its two buttons.", provenBy: "Keyboard" },
			{ keys: "Enter / Space", effect: "Opens the file picker, or presses the focused button; nothing in a read-only field.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "stack", classes: "its content; 96 with a file", guard: "file-field.spec.ts" },
			{ size: "row", classes: "min-height 64", guard: "file-field.spec.ts" },
			{ size: "split", classes: "min-height 96", guard: "file-field.spec.ts" },
			{ size: "stage", classes: "min-height 200", guard: "file-field.spec.ts" },
		],
		tokens: [
			"--au-field-ground",
			"--au-field-edge",
			"--au-field-edge-readonly",
			"--au-field-readonly-ground",
			"--au-field-width",
			"--au-surface-sunken",
			"--au-primary-tint",
			"--au-focus-ring",
			"--au-critical-mark",
		],
		related: ["Components/Fields/FieldGroup", "Components/Fields/Field", "Components/Fields/Input", "Components/Actions/IconButton"],
		guards: [
			"packages/svelte/src/lib/components/ui/file-field/FileField.test.ts",
			"packages/svelte/src/lib/components/ui/file-field/file.test.ts",
			"packages/svelte/src/lib/components/ui/file-field/file-field.hydrate.test.ts",
			"apps/docs/tests/kit/file-field.spec.ts",
		],
	};

	/** An upright scan, taller than its square: made up. */
	const SCAN = {
		name: "agreement-page-1.png",
		size: 640_000,
		type: "image/png",
		previewUrl:
			"data:image/svg+xml," +
			encodeURIComponent(
				'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420" viewBox="0 0 300 420"><rect width="300" height="420" fill="#fbfaf6"/><path d="M40 70h140M40 130h220M40 170h220M40 210h190M40 290h220M40 330h120" stroke="#8a8f96" stroke-width="10"/></svg>',
			),
	};
	/** "Ferry ticket, March 2026", made up. */
	const HEBREW = { name: "כרטיס-מעבורת-מרץ-2026.pdf", size: 96_000 };
	const VARIANTS = ["dropzone", "quiet"] as const;
	const LOOKS = {
		dropzone: "dropzone: a dashed area while it is empty; the default",
		quiet: "quiet: the frame of every field from the start",
	};
	const LAYOUTS = ["stack", "row", "split", "stage"] as const;
	const NOTES = {
		stack: "stack: the words over the buttons, as high as they are",
		row: "row: one line, 64 px high",
		split: "split: whole parts to press, 96 px high",
		stage: "stage: one tall target, 200 px high",
	};

	const { Story } = defineMeta({
		title: "Components/Fields/FileField",
		component: FileField,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			variant: { control: "inline-radio", options: VARIANTS },
			layout: { control: "inline-radio", options: ["auto", ...LAYOUTS] },
			accept: { control: "text" },
			maxBytes: { control: "number" },
			capture: { control: "boolean" },
		},
		args: {
			variant: "dropzone",
			layout: "auto",
			accept: TAKES.accept,
			maxBytes: TAKES.maxBytes,
			capture: true,
			required: false,
			readonly: false,
			disabled: false,
		},
	});
</script>

{#snippet caption(text: string)}<figcaption class="text-meta text-ink-500">{text}</figcaption>{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args, ctx)}
		<div class="w-full max-w-xl">
			<FieldGroup label="Receipt" for="{ctx.id}-file" hint="A photo or a PDF, up to 10 MB.">
				{#snippet children({ describedBy, invalid })}
					<FileField {...args} id="{ctx.id}-file" name="receipt" aria-describedby={describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex w-[34rem] max-w-full flex-col gap-6">
					<Demo id="{ctx.id}-a" capture />
					<Demo id="{ctx.id}-b" label="Ticket" stored={PHOTO} />
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-96 max-w-full"><Demo id="{ctx.id}-file" stored={RECEIPT} /></div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid w-full max-w-5xl grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-x-8 gap-y-6">
			<Demo id="{ctx.id}-empty" label="Empty" capture />
			<Demo id="{ctx.id}-over" label="A file is dragged over it" show="over" capture />
			<Demo id="{ctx.id}-busy" label="Being prepared" show="busy" />
			<Demo id="{ctx.id}-unknown" label="Being prepared, share unknown" show="busy" share={null} />
			<Demo id="{ctx.id}-filled" label="Filled" stored={RECEIPT} />
			<Demo id="{ctx.id}-photo" label="Filled with a picture" stored={PHOTO} />
			<Demo id="{ctx.id}-refused" label="Turned away" show="refused" capture />
			<Demo id="{ctx.id}-kept" label="Turned away, the file stays" show="refused" stored={RECEIPT} />
			<Demo id="{ctx.id}-required" label="Required and empty" error="Add the receipt." capture />
			<Demo id="{ctx.id}-link" label="Stored, with a link" stored={{ ...LONG, href: "#file" }} />
			<Demo id="{ctx.id}-disabled" label="Disabled" disabled />
			<Demo id="{ctx.id}-disabled-filled" label="Disabled with a file" disabled stored={RECEIPT} />
			<Demo id="{ctx.id}-readonly" label="Read-only" readonly stored={{ ...PHOTO, href: "#file" }} />
			<Demo id="{ctx.id}-readonly-empty" label="Read-only, empty" readonly />
		</div>
	{/snippet}
</Story>

<Story name="Variants" exportName="Variants">
	{#snippet template(_args, ctx)}
		<div class="flex w-full max-w-xl flex-col gap-8">
			{#each VARIANTS as variant (variant)}
				<figure class="m-0 flex flex-col gap-4" data-variant-frame={variant}>
					{@render caption(LOOKS[variant])}
					<Demo id="{ctx.id}-{variant}-e" label="Empty" {variant} capture />
					<Demo id="{ctx.id}-{variant}-o" label="A file is dragged over it" {variant} show="over" capture />
					<Demo id="{ctx.id}-{variant}-n" label="Required, without the camera" {variant} error="Add the receipt." />
					<Demo id="{ctx.id}-{variant}-a" label="Required, any file" {variant} accept={undefined} maxBytes={undefined} capture error="Add a file." />
					<Demo id="{ctx.id}-{variant}-b" label="Being prepared" {variant} show="busy" />
					<Demo id="{ctx.id}-{variant}-f" label="Filled" {variant} stored={SCAN} />
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Layouts" exportName="Layouts">
	{#snippet template(_args, ctx)}
		<div class="flex w-full max-w-3xl flex-col gap-8">
			{#each LAYOUTS as layout (layout)}
				<figure class="m-0 flex flex-col gap-3" data-layout-frame={layout}>
					{@render caption(NOTES[layout])}
					<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4">
						<Demo id="{ctx.id}-{layout}-e" label="Empty" {layout} variant="quiet" capture />
						<Demo id="{ctx.id}-{layout}-b" label="Being prepared" {layout} variant="quiet" show="busy" />
						<Demo id="{ctx.id}-{layout}-f" label="Filled" {layout} variant="quiet" stored={PHOTO} />
						<Demo id="{ctx.id}-{layout}-d" label="Filled with a document" {layout} variant="quiet" stored={{ ...RECEIPT, href: "#file" }} />
						<Demo id="{ctx.id}-{layout}-n" label="Without the camera" error="Add the receipt." {layout} variant="quiet" />
						<Demo id="{ctx.id}-{layout}-r" label="Read-only" {layout} variant="quiet" stored={PHOTO} readonly />
					</div>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths">
	{#snippet template(_args, ctx)}
		<div class="flex w-full flex-col gap-8">
			{#each [320, 390, 768, 1280] as w (w)}
				<figure class="m-0 flex max-w-full flex-col gap-2" style="width: {w}px">
					{@render caption(`${w} px, with a page's 16 px at each side`)}
					<div class="flex flex-col gap-4 rounded-surface border border-hairline bg-card px-4 py-5" data-fit-part="page-{w}">
						<Demo id="{ctx.id}-{w}-en" capture />
						<Demo id="{ctx.id}-{w}-de" lang="de" label="Beleg" capture />
						<Demo id="{ctx.id}-{w}-long" label="Agreement" stored={LONG} />
						<Demo id="{ctx.id}-{w}-bad" label="Agreement, not readable" stored={LONG} error="Add a sharper scan." />
					</div>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Writing direction" exportName="Direction">
	{#snippet template(_args, ctx)}
		<div class="flex w-full max-w-sm flex-col gap-6">
			{#each ["ltr", "rtl"] as const as dir (dir)}
				<figure class="m-0 flex flex-col gap-3" {dir} data-direction={dir}>
					{@render caption(dir === "ltr" ? "A page that reads from the left" : "A page that reads from the right")}
					<Demo id="{ctx.id}-{dir}-latin" label="Receipt" stored={RECEIPT} />
					<Demo id="{ctx.id}-{dir}-hebrew" label="Ticket" stored={HEBREW} />
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="In a form" exportName="InAForm">
	{#snippet template(_args, ctx)}
		<form class="form-rows flex w-full max-w-xl flex-col" onsubmit={(e) => e.preventDefault()}>
			<FieldGroup label="What was it for?" for="{ctx.id}-title">
				{#snippet children({ describedBy, invalid })}
					<Input id="{ctx.id}-title" name="title" value="Ferry to the island" aria-describedby={describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Receipt" for="{ctx.id}-receipt" hint="The date and the amount must be readable.">
				{#snippet children({ describedBy, invalid })}
					<FileField {...TAKES} id="{ctx.id}-receipt" name="receipt" required capture aria-describedby={describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Ticket" for="{ctx.id}-ticket" error="Add the ticket.">
				{#snippet children({ describedBy, invalid })}
					<FileField {...TAKES} id="{ctx.id}-ticket" name="ticket" required capture aria-describedby={describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Agreement" for="{ctx.id}-agreement" optional>
				{#snippet children({ describedBy, invalid })}
					<FileField {...TAKES} id="{ctx.id}-agreement" name="agreement" stored={LONG} aria-describedby={describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Note" for="{ctx.id}-note" optional>
				{#snippet children({ describedBy, invalid })}
					<Textarea id="{ctx.id}-note" name="note" rows={2} aria-describedby={describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<Button type="submit">Send</Button>
		</form>
	{/snippet}
</Story>

<Story name="In a Field" exportName="InField" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex w-96 max-w-full flex-col gap-6">
			<Field.Root name="receipt" required description="A photo or a PDF.">
				<Field.Label>Receipt</Field.Label>
				<FileField {...TAKES} />
			</Field.Root>
			<Field.Root name="ticket" error="The ticket is not readable. Add a sharper photo.">
				<Field.Label>Ticket</Field.Label>
				<FileField {...TAKES} stored={PHOTO} />
			</Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="Own parts" exportName="Parts" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="w-full max-w-xl">
			<Field.Root for="{ctx.id}-file">
				<Field.Label>Receipt</Field.Label>
				<FileField {...TAKES} stored={RECEIPT}>
					{#snippet head()}Page 1 counts as the receipt.{/snippet}
					{#snippet preview(file)}<span class="text-meta font-semibold text-ink-700" title={file.name}>A4</span>{/snippet}
				</FileField>
			</Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, canvasElement, userEvent }) => {
	const input = canvasElement.querySelector<HTMLInputElement>('input[type="file"]')!;
	await userEvent.tab();
	await expect(input).toHaveFocus();
	await userEvent.upload(input, new File(["%PDF"], "receipt-march.pdf", { type: "application/pdf" }));
	let opened = 0;
	// The picker belongs to the system: count that it was asked for.
	input.addEventListener("click", (e) => {
		opened += 1;
		e.preventDefault();
	});
	const replace = await canvas.findByRole("button", { name: "Replace receipt-march.pdf" });
	const remove = canvas.getByRole("button", { name: "Remove receipt-march.pdf" });
	input.focus();
	await userEvent.tab();
	await expect(replace).toHaveFocus();
	await userEvent.keyboard("{Enter}");
	await expect(opened).toBe(1);
	await userEvent.tab();
	await expect(remove).toHaveFocus();
	await userEvent.keyboard(" ");
	await waitFor(() => expect(input).toHaveFocus());
	await expect(input.files).toHaveLength(0);
	const locked = canvasElement.querySelectorAll<HTMLInputElement>('input[type="file"]')[1]!;
	let kept = 0;
	locked.addEventListener("click", (e) => setTimeout(() => (kept += Number(e.defaultPrevented))));
	await userEvent.tab();
	await expect(locked).toHaveFocus();
	await userEvent.keyboard("{Enter}");
	await waitFor(() => expect(kept).toBe(1));
}}>
	{#snippet template(_args, ctx)}
		<div class="flex w-96 max-w-full flex-col gap-6">
			<Demo id="{ctx.id}-file" />
			<Demo id="{ctx.id}-readonly" label="Ticket, read-only" readonly stored={RECEIPT} />
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<DoDont
			goodWhy="The label names the document and the hint says what fits, before anybody chooses."
			badWhy="A label that repeats the act names nothing, and the limit comes as a surprise after the pick."
		>
			{#snippet good()}<Demo id="{ctx.id}-good" label="Receipt" hint="A photo or a PDF, up to 10 MB." />{/snippet}
			{#snippet bad()}<Demo id="{ctx.id}-bad" label="Upload" accept={undefined} maxBytes={undefined} />{/snippet}
		</DoDont>
	{/snippet}
</Story>
