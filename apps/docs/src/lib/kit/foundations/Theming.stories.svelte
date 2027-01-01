<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Button } from "@aurora/svelte/button";
	import { Callout } from "@aurora/svelte/callout";
	import { Checkbox } from "@aurora/svelte/checkbox";
	import { DateField } from "@aurora/svelte/date-field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { Input } from "@aurora/svelte/input";
	import { RadioGroup } from "@aurora/svelte/radio-group";
	import { Select } from "@aurora/svelte/select";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { FLAT_PRIMARY, LOOK_AXES } from "@aurora/tokens/tokens";
	import BrandPreview from "../handbuch/BrandPreview.svelte";
	import TokenRoleTable from "../handbuch/TokenRoleTable.svelte";

	const EDGES = LOOK_AXES.edges;
	const DEPTH = LOOK_AXES.depth;
	/** The values to choose from: a deprecated one still works, and is not offered. */
	const DEPTHS = DEPTH.presets.filter((preset) => !("deprecated" in DEPTH.about[preset]));
	const TONES = LOOK_AXES.tones;
	const QUIET = LOOK_AXES.quiet;

	/** The grounds of the "Quiet surfaces" boards: a card, and a page with a colour of its own. */
	const QUIET_GROUNDS = [
		{ id: "card", name: "On a card", class: "bg-card shadow-elev-1", style: undefined },
		{ id: "page", name: "On a tinted page", class: "border-hairline border", style: "background: light-dark(#fdeef5, #100315)" },
	] as const;

	/** A pressable tile per state. Hover and press are drawn still, with what the utility sets there. */
	const QUIET_TILES = [
		{ name: "At rest", attrs: {} },
		{ name: "Under a pointer", attrs: { style: "--_film: var(--au-quiet-film)" } },
		{
			name: "Held",
			attrs: { style: "--_film: var(--au-quiet-film-press); box-shadow: inset 0 0 0 1px var(--au-quiet-edge)" },
		},
		{ name: "Chosen", attrs: { "data-selected": "" } },
		{ name: "Current", attrs: { "aria-current": "true" as const } },
		{ name: "Disabled", attrs: { disabled: true } },
	];

	/** The planes of the "Tints on an overlay" board; the last one is the overlay without the axis. */
	const PLANES = [
		{ id: "card", name: "On a card", value: "page", class: "bg-card shadow-elev-1" },
		{ id: "overlay", name: "On an overlay", value: "overlay", class: "bg-popover shadow-elev-4" },
		{ id: "flat", name: "On an overlay, with the card's tints", value: "page", class: "bg-popover shadow-elev-4" },
	] as const;

	/** Two balances over eight months, as the points of a curve in a 160 by 40 box. */
	const BALANCES = [
		{
			sign: "negative",
			label: "Harbour festival",
			amount: "−1,240.50 €",
			note: "Below zero since May",
			curve: "0,8 23,10 46,9 69,16 91,20 114,27 137,30 160,35",
		},
		{
			sign: "positive",
			label: "Reading club",
			amount: "3,815.00 €",
			note: "Up since March",
			curve: "0,34 23,33 46,28 69,29 91,21 114,17 137,12 160,6",
		},
	] as const;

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
			options: [...DEPTHS, "custom"],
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

	/** The control of the Tones story, in place of the edges ones. */
	const TONES_ARG_TYPES = {
		edges: HIDDEN,
		rest: HIDDEN,
		tones: {
			control: "inline-radio" as const,
			options: [...TONES.presets],
			description: "The value of data-aurora-tones on the board.",
			table: { disable: false },
		},
	};

	/** The control of the Quiet surfaces story, in place of the edges ones. */
	const QUIET_ARG_TYPES = {
		edges: HIDDEN,
		rest: HIDDEN,
		quiet: {
			control: "inline-radio" as const,
			options: [...QUIET.presets],
			description: "The value of data-aurora-quiet on the boards.",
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
			tones: HIDDEN,
			quiet: HIDDEN,
			commit: HIDDEN,
			contact: HIDDEN,
			key: HIDDEN,
			primary: HIDDEN,
		},
		args: {
			edges: EDGES.default as string,
			rest: 35,
			depth: DEPTH.default as string,
			tones: TONES.default as string,
			quiet: QUIET.default as string,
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
					<div class="grid grid-cols-1 gap-4 @xl:grid-cols-2">
						{#each DEPTHS as preset (preset)}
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

<!-- What the axis moves, then two balances, which it leaves alone. The toast is a
     still copy: the page has one list of toasts, so a real one cannot stand in
     several scopes at once. -->
{#snippet toneBoard(id: string)}
	<div class="rounded-surface bg-card shadow-elev-1 text-ink-900 @container grid content-start gap-4 p-4">
		<div class="flex flex-wrap gap-2">
			<StatusPill tone="critical">Overdue</StatusPill>
			<StatusPill tone="warn">Due soon</StatusPill>
			<StatusPill tone="success">Paid</StatusPill>
		</div>
		<div class="grid gap-2">
			<Callout role="note" tone="critical" title="The booking was refused" subtitle="The hall is taken on that day." />
			<Callout role="note" tone="warn" title="Two answers are missing" subtitle="The list closes on Friday." />
			<Callout role="note" tone="success" title="The picnic is planned" subtitle="Everyone has been invited." />
		</div>
		<div
			class="rounded-surface border-severity-success-edge bg-severity-success-tint text-severity-success-on-tint flex items-center gap-3 border p-4"
			style="box-shadow: var(--elev-3-drop)"
		>
			<span
				class="bg-severity-success-tile rounded-control inline-flex size-7 shrink-0 items-center justify-center"
				aria-hidden="true">✓</span
			>
			<span class="text-body grid gap-0.5">
				<span class="font-semibold">Payment booked</span>
				<span>Invoice 1042, 69.00 €</span>
			</span>
		</div>
		<FieldGroup label="Guests" for="{id}-tone-guests" error="Enter how many guests you expect.">
			{#snippet children({ describedBy, invalid })}
				<Input id="{id}-tone-guests" inputmode="numeric" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<div class="flex flex-wrap gap-2">
			<Button>Save</Button>
			<Button tone="critical">Delete</Button>
			<Button tone="success">Approve</Button>
		</div>
		<div class="grid grid-cols-1 gap-3 @sm:grid-cols-2">
			{#each BALANCES as balance (balance.sign)}
				{@const role = `--au-figure-${balance.sign}`}
				<div class="rounded-control border-hairline grid content-start gap-1 border p-3">
					<span class="text-meta text-ink-700">{balance.label}</span>
					<span
						class="text-title font-semibold whitespace-nowrap tabular-nums {balance.sign === 'negative'
							? 'text-figure-negative'
							: 'text-figure-positive'}">{balance.amount}</span
					>
					<svg viewBox="0 0 160 40" class="h-10 w-full" preserveAspectRatio="none" aria-hidden="true">
						<polygon points="0,40 {balance.curve} 160,40" style="fill: var({role}-tint)" />
						<polyline
							points={balance.curve}
							fill="none"
							stroke-width="2"
							vector-effect="non-scaling-stroke"
							style="stroke: var({role}-mark)"
						/>
					</svg>
					<span class="text-meta text-ink-700">{balance.note}</span>
				</div>
			{/each}
		</div>
	</div>
{/snippet}

<Story name="Tones" exportName="Tones" argTypes={TONES_ARG_TYPES}>
	{#snippet template(args, context)}
		<div class="max-w-xl" data-aurora-tones={args.tones}>
			{@render toneBoard(context.id)}
		</div>
	{/snippet}
</Story>

<Story name="Tones side by side" exportName="TonesSideBySide" tags={["!dev"]}>
	{#snippet template(_args, context)}
		<!-- The page column of a list, so the boards keep their size on a very wide screen. -->
		<div class="mx-auto grid w-full gap-4" style="max-width: var(--au-page-width-list, 75rem)">
			{#each ["light", "dark"] as const as mode (mode)}
				<!-- A brand scope per mode; the presets inside it are plain elements. -->
				<div
					data-theme="aurora"
					data-aurora-mode={mode}
					class="rounded-surface bg-wash text-ink-900 @container grid gap-3 p-4"
				>
					<p class="text-meta text-ink-700 m-0">{mode === "light" ? "Light" : "Dark"}</p>
					<div class="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
						{#each TONES.presets as preset (preset)}
							<figure class="m-0 grid content-start gap-2" data-aurora-tones={preset}>
								<figcaption class="text-meta text-ink-700">
									<code>{preset}</code>{preset === (TONES.default as string) ? " (default)" : ""}
								</figcaption>
								{@render toneBoard(`${context.id}-${mode}-${preset}`)}
							</figure>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- What a tint lies on: the same board on a card and on an overlay. In Light they are
     alike; in Dark a tint on the overlay lies below it. The last board shows what the
     overlay would look like with the card's tints. -->
<Story name="Tints on an overlay" exportName="TintsOnAnOverlay" tags={["!dev"]}>
	{#snippet template(_args, context)}
		<div class="mx-auto grid w-full gap-4" style="max-width: var(--au-page-width-list, 75rem)">
			{#each ["light", "dark"] as const as mode (mode)}
				<div
					data-theme="aurora"
					data-aurora-mode={mode}
					data-tint-planes={mode}
					class="rounded-surface bg-wash text-ink-900 @container grid gap-3 p-4"
				>
					<p class="text-meta text-ink-700 m-0">{mode === "light" ? "Light" : "Dark"}</p>
					<div class="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
						{#each PLANES as plane (plane.name)}
							<figure class="m-0 grid content-start gap-2">
								<figcaption class="text-meta text-ink-700">{plane.name}</figcaption>
								<div
									class={["rounded-surface grid content-start gap-3 p-4", plane.class]}
									data-aurora-plane={plane.value}
									data-tint-plane={plane.value}
								>
									<p class="text-title-s m-0 font-semibold">Close the year</p>
									<Callout role="note" tone="critical" title="Two bookings have no receipt" subtitle="Add them before you close." />
									<Callout role="note" tone="warn" title="One contribution is open" subtitle="Reminded on 3 March." />
									<Callout role="note" tone="success" title="The balance is right" subtitle="It matches the bank." />
									<Callout role="note" tone="info" title="You can open it again" subtitle="Until the report is sent." />
									<Callout role="note" tone="neutral" title="42 bookings, 3 accounts" />
									<div class="flex flex-wrap gap-2">
										<StatusPill tone="critical">Overdue</StatusPill>
										<StatusPill tone="warn">Due soon</StatusPill>
										<StatusPill tone="success">Paid</StatusPill>
									</div>
									<div class="flex flex-wrap gap-2 tabular-nums" data-tint-figures>
										<span class="bg-figure-negative-tint text-figure-negative text-meta rounded-full px-2.5 py-1 font-medium">−1,240.50 €</span>
										<span class="bg-figure-positive-tint text-figure-positive text-meta rounded-full px-2.5 py-1 font-medium">3,180.00 €</span>
									</div>
									<div class="rounded-control bg-selected-tint text-(--au-selected-text) text-body px-3 py-2 font-medium" id="{context.id}-{mode}-{plane.id}">
										The chosen row
									</div>
									<div class="flex flex-wrap justify-end gap-2">
										<Button variant="secondary">Later</Button>
										<Button>Close the year</Button>
									</div>
								</div>
							</figure>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- What the axis moves, on the two grounds a quiet surface meets. The hovered row is a
     still copy: it wears the fill a row takes under a pointer. -->
{#snippet quietBoard(ground: (typeof QUIET_GROUNDS)[number])}
	<div
		class={["rounded-surface text-ink-900 grid content-start gap-3 p-4", ground.class]}
		style={ground.style}
		data-quiet-ground={ground.id}
	>
		<p class="text-meta text-ink-700 m-0">{ground.name}</p>
		<div class="bg-muted rounded-control grid gap-1 p-3">
			<span class="text-body font-medium">A well</span>
			<span class="text-meta text-ink-500">The hall is booked until 22:00.</span>
		</div>
		<button type="button" class="quiet-pressable focus-visible:focus-ring rounded-control flex items-center gap-3 p-3 text-start">
			<span
				class="quiet-icon rounded-inner text-body inline-flex size-8 shrink-0 items-center justify-center font-semibold"
				aria-hidden="true">42</span
			>
			<span class="grid gap-0.5">
				<span class="text-body font-medium">Seats left</span>
				<span class="text-meta text-ink-500">Of 120 in the large hall</span>
			</span>
		</button>
		<div class="flex flex-wrap gap-2">
			<StatusPill tone="neutral">Draft</StatusPill>
			<StatusPill tone="open">Open</StatusPill>
			<StatusPill intent="classification">Members only</StatusPill>
		</div>
		<div class="rounded-control flex items-center justify-between gap-3 bg-(--au-quiet-hover) px-3 py-2">
			<span class="text-body">A row under a pointer</span>
			<span class="text-meta text-ink-700">14 June</span>
		</div>
		<Callout role="note" tone="neutral" title="The list closes on Friday" subtitle="You can still change it until then." />
		<div class="grid grid-cols-2 gap-2">
			{#each QUIET_TILES as tile (tile.name)}
				<button
					type="button"
					class="quiet-pressable focus-visible:focus-ring rounded-control text-body min-h-11 px-3 py-2 text-start font-medium"
					{...tile.attrs}>{tile.name}</button
				>
			{/each}
		</div>
	</div>
{/snippet}

<Story name="Quiet surfaces" exportName="QuietSurfaces" argTypes={QUIET_ARG_TYPES}>
	{#snippet template(args)}
		<div class="grid max-w-3xl gap-4 sm:grid-cols-2" data-aurora-quiet={args.quiet}>
			{#each QUIET_GROUNDS as ground (ground.id)}
				{@render quietBoard(ground)}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Quiet surfaces side by side" exportName="QuietSurfacesSideBySide" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid gap-4">
			{#each ["light", "dark"] as const as mode (mode)}
				<!-- A brand scope per mode; the presets inside it are plain elements. -->
				<div
					data-theme="aurora"
					data-aurora-mode={mode}
					class="rounded-surface bg-wash text-ink-900 grid gap-3 p-4"
				>
					<p class="text-meta text-ink-700 m-0">{mode === "light" ? "Light" : "Dark"}</p>
					<div class="grid gap-4" style="grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr))">
						{#each QUIET.presets as preset (preset)}
							<figure class="m-0 grid content-start gap-2" data-aurora-quiet={preset}>
								<figcaption class="text-meta text-ink-700">
									<code>{preset}</code>{preset === (QUIET.default as string) ? " (default)" : ""}
								</figcaption>
								{#each QUIET_GROUNDS as ground (ground.id)}
									{@render quietBoard(ground)}
								{/each}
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
