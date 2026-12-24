<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Button } from "@aurora/svelte/button";
	import { Checkbox } from "@aurora/svelte/checkbox";
	import { DateField } from "@aurora/svelte/date-field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { Input } from "@aurora/svelte/input";
	import { RadioGroup } from "@aurora/svelte/radio-group";
	import { Select } from "@aurora/svelte/select";
	import { FLAT_PRIMARY, LOOK_AXES } from "@aurora/tokens/tokens";
	import BrandPreview from "../handbuch/BrandPreview.svelte";
	import TokenRoleTable from "../handbuch/TokenRoleTable.svelte";

	const EDGES = LOOK_AXES.edges;
	const DEPTH = LOOK_AXES.depth;

	const SEATING = [
		{ value: "hall", label: "In the hall" },
		{ value: "garden", label: "In the garden" },
	];

	/**
	 * The knobs a custom scope sets, from the one the control offers: the hover
	 * and the read-only edge keep a small lead, as they do in every preset.
	 */
	function customKnobs(rest: number): string {
		const lead = Math.min(100, rest + 10);
		return `--au-edges-rest: ${rest}%; --au-edges-hover: ${lead}%; --au-edges-readonly: ${lead}%`;
	}

	/** A control another story of this file owns. */
	const HIDDEN = { table: { disable: true } };

	/** One knob of a custom depth scope, in percent. */
	const depthKnob = (description: string) => ({
		control: { type: "range" as const, min: 0, max: 100, step: 1 },
		if: { arg: "depth", eq: "custom" },
		description,
		table: { disable: false },
	});

	/** The style of the Depth specimen: the knobs of a custom scope, the brand's flat primary. */
	function depthStyle(
		args: { depth?: string; commit?: number; contact?: number; key?: number; primary?: string },
		mode: "light" | "dark",
	): string | undefined {
		const knobs =
			args.depth === "custom"
				? [
						`--au-depth-commit: ${args.commit ?? 0}%`,
						`--au-depth-contact: ${args.contact ?? 0}%`,
						`--au-depth-key: ${args.key ?? 0}%`,
					]
				: [];
		const primary =
			args.primary === "flat"
				? Object.entries(FLAT_PRIMARY).map(([name, value]) => `--${name}: ${value[mode] ?? value.light}`)
				: [];
		return [...knobs, ...primary].join("; ") || undefined;
	}

	/** The controls of the Depth story, in place of the edges ones. */
	const DEPTH_ARG_TYPES = {
		edges: HIDDEN,
		rest: HIDDEN,
		depth: {
			control: "inline-radio" as const,
			options: [...DEPTH.presets, "custom"],
			description: "The value of data-aurora-depth on the card.",
			table: { disable: false },
		},
		commit: depthKnob("Custom only: the share of its lift a filled commit other than the primary wears, in percent."),
		contact: depthKnob("Custom only: the share of the contact shadow under a neutral button, in percent."),
		key: depthKnob("Custom only: the share of the key (top light, face, underside) a neutral button wears, in percent."),
		primary: {
			control: "inline-radio" as const,
			options: ["full", "flat"],
			description: "The brand's primary button, which is not on the axis: with its depth, or with FLAT_PRIMARY.",
			table: { disable: false },
		},
	};

	const { Story } = defineMeta({
		title: "Foundations/Theming and brands",
		argTypes: {
			edges: {
				control: "inline-radio",
				options: [...EDGES.presets, "custom"],
				description: "The value of data-aurora-edges on the form.",
			},
			rest: {
				control: { type: "range", min: 0, max: 100, step: 1 },
				if: { arg: "edges", eq: "custom" },
				description: "Custom only: the share of the brand's strong field edge a field rests on, in percent.",
			},
			depth: HIDDEN,
			commit: HIDDEN,
			contact: HIDDEN,
			key: HIDDEN,
			primary: HIDDEN,
		},
		args: {
			edges: EDGES.default as string,
			rest: 35,
			depth: DEPTH.default as string,
			commit: 60,
			contact: 100,
			key: 40,
			primary: "full",
		},
	});
</script>

