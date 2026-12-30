<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect } from "storybook/test";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Button } from "@aurora/svelte/button";
	import { de } from "@aurora/svelte/locales/de";
	import { Stepper, type StepState } from "@aurora/svelte/stepper";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { STEPPER_CURRENT_MARK, type StepperCurrentMark } from "./current-mark.js";

	const LAYOUTS = ["rail", "bar"] as const;
	const ORIENTATIONS = ["auto", "horizontal", "vertical"] as const;
	const MARKS = ["number", "dot"] as const;
	const SIZES = ["sm", "md", "lg"] as const;
	const CURRENT_MARKS: StepperCurrentMark[] = ["ring", "solid", "halo"];

	const CLOSE = [
		{ value: "check", label: "Check receipts" },
		{ value: "confirm", label: "Confirm balances" },
		{ value: "close", label: "Close the month" },
		{ value: "report", label: "Send the report" },
	];
	const PARTS = [
		{ value: "basics", label: "Basics" },
		{ value: "people", label: "People" },
		{ value: "budget", label: "Budget" },
		{ value: "review", label: "Review" },
	];
	/** Every state in one course; the current step is one of them. */
	const STATES: { value: string; label: string; state?: StepState }[] = [
		{ value: "done", label: "Sent" },
		{ value: "skipped", label: "Second reader", state: "skipped" },
		{ value: "blocked", label: "Receipts", state: "blocked" },
		{ value: "failed", label: "Transfer", state: "failed" },
		{ value: "stopped", label: "Reminder", state: "stopped" },
		{ value: "current", label: "Review" },
		{ value: "upcoming", label: "Paid out" },
	];
	const GERMAN = [
		{ value: "a", label: "Belege vollständig erfassen" },
		{ value: "b", label: "Kontostände bestätigen" },
		{ value: "c", label: "Zuwendungsbestätigungen prüfen" },
		{ value: "d", label: "Umsatzsteuervoranmeldung übermitteln", description: "Bis zum zehnten Tag des Folgemonats" },
		{ value: "e", label: "Rückstellungen buchen" },
		{ value: "f", label: "Jahresabschluss unterschreiben" },
		{ value: "g", label: "Aufbewahrungsfristen eintragen" },
	];
	const HEBREW = [
		{ value: "a", label: "בדיקת קבלות" },
		{ value: "b", label: "אישור יתרות" },
		{ value: "c", label: "סגירת החודש" },
	];

	const kit: KitParameters = {
		importLine: 'import { Stepper } from "@aurora/svelte/stepper";',
		status: "unverified",
		purpose: "Show where a thing stands in a course whose steps are known from the start, and whether it needs someone now.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/stepper/Stepper.svelte",
		anatomy: [
			{ n: 1, label: "Mark: the step's number or its state", selector: '[data-slot="stepper-mark"]' },
			{ n: 2, label: "Line: firmer after a done step", selector: '[data-slot="stepper-line"]' },
			{ n: 3, label: "Label", selector: '[data-slot="stepper-label"]' },
			{ n: 4, label: "Status: the word of a state that asks for something", selector: '[data-slot="stepper-status"]' },
			{ n: 5, label: "Description", selector: '[data-slot="stepper-description"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Moves through the steps that can be opened, in their order.", provenBy: "Keyboard" },
			{ keys: "Enter / Space", effect: "Opens the focused step. A step that is a link takes Enter.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "sm", classes: "1.25rem mark, 13 px label", guard: "for a dense card" },
			{ size: "md", classes: "1.5rem mark, 15 px label", guard: "the default" },
			{ size: "lg", classes: "2rem mark, 15 px label", guard: "for the one course of a page" },
		],
		tokens: [
			"--au-stepper-max",
			"--au-current-indicator",
			"--au-current-fill",
			"--au-current-ink",
			"--au-primary-text",
			"--au-success-tint",
			"--au-success-text",
			"--au-warn-mark",
			"--au-warn-tint",
			"--au-warn-text",
			"--au-critical-fill",
			"--au-critical-on-fill",
			"--au-critical-text",
			"--au-control-edge",
			"--au-edge-rule",
			"--au-neutral-tint",
			"--au-chart-track",
			"--au-ink-1",
			"--au-ink-2",
			"--au-ink-3",
			"--au-ink-4",
			"--au-skeleton",
		],
		related: ["Components/Data display/Timeline", "Components/Feedback/Checklist", "Components/Choice/Tabs", "Components/Status & identity/StatusPill"],
		guards: [
			"packages/svelte/src/lib/components/ui/stepper/steps.test.ts",
			"packages/svelte/src/lib/components/ui/stepper/Stepper.test.ts",
			"packages/svelte/src/lib/components/ui/stepper/Stepper.client.test.ts",
			"packages/svelte/src/lib/components/ui/stepper/Stepper.hydrate.test.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Status & identity/Stepper",
		component: Stepper,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			layout: { control: "inline-radio", options: [...LAYOUTS] },
			orientation: { control: "inline-radio", options: [...ORIENTATIONS] },
			marks: { control: "inline-radio", options: [...MARKS] },
			size: { control: "inline-radio", options: [...SIZES] },
			reach: { control: "inline-radio", options: ["done", "all"] },
			currentMark: { control: "inline-radio", options: CURRENT_MARKS },
		},
		args: {
			layout: "rail",
			orientation: "auto",
			marks: "number",
			size: "md",
			interactive: false,
			reach: "done",
			complete: false,
			loading: false,
			currentMark: STEPPER_CURRENT_MARK,
		},
	});

	let playground = $state<string | null>("confirm");
	let opened = $state<string | null>("budget");
	let part = $state<string | null>("people");
	let moving = $state<string | null>("confirm");
	const step = (by: number) => {
		const at = CLOSE.findIndex((s) => s.value === moving) + by;
		moving = CLOSE[Math.max(0, Math.min(CLOSE.length - 1, at))]?.value ?? null;
	};
</script>

{#snippet closing(value: string | null = "confirm", name = "Closing March")}
	<Stepper
		aria-label={name}
		items={CLOSE}
		{value}
		getState={(s) => (s.value === "confirm" && value === "confirm" ? "blocked" : undefined)}
		getStateLabel={(s) => (s.value === "confirm" && value === "confirm" ? "2 receipts missing" : undefined)}
	>
		{#snippet item(s, { selected })}
			{#if s.value === "confirm" && selected}
				<Button size="sm" variant="secondary">Add them</Button>
			{/if}
		{/snippet}
	</Stepper>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<Stepper {...args} aria-label="Closing March" items={CLOSE} bind:value={playground} />
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full max-w-4xl">{@render closing()}</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-80 max-w-full">
					<Stepper
						aria-label="Closing March"
						orientation="vertical"
						items={[
							{ value: "check", label: "Check receipts", description: "Until the fifth" },
							{ value: "confirm", label: "Confirm balances" },
							{ value: "close", label: "Close the month" },
						]}
						value="confirm"
						getState={(s) => (s.value === "confirm" ? "blocked" : undefined)}
					/>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Layouts" exportName="Layouts" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-10">
			<figure class="m-0 flex flex-col gap-3">
				<figcaption class="text-meta text-ink-500"><code>rail</code>, side by side where there is room</figcaption>
				<Stepper aria-label="Closing March, rail" items={CLOSE} value="close" />
			</figure>
			<figure class="m-0 flex flex-col gap-3">
				<figcaption class="text-meta text-ink-500"><code>rail</code>, <code>orientation="vertical"</code></figcaption>
				<Stepper aria-label="Closing March, upright" orientation="vertical" items={CLOSE} value="close" />
			</figure>
			<figure class="m-0 flex flex-col gap-3">
				<figcaption class="text-meta text-ink-500"><code>bar</code></figcaption>
				<Stepper aria-label="New project, bar" layout="bar" items={PARTS} value="people" />
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-md">
			<Stepper aria-label="A claim, every state" items={STATES} value="current" getState={(s) => s.state} />
		</div>
	{/snippet}
</Story>

<Story name="Interactive" exportName="Interactive" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="flex flex-col gap-10">
			<figure class="m-0 flex flex-col gap-3">
				<figcaption class="text-meta text-ink-500"><code>reach="done"</code>: back, not ahead</figcaption>
				<Stepper aria-label="New project" interactive items={PARTS} bind:value={opened} />
			</figure>
			<figure class="m-0 flex flex-col gap-3">
				<figcaption class="text-meta text-ink-500"><code>reach="all"</code>, one step locked with its reason</figcaption>
				<Stepper
					aria-label="New project, every step"
					interactive
					reach="all"
					items={PARTS}
					value="people"
					getDisabled={(p) => (p.value === "review" ? "Opens when the budget is complete" : false)}
				/>
			</figure>
			<figure class="m-0 flex flex-col gap-3">
				<figcaption class="text-meta text-ink-500">links with <code>getHref</code></figcaption>
				<Stepper aria-label="New project, links" interactive items={PARTS} value="budget" getHref={(p) => `#${ctx.id}-${p.value}`} />
			</figure>
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent, step: act }) => {
		const button = (name: RegExp) => canvas.getByRole("button", { name });
		await act("Tab moves through the steps that can be opened", async () => {
			await userEvent.tab();
			await expect(button(/Basics/)).toHaveFocus();
			await userEvent.tab();
			await expect(button(/People/)).toHaveFocus();
			// What is still to come is text, so it is no stop.
			await expect(canvas.queryByRole("button", { name: /Review/ })).toBeNull();
		});
		await act("Enter opens the focused step", async () => {
			await userEvent.keyboard("{Enter}");
			await expect(button(/People/)).toHaveAttribute("aria-current", "step");
			await expect(canvas.queryByRole("button", { name: /Budget/ })).toBeNull();
		});
		await act("Space opens the focused step", async () => {
			await userEvent.tab({ shift: true });
			await userEvent.keyboard(" ");
			await expect(button(/Basics/)).toHaveAttribute("aria-current", "step");
			await expect(button(/Basics/)).toHaveFocus();
		});
	}}
>
	{#snippet template()}
		<Stepper aria-label="New project" interactive items={PARTS} value="budget" />
	{/snippet}
</Story>

<Story name="Marks and sizes" exportName="MarksAndSizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-10">
			{#each MARKS as marks (marks)}
				{#each SIZES as size (size)}
					<figure class="m-0 flex flex-col gap-3">
						<figcaption class="text-meta text-ink-500"><code>marks="{marks}" size="{size}"</code></figcaption>
						<Stepper aria-label="Closing March, {marks}, {size}" {marks} {size} items={CLOSE} value="close" />
					</figure>
				{/each}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Bar" exportName="Bar" tags={["!dev"]}>
	{#snippet template()}
		<!-- The form names its part; the bar says how far it is and leads back. -->
		<div class="flex max-w-xl flex-col gap-6">
			<Stepper aria-label="New project" layout="bar" interactive items={PARTS} bind:value={part} />
			<p class="m-0 text-lead text-ink-700">
				{PARTS.find((p) => p.value === part)?.label}: the fields of this part.
			</p>
			<div class="flex justify-end">
				<Button
					onclick={() => {
						const at = PARTS.findIndex((p) => p.value === part);
						part = PARTS[(at + 1) % PARTS.length]?.value ?? null;
					}}>Continue</Button
				>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Moving on" exportName="MovingOn" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			<Stepper aria-label="Closing March" items={CLOSE} value={moving} />
			<div class="flex gap-3">
				<Button variant="secondary" onclick={() => step(-1)}>Back</Button>
				<Button variant="secondary" onclick={() => step(1)}>Next step</Button>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Long labels" exportName="LongLabels" tags={["!dev"]}>
	{#snippet template()}
		<div lang="de">
			<AuroraRoot locale="de-DE" messages={de} class="flex flex-col gap-10">
				<Stepper aria-label="Jahresabschluss" items={GERMAN} value="c" />
				<Stepper aria-label="Jahresabschluss, drei Schritte" items={GERMAN.slice(0, 3)} value="b" getState={(s) => (s.value === "b" ? "blocked" : undefined)} />
				<Stepper aria-label="Jahresabschluss, immer nebeneinander" orientation="horizontal" items={GERMAN.slice(0, 4)} value="b" />
				<Stepper aria-label="Jahresabschluss, Balken" layout="bar" items={GERMAN.slice(0, 4)} value="d" />
			</AuroraRoot>
		</div>
	{/snippet}
</Story>

<Story name="Complete" exportName="Complete" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-10">
			<Stepper aria-label="Closing March" items={CLOSE} complete />
			<div class="w-80 max-w-full"><Stepper aria-label="New project" layout="bar" items={PARTS} complete /></div>
			<Stepper aria-label="Closing April, not begun" items={CLOSE} />
		</div>
	{/snippet}
</Story>

<Story name="Loading" exportName="Loading" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-10">
			<Stepper aria-label="Closing March" items={CLOSE} loading />
			<Stepper aria-label="Closing April" orientation="vertical" items={[] as typeof CLOSE} loading />
			<div class="w-80 max-w-full"><Stepper aria-label="New project" layout="bar" items={PARTS} loading /></div>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="he" class="flex flex-col gap-10">
			<Stepper aria-label="סגירת חודש" items={HEBREW} value="b" />
			<Stepper aria-label="סגירת חודש, אנכי" orientation="vertical" items={HEBREW} value="b" />
			<Stepper aria-label="סגירת חודש, פס" layout="bar" items={HEBREW} value="b" />
		</div>
	{/snippet}
</Story>

<Story name="In a card" exportName="InACard" tags={["!dev"]}>
	{#snippet template()}
		<div class="@container max-w-3xl">
			<section class="rounded-surface bg-card p-4 shadow-elev-1 @[40rem]:p-6" aria-label="Period March">
				<h3 class="m-0 mb-6 text-title-s font-semibold text-ink-900">March</h3>
				{@render closing()}
			</section>
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-10">
			{#each [320, 640, 960] as width (width)}
				<div class="max-w-full" style:inline-size="{width}px">{@render closing("confirm", `Closing March at ${width}`)}</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers">
	{#snippet template()}
		<div class="flex flex-col gap-10">
			<Stepper aria-label="New project, rail" interactive items={PARTS} value="budget" />
			<Stepper aria-label="New project, bar" layout="bar" interactive items={PARTS} value="budget" />
			<!-- From five steps on a bar keeps its one line in any width. -->
			<Stepper
				aria-label="A claim in trouble, bar"
				layout="bar"
				interactive
				reach="all"
				items={STATES.slice(1, 6)}
				value="current"
				getState={(s) => s.state}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The steps are known before the first one begins, each is named by what is done in it, and the blocked one says what is missing."
			badWhy="Things that happened, with their times. A Stepper promises what comes next; a history belongs in a Timeline."
		>
			{#snippet good()}
				<div class="w-72 max-w-full">
					<Stepper
						aria-label="A claim"
						orientation="vertical"
						items={[
							{ value: "send", label: "Send" },
							{ value: "review", label: "Review" },
							{ value: "pay", label: "Pay out" },
						]}
						value="review"
						getState={(s) => (s.value === "review" ? "blocked" : undefined)}
						getStateLabel={(s) => (s.value === "review" ? "1 receipt missing" : undefined)}
					/>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-72 max-w-full">
					<Stepper
						aria-label="A log"
						orientation="vertical"
						complete
						items={[
							{ value: "a", label: "Opened by Noor", description: "09:12" },
							{ value: "b", label: "Comment added", description: "11:40" },
							{ value: "c", label: "Opened again", description: "14:05" },
						]}
					/>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<!-- The shipped mark beside the two it was compared with. -->
<Story name="Current mark" exportName="CurrentMark" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-10">
			{#each CURRENT_MARKS as currentMark (currentMark)}
				<figure class="m-0 flex flex-col gap-3">
					<figcaption class="text-meta text-ink-500"><code>{currentMark}</code></figcaption>
					<Stepper aria-label="Closing March, {currentMark}" {currentMark} items={CLOSE} value="close" />
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>
