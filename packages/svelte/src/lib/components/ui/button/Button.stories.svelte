<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import {
		Button,
		BUTTON_SIZES,
		BUTTON_VARIANTS,
		BUTTON_TONES,
		resolveButtonLook,
		BUTTON_SIZE_ALIASES,
		BUTTON_VARIANT_ALIASES,
	} from "./index.js";
	import { GateReason } from "../gate-line/index.js";
	import FileText from "@lucide/svelte/icons/file-text";
	import { Input } from "../input/index.js";
	import { IconButton } from "../icon-button/index.js";
	import { CARD_SURFACE } from "../card-class.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import Stage from "$kit/handbuch/Stage.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import DoneDemo from "./Button.done-demo.svelte";
	import WaitingDemo from "./Button.waiting-demo.svelte";
	import Plus from "@lucide/svelte/icons/plus";
	import Check from "@lucide/svelte/icons/check";
	import X from "@lucide/svelte/icons/x";
	import Download from "@lucide/svelte/icons/download";

	// Enumerated from the component, never typed: the matrix can only show what
	// the Button really has. Aliases are `kit.aliases`, a closed table after the props (chapter 10).
	const ROW_SIZES = ["sm", "md", "lg", "xl"] as const;
	const ALIASES = [
		...Object.entries(BUTTON_VARIANT_ALIASES).map(([from, to]) => ({ kind: "variant", from, to })),
		...Object.entries(BUTTON_SIZE_ALIASES).map(([from, to]) => ({ kind: "size", from, to })),
	];

	/** The three grounds of a page, and what `--au-button-secondary-ground` held before it was a layer. */
	const SURFACES = [
		{ name: "Page", class: "bg-background" },
		{ name: "Card", class: `${CARD_SURFACE} bg-card` },
		{ name: "Dialog", class: "bg-popover shadow-elev-3" },
	] as const;
	const CARD_GROUND = {
		"--au-button-secondary-ground": "var(--card)",
		"--au-button-secondary-ground-hover": "color-mix(in oklch, var(--card), var(--ink-900) 6%)",
	} as const;

	const IMPORT_LINE = 'import { Button } from "@aurora/svelte/button";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		aliases: ALIASES,
		status: "stable",
		purpose:
			"Trigger an action. Aurora's only button: a bare <Button> is already the right height beside a field and under a thumb.",
		lineage: "kit-modified",
		source: "packages/svelte/src/lib/components/ui/button/button.svelte",
		anatomy: [
			{ n: 1, label: "The button: one control radius, one focus ring", selector: '[data-slot="button"]' },
			{
				n: 2,
				label: "Busy: the spinner takes the first icon's place; no box at rest",
				selector: '[data-slot="button-spinner"]',
			},
		],
		keymap: [
			{ keys: "Tab", effect: "Moves focus to the button, gated ones included", provenBy: "Keyboard" },
			{ keys: "Enter", effect: "Triggers it", provenBy: "Keyboard" },
			{ keys: "Space", effect: "Triggers it", provenBy: "Keyboard" },
		],
		canon: [
			{
				size: "sm",
				classes: "h-8 px-3 + hit-area (44 under a coarse pointer); 13px body type at medium weight, so a row action is no darker than its row",
				guard: "apps/docs/tests/kit target-size spec; button.test.ts snapshot",
			},
			{
				size: "md (default)",
				classes: "min-h-11 py-2 px-4 font-semibold md:min-h-10; wraps between words, so 200 % text grows it instead of clipping",
				guard: "control-height-canon.test.ts: md is cta plus the md step and the 16px padding step",
			},
			{
				size: "cta",
				classes: "min-h-11 py-2 px-5 font-semibold; wraps like md",
				guard:
					"control-height-canon.test.ts: flat 44 px on every viewport. kit-adoption-guard.test.ts: no breakpoint height on a cta",
			},
			{ size: "icon-sm", classes: "size-8 + hit-area", guard: "button.test.ts snapshot" },
			{ size: "icon", classes: "h-11 w-11 md:h-10 md:w-10", guard: "control-height-canon.test.ts" },
		],
		tokens: [
			"--c-duo",
			"--c-duo-shift",
			"--c-elev",
			"--c-elev-hi",
			"--c-press",
			"--au-button-secondary-ground",
			"--au-button-secondary-ground-hover",
			"--au-button-secondary-ground-off",
			"--au-button-secondary-edge-off",
			"--au-button-critical-elev",
			"--au-button-critical-elev-hover",
			"--au-button-critical-press",
			"--au-button-success-elev",
			"--au-button-success-elev-hover",
			"--au-button-success-press",
			"--au-button-secondary-elev",
			"--au-button-secondary-press",
			"--au-button-secondary-face",
			"--c-off",
			"--c-off-edge",
			"--field-edge",
			"--ring",
			"--card",
			"--sev-critical",
			"--sev-critical-hover",
			"--sev-critical-tint",
			"--sev-critical-on-tint",
			"--sev-critical-edge",
			"--cta-success",
			"--cta-success-hover",
			"--primary-text",
		],
		related: ["Components/Actions/CloseButton", "Components/Fields/GateLine", "Components/Actions/InlineConfirm"],
		guards: [
			"packages/svelte/src/lib/components/ui/button/button.test.ts",
			"tests/unit/control-height-canon.test.ts",
			"tests/unit/kit-adoption-guard.test.ts",
			"apps/docs/tests/kit/forced-colors.spec.ts",
		],
		knownIssues: [],
		history: [
			{
				date: "2026-10-27",
				ruling:
					"Busy shows its label beside the spinner (the spinner takes the first icon's place, else steps in before the label) and never gets narrower than rest. Busy wins over disabled: aria-disabled and focusable, so a submit that starts never drops focus to the page (closes the 2026-09-15 known gap).",
				ref: "button.svelte isDisabled, button.css Busy",
			},
			{
				date: "2026-10-26",
				ruling:
					"One size scale (sm, md default, cta, icon-sm, icon) and one variant set (primary, secondary, ghost, link, critical, critical-subtle, warn-subtle, success); the old names resolve for one release. A bare Button is md (44/40). Gated is a state of its own. One press (press-scale), one completion moment (the --done-moment knobs); the charge spring keyframes are gone.",
				ref: "buttonVariants, BUTTON_VARIANT_ALIASES, BUTTON_SIZE_ALIASES",
			},
			{
				date: "2026-10-24",
				ruling:
					"The destructive tint wears the critical text on a mixed tint (bg-destructive-tint text-destructive-text, hover bg-destructive-tint-hover): 5.45:1 in Light and 5.83:1 in Dark at rest, both guarded in the token pair table. The translucent bg-destructive/10 that missed AA is gone.",
				ref: "buttonVariants",
			},
			{
				date: "2026-09-28",
				ruling:
					"cta stands 44 px at every width, beside the fields it submits; head and toolbar primaries keep the 44/40 step as the new size `row`. Every Button emits data-button-size.",
				ref: "buttonVariants",
			},
			{
				date: "2026-09-25",
				ruling:
					"One focus grammar for every variant and every field (the focus-ring outline: 2 px full-alpha --ring with a transparent 2 px gap, no outline at rest), and one CTA fill: the pink duo replaces the second, pink-to-blue `brand` variant.",
				ref: "buttonVariants",
			},
			{
				date: "2026-09-15",
				ruling:
					"danger-outline takes its edge from --sev-critical-text/70 instead of the base tone: the old edge measured 1.63:1 against the card, and WCAG 1.4.11 asks for 3:1.",
				ref: "buttonVariants",
			},
			{
				date: "2026-09-14",
				ruling:
					"brand takes --gradient-brand-strong: white on the soft ramp fell below AA, on the strong one it measures 4.80:1 and up. (The `brand` variant itself was removed.)",
				ref: "aurora.css:1041-1046",
			},
			{
				date: "2026-08-26",
				ruling:
					"The button does not lighten on hover; it shifts a double-width gradient by --c-duo-shift. Lightening would eat the contrast a white label needs on the brand.",
				ref: "buttonVariants",
			},
			{
				date: "2026-08-26",
				ruling:
					"disabled:not-aria-busy:opacity-50 instead of disabled:opacity-50: „running“ and „not possible“ looked the same in every variant.",
				ref: "buttonVariants",
			},
			{
				date: "2026-08-04",
				ruling:
					"The 44/40 geometry needs md:min-h-10 beside md:h-10: a min-height without an md counterpart beat the height and left every CTA 44 px tall on desktop. That geometry is `row` today.",
				ref: "buttonVariants",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Actions/Button",
		component: Button,
		// No "autodocs" tag: the MDX beside this file is the docs page, and both
		// together are an indexing error.
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			// The canonical names only, in the controls and in the API table's
			// type column; the aliases are `kit.aliases`, a table in chapter 10.
			variant: {
				control: "select",
				options: BUTTON_VARIANTS,
				table: { type: { summary: BUTTON_VARIANTS.join(" | ") }, defaultValue: { summary: "primary" } },
			},
			size: {
				control: "select",
				options: BUTTON_SIZES,
				table: { type: { summary: BUTTON_SIZES.join(" | ") }, defaultValue: { summary: "md" } },
			},
			disabled: { control: "boolean" },
			gated: { control: "boolean" },
			pending: { control: "boolean" },
			done: { control: "boolean" },
			doneLabel: { control: "text" },
			href: { control: "text" },
		},
		args: { variant: "primary", size: "md", disabled: false, gated: false },
	});