<!-- One of everything that draws an outline: what the axis moves (the fields
     and the secondary button) beside what it leaves alone (the checkbox and
     the radios keep their 3:1 edge, the invalid field its red one). -->
{#snippet eventForm(id: string)}
	<div class="rounded-surface bg-card shadow-elev-1 text-ink-900 grid content-start gap-4 p-4">
		<FieldGroup label="Event" for="{id}-event">
			{#snippet children({ describedBy, invalid })}
				<Input id="{id}-event" value="Summer picnic" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Room" for="{id}-room">
			{#snippet children({ describedBy, invalid })}
				<Select id="{id}-room" aria-describedby={describedBy} aria-invalid={invalid}>
					<option value="large">Large hall</option>
					<option value="small">Small hall</option>
				</Select>
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Date" for="{id}-date">
			{#snippet children({ describedBy, invalid })}
				<DateField id="{id}-date" name="{id}-date" value="2030-06-15" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Booking number" for="{id}-number" hint="Set when the booking was made.">
			{#snippet children({ describedBy, invalid })}
				<Input id="{id}-number" value="B-1042" readonly aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Guests" for="{id}-guests" error="Enter how many guests you expect.">
			{#snippet children({ describedBy, invalid })}
				<Input id="{id}-guests" inputmode="numeric" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<RadioGroup label="Seating" items={SEATING} value="hall" />
		<Checkbox><span class="text-body">Send me a reminder</span></Checkbox>
		<div class="flex flex-wrap gap-2">
			<Button>Book</Button>
			<Button variant="secondary">Save draft</Button>
		</div>
	</div>
{/snippet}

<Story name="Edges" exportName="Edges">
	{#snippet template(args, context)}
		<div
			class="max-w-sm"
			data-aurora-edges={args.edges}
			style={args.edges === "custom" ? customKnobs(args.rest ?? 0) : undefined}
		>
			{@render eventForm(context.id)}
		</div>
	{/snippet}
</Story>

<Story name="Edges side by side" exportName="EdgesSideBySide" tags={["!dev"]}>
	{#snippet template(_args, context)}
		<div class="grid gap-4">
			{#each ["light", "dark"] as const as mode (mode)}
				<!-- A brand scope per mode; the presets inside it are plain elements. -->
				<div
					data-theme="aurora"
					data-aurora-mode={mode}
					class="rounded-surface bg-wash text-ink-900 grid gap-3 p-4"
				>
					<p class="text-meta text-ink-700 m-0">{mode === "light" ? "Light" : "Dark"}</p>
					<div class="grid gap-4" style="grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr))">
						{#each EDGES.presets as preset (preset)}
							<figure class="m-0 grid content-start gap-2" data-aurora-edges={preset}>
								<figcaption class="text-meta text-ink-700">
									<code>{preset}</code>{preset === (EDGES.default as string) ? " (default)" : ""}
								</figcaption>
								{@render eventForm(`${context.id}-${mode}-${preset}`)}
							</figure>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- The four commits, then what the axis leaves alone. The primary keeps its
     full depth in every value. -->
{#snippet buttonRows()}
	<div class="rounded-surface bg-card shadow-elev-1 text-ink-900 grid content-start gap-3 p-4">
		<div class="flex flex-wrap gap-2">
			<Button>Save</Button>
			<Button variant="secondary">Cancel</Button>
		</div>
		<div class="flex flex-wrap gap-2">
			<Button tone="critical">Delete</Button>
			<Button tone="success">Approve</Button>
		</div>
		<div class="flex flex-wrap gap-2">
			<Button variant="ghost">More</Button>
			<Button variant="secondary" disabled>Unavailable</Button>
		</div>
	</div>
{/snippet}

<Story name="Depth" exportName="Depth" argTypes={DEPTH_ARG_TYPES}>
	{#snippet template(args, context)}
		{@const mode = context.globals["theme"] === "Dark" ? "dark" : "light"}
		{@const flat = args.primary === "flat"}
		<!-- A flat primary is a brand's: the wrapper is a brand scope then, which
		     restates the mode it stands in. -->
		<div
			class="max-w-md"
			data-theme={flat ? "aurora" : undefined}
			data-aurora-mode={flat ? mode : undefined}
			data-aurora-depth={args.depth}
			style={depthStyle(args, mode)}
		>
			{@render buttonRows()}
		</div>
	{/snippet}
</Story>

<Story name="Depth side by side" exportName="DepthSideBySide" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid gap-4">
			{#each ["light", "dark"] as const as mode (mode)}
				<!-- A brand scope per mode; the presets inside it are plain elements. -->
				<div
					data-theme="aurora"
					data-aurora-mode={mode}
					class="rounded-surface bg-wash text-ink-900 @container grid gap-3 p-4"
				>
					<p class="text-meta text-ink-700 m-0">{mode === "light" ? "Light" : "Dark"}</p>
					<!-- Four values: one column, two rows of two, or one row, never three and one. -->
					<div class="grid grid-cols-1 gap-4 @xl:grid-cols-2 @6xl:grid-cols-4">
						{#each DEPTH.presets as preset (preset)}
							<figure class="m-0 grid content-start gap-2" data-aurora-depth={preset}>
								<figcaption class="text-meta text-ink-700">
									<code>{preset}</code>{preset === (DEPTH.default as string) ? " (default)" : ""}
								</figcaption>
								{@render buttonRows()}
							</figure>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="The brand contract" exportName="BrandSlots" tags={["!dev"]}>
	{#snippet template()}
		<TokenRoleTable owner="brand" caption="The slots of the brand contract" />
	{/snippet}
</Story>

<Story name="Core roles" exportName="CoreRoles" tags={["!dev"]}>
	{#snippet template()}
		<TokenRoleTable owner="core" caption="The roles every brand shares" />
	{/snippet}
</Story>

<Story name="Generated brands" exportName="GeneratedBrands" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid gap-8">
			<BrandPreview
				title="Two seeds: the two-colour button"
				input={{ id: "kranich", primary: "#0f766e", accent: "#f59e0b" }}
			/>
			<BrandPreview
				title="A pale seed keeps its colour and takes dark ink"
				input={{ id: "sonne", primary: "#ffd400", ground: "flat" }}
			/>
			<BrandPreview
				title="A dark seed is lifted in Dark"
				input={{ id: "tinte", primary: "#0b0b0f", ground: "flat" }}
			/>
		</div>
	{/snippet}
</Story>