</script>

<!-- ── Specimens ─────────────────────────────────────────────────────────── -->

<Story name="Playground" exportName="Playground" args={{ children: undefined }}>
	{#snippet template(args)}
		<Button {...args}>Beitrag buchen</Button>
	{/snippet}
</Story>

<!-- `component` is set in defineMeta, so static <Story> children would render
     inside a Button: every composition uses {#snippet template()}. -->
<Story name="All variants" exportName="AllVariants" tags={["visual"]}>
	{#snippet template()}
		<!-- Every valid emphasis × tone pair (a row each), every size. -->
		{@const looks = BUTTON_VARIANTS.flatMap((v) =>
			BUTTON_TONES.filter((t) => resolveButtonLook(v, t).tone === t).map((t) => (t === "neutral" ? v : `${v} ${t}`)),
		)}
		<!-- Every size, the icon sizes included; the halves fit their table
		     instead of spanning an ultrawide canvas. On a phone the table
		     scrolls sideways, and says so. The Light and Dark halves
		     stand side by side wherever both fit instead of leaving a laptop canvas half empty. -->
		<p class="mb-2 text-meta text-ink-500 sm:hidden">Swipe the table sideways for every size.</p>
		<div class="flex max-w-full flex-wrap items-start gap-x-4">
			<VariantMatrix variants={looks} sizes={BUTTON_SIZES}>
				{#snippet cell(look, size)}
					{@const [variant, tone] = look.split(" ")}
					<Button variant={variant as never} tone={tone as never} size={size as never}>Buchen</Button>
				{/snippet}
			</VariantMatrix>
		</div>
	{/snippet}
</Story>

<!-- Every state with words, not colour alone: disabled is the quiet slab
     (a secondary keeps a hairline), gated waits in a hint of its colour and names its reason, busy
     keeps its colour and width and shows the spinner, done says what happened. -->
<Story name="States" exportName="States" tags={["visual"]}>
	{#snippet template()}
		{@const states = [
			["Rest", undefined],
			["Hover", "hover"],
			["Focus", "focus-visible"],
			["Pressed", "active"],
		] as const}
		<!-- One grid, four columns from sm: the interaction states on the first
		     row, the four "cannot act right now" states under them, column for
		     column, so Busy sits under Focus and Done under Pressed. -->
		<!-- Columns of at least 10.25rem up to lg (two on a phone, one at 200 %
		     text, so a button never outgrows its cell), four from lg. -->
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,10.25rem),1fr))] items-start justify-items-start gap-x-6 gap-y-6 lg:grid-cols-[repeat(4,max-content)]">
			{#each states as [label, force] (label)}
				<figure class="m-0 flex flex-col items-start gap-1.5">
					<div data-force-state={force}><Button><Check />Beitrag buchen</Button></div>
					<figcaption class="text-meta text-ink-500">{label}</figcaption>
				</figure>
			{/each}
			<figure class="m-0 flex flex-col items-start gap-1.5">
				<Button disabled><Check />Beitrag buchen</Button>
				<figcaption class="text-meta text-ink-500">Disabled · not possible</figcaption>
			</figure>
			<figure class="m-0 flex max-w-44 flex-col items-start gap-1.5">
				<!-- Stacked in its cell; in a real row the reason sits beside the
				     button from sm (GATED_ACTION_ROW). -->
				<div class="flex flex-col items-start gap-1.5">
					<Button gated aria-describedby="button-states-gate"><Check />Beitrag buchen</Button>
					<GateReason id="button-states-gate">Wähl erst ein Mitglied aus.</GateReason>
				</div>
				<figcaption class="text-meta text-ink-500">Gated · not yet, says why</figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-1.5">
				<!-- The spinner takes the icon's place: the width is the rest width. -->
				<Button loading><Check />Beitrag buchen</Button>
				<figcaption class="text-meta text-ink-500">Busy · spinner for the icon, same width</figcaption>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-1.5">
				<!-- Held (doneMs Infinity), so the frame shows the settled state,
				     never the cross-fade back to the label. -->
				<Button done={true} doneMs={Infinity} doneLabel="Gebucht"><Check />Beitrag buchen</Button>
				<figcaption class="text-meta text-ink-500">Done · confirmed in place</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<!-- Every look in every state, on one sheet: what a look does under a pointer,
     the keyboard and a finger, and while it cannot act. The wrapper forces the
     utilities' states; `data-pressed` forces the press layer. -->
<Story name="States by emphasis" exportName="StatesByEmphasis">
	{#snippet template()}
		{@const looks = BUTTON_VARIANTS.flatMap((v) =>
			BUTTON_TONES.filter((t) => resolveButtonLook(v, t).tone === t).map((t) => (t === "neutral" ? v : `${v} ${t}`)),
		)}
		{@const forced = { Hover: "hover", Focus: "focus-visible", "Pressed (touch)": "active" } as Record<string, string>}
		<VariantMatrix variants={looks} sizes={["Rest", "Hover", "Focus", "Pressed (touch)", "Disabled", "Gated", "Busy"]}>
			{#snippet cell(look, state)}
				{@const [variant, tone] = look.split(" ")}
				<div data-force-state={forced[state]}>
					<Button
						variant={variant as never}
						tone={tone as never}
						disabled={state === "Disabled"}
						gated={state === "Gated"}
						pending={state === "Busy"}
						data-pressed={state === "Pressed (touch)" ? "" : undefined}>Buchen</Button
					>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<!-- A button that waits, in both looks, where it is met: fill the field and it
     wakes up. Three acts and a fill of the caller's wait by one recipe. -->
<Story name="Waiting" exportName="Waiting">
	{#snippet template()}
		<div class="grid max-w-4xl gap-6 md:grid-cols-2">
			{#each ["tint", "outline"] as const as look (look)}
				<WaitingDemo {look} />
			{/each}
		</div>
	{/snippet}
</Story>

<!--
	Owner question: what `size="lg"` means. `lgMeaning`: "step-52" (shipped: lg
	is the 52px step, one height across Input and Button) or "alias-md" (lg
	stays the 44px md for one more minor). Each row stands an Input and a
	Button of one size on a guide line, so the edges must meet.
-->
<Story
	name="Sizes"
	exportName="Sizes"
	argTypes={{ lgMeaning: { control: "inline-radio", options: ["step-52", "alias-md"] } }}
	args={{ lgMeaning: "step-52" } as never}
>
	{#snippet template(args)}
		{@const lgMeaning = (args as unknown as { lgMeaning?: string }).lgMeaning}
		<div class="flex flex-col gap-5" data-lg-meaning={lgMeaning}>
			{#each ROW_SIZES as size (size)}
				{@const drawn = size === "lg" && lgMeaning === "alias-md" ? "md" : size}
				<figure class="relative m-0 flex flex-wrap items-center gap-3" data-size-row={size}>
					<!-- The guide line: the row's top and bottom edges. -->
					<span aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-ink-300"></span>
					<span aria-hidden="true" class="pointer-events-none absolute inset-x-0 bottom-0 border-b border-dashed border-ink-300"></span>
					<div class="w-48 max-w-full"><Input size={drawn} value="Beitrag 2026" aria-label="Verwendungszweck, {size}" /></div>
					<Button size={drawn}>Buchen</Button>
					<IconButton size={drawn} icon={Download} aria-label="Exportieren" />
					<figcaption class="text-meta text-ink-500"><code>{size}</code>{drawn !== size ? ` → ${drawn}` : ""}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<!--
	The neutral button on the three surfaces of a page, a field above it. `ground` puts the older
	value in the token from the story only: "layer" is the shipped one, "card" the card's own colour
	on every surface. In Light both are white.
-->
<Story
	name="Grounds"
	exportName="Grounds"
	argTypes={{
		ground: {
			control: "inline-radio",
			options: ["layer", "card"],
			description: "What --au-button-secondary-ground holds. In Light both are white.",
		},
	} as never}
	args={{ ground: "layer" } as never}
	parameters={{ controls: { include: ["ground"] } }}
>
	{#snippet template(args, ctx)}
		{@const before = (args as unknown as { ground?: string }).ground === "card"}
		<div
			class="grid max-w-5xl items-start gap-5 lg:grid-cols-3"
			data-testid="button-grounds"
			style:--au-button-secondary-ground={before ? CARD_GROUND["--au-button-secondary-ground"] : undefined}
			style:--au-button-secondary-ground-hover={before ? CARD_GROUND["--au-button-secondary-ground-hover"] : undefined}
		>
			{#each SURFACES as surface (surface.name)}
				<section class={["flex flex-col gap-3 rounded-surface p-5", surface.class]} data-surface={surface.name} aria-label={surface.name}>
					<h3 class="text-title-s font-semibold text-ink-900">{surface.name}</h3>
					<Input value="Beitrag 2026" aria-label="Verwendungszweck, {surface.name}" id="{ctx.id}-{surface.name.toLowerCase()}" />
					<Button variant="secondary" class="w-full">Entwurf behalten</Button>
					<div class="flex flex-wrap gap-2">
						<Button variant="secondary" size="sm">Exportieren</Button>
						<IconButton variant="secondary" size="sm" icon={Download} aria-label="Herunterladen" />
						<Button variant="secondary" size="sm" disabled>Drucken</Button>
					</div>
					<Button class="w-full">Beitrag buchen</Button>
				</section>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- The completion moment („Dawn bloom“): press „Buchen“
     and the label steps out, the check draws itself while the button swells
     2 % in its pink glow (420 ms), the label returns after 1.6 s.
     The second one goes through a simulated request: busy first, then done. -->
<Story name="Press and done" exportName="PressAndDone">
	{#snippet template()}
		<div class="flex flex-col gap-4">
			<DoneDemo label="Beitrag buchen" doneLabel="Gebucht" />
			<DoneDemo label="Auslage freigeben" doneLabel="Freigegeben" variant="secondary" async />
			<DoneDemo label="Speichern" doneLabel="Gespeichert" variant="secondary" />
		</div>
	{/snippet}
</Story>

<!-- German labels at their real length, an icon + label at cta width in a
     narrow column: the label wraps between words, and only a compound longer
     than the line hyphenates (10 letters or more, 4 on each side). -->
<Story name="Long labels" exportName="LongLabels">
	{#snippet template()}
		<!-- A phone's column: 22rem, the content width of a 390 screen. The
		     icon stays beside the first line of a wrapped label. -->
		<div class="flex max-w-88 flex-col gap-3">
			<Button size="cta"><FileText />Zuwendungsbestätigung erneut ausstellen</Button>
			<Button variant="secondary" tone="critical"><X />Ablehnen</Button>
			<Button variant="secondary" loading={true}>Wird gespeichert …</Button>
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		// One pass per keymap row: "Proven by" names this story.
		const button = canvas.getByRole("button", { name: "Beitrag buchen" });
		await userEvent.tab();
		if (document.activeElement !== button) throw new Error("Tab did not reach the button");
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard(" ");
		const gated = canvas.getByRole("button", { name: "Als bezahlt markieren" });
		await userEvent.tab();
		if (document.activeElement !== gated) throw new Error("Tab did not reach the gated button");
	}}
>
	{#snippet template()}
		<div class="flex flex-wrap gap-3">
			<Button>Beitrag buchen</Button>
			<Button variant="secondary" gated>Als bezahlt markieren</Button>
		</div>
	{/snippet}
</Story>

<!-- ── Specimen blocks (out of the sidebar, in the index): the data chapters are doc blocks in the MDX ── -->

<!-- The two primary geometries side by side: in the 390 frame both stand 44 px;
     at 768 and in the free frame `row` has stepped to 40 while `cta` stays 44.
     The Stage renders a real viewport, so this is where the difference shows. -->
<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex flex-wrap items-end gap-3">
					<Button size="cta">Beitrag buchen</Button>
					<Button variant="secondary"><Plus />Neue Ausgabe</Button>
					<Button variant="secondary">Exportieren</Button>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<!-- Busy, so the spinner has a box to point at: it stands where the
				     check icon stands at rest. -->
				<Button size="cta" loading><Check />Beitrag buchen</Button>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A screen carries at most one filled red surface: the act that really deletes, last, beside a quiet Abbrechen."
			badWhy="Two reds side by side teach the admin that red means nothing in particular."
		>
			{#snippet good()}
				<div class="flex flex-wrap gap-2">
					<Button variant="ghost">Abbrechen</Button>
					<Button variant="primary" tone="critical">Person pseudonymisieren</Button>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex flex-wrap gap-2">
					<Button variant="primary" tone="critical">Abbrechen</Button>
					<Button variant="primary" tone="critical">Person pseudonymisieren</Button>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
