<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Button } from "@aurora/svelte/button";
	import { PeriodPicker, type PeriodUnit } from "@aurora/svelte/period-picker";
	import type { PeriodPickerLook } from "@aurora/svelte/studio-looks";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import PeriodLinks from "./PeriodLinks.demo.svelte";
	import PeriodPage from "./PeriodPage.demo.svelte";
	import PeriodScope from "./PeriodScope.demo.svelte";
	import { closedBefore } from "./demo-status.js";

	const UNITS: { unit: PeriodUnit; value: string; name: string }[] = [
		{ unit: "month", value: "2026-03", name: "Month" },
		{ unit: "quarter", value: "2026-Q1", name: "Quarter" },
		{ unit: "year", value: "2026", name: "Year" },
	];
	const LAYOUTS = ["fit", "fill"] as const;
	const LOOKS: PeriodPickerLook[] = ["joined", "split"];
	/** A still of an open list: it stays where it is put. */
	const STILL = { presentation: "anchored", avoidCollisions: false, hideWhenDetached: false } as const;

	const kit: KitParameters = {
		importLine: 'import { PeriodPicker } from "@aurora/svelte/period-picker";',
		status: "unverified",
		purpose: "Choose the month, quarter or year a whole screen looks at: one step on or back, or a jump.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/period-picker/PeriodPicker.svelte",
		anatomy: [
			{ n: 1, label: "Frame: the edge and ground of a neutral button", selector: '[data-slot="period-picker"]' },
			{ n: 2, label: "Label: opens the list", selector: '[data-slot="period-picker-label"]' },
			{ n: 3, label: "Status: the period's glyph", selector: '[data-slot="period-picker-status"]' },
		],
		keymap: [
			{ keys: "Enter / Space / ↓", effect: "On the label: opens the list, on the chosen period.", provenBy: "Keyboard" },
			{ keys: "↑ ↓ ← →", effect: "Move one period or one row; past the end of a year they go on into the next.", provenBy: "Keyboard" },
			{ keys: "Home / End", effect: "Go to the first and the last period of the row; in the list of years, of the list.", provenBy: "Keyboard" },
			{ keys: "PageUp / PageDown", effect: "Go one year back or on; in the list of years, one view.", provenBy: "Keyboard" },
			{ keys: "Enter", effect: "In the list: chooses the period and closes; focus is back on the label.", provenBy: "Keyboard" },
			{ keys: "Space", effect: "In the list, where the choices are buttons and not links: the same as Enter.", provenBy: "Keyboard" },
			{ keys: "Enter / Space", effect: "On a step that is off: shows why; Esc closes the reason.", provenBy: "Keyboard" },
			{ keys: "Esc", effect: "Closes the list without a choice; focus is back on the label.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "row", classes: "--au-control-h-row: 40px, 44px under a finger, 32px in a compact scope", guard: "as tall as every control beside it" },
			{ size: "choice", classes: "min 2.5rem, 44px under a finger", guard: "a full target in the sheet" },
		],
		tokens: [
			"--au-control-h-row",
			"--au-button-edge",
			"--au-surface-raised",
			"--au-radius-control",
			"--au-radius-inner",
			"--au-selected-tint",
			"--au-selected-text",
			"--au-option-h",
			"--au-focus-ring",
		],
		related: [
			"Components/Fields/DateField",
			"Components/Choice/SegmentedControl",
			"Components/Overlays/Popover",
		],
		guards: [
			"packages/svelte/src/lib/engines/date/period.test.ts",
			"packages/svelte/src/lib/components/ui/period-picker/PeriodPicker.test.ts",
			"packages/svelte/src/lib/components/ui/period-picker/PeriodPicker.ssr.test.ts",
		],
		knownIssues: [],
		history: [],
	};

	const surface = () => document.querySelector<HTMLElement>("[data-popover-content]");
	const focused = () => document.activeElement?.getAttribute("data-period") ?? null;
	const gone = () => waitFor(() => expect(surface()).toBeNull());

	const { Story } = defineMeta({
		title: "Components/Choice/PeriodPicker",
		component: PeriodPicker,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			unit: { control: "inline-radio", options: UNITS.map((u) => u.unit) },
			layout: { control: "inline-radio", options: [...LAYOUTS] },
			value: { control: "text" },
			min: { control: "text" },
			max: { control: "text" },
			allLabel: { control: "text" },
			disabled: { control: "boolean" },
			pending: { control: "boolean" },
			loading: { control: "boolean" },
		},
		args: { "aria-label": "Period", unit: "month", layout: "fit", value: "2026-03" },
	});
</script>

{#snippet caption(text: string)}
	<figcaption class="text-meta text-ink-500">{text}</figcaption>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<PeriodScope><PeriodPicker {...args} aria-label="Period" /></PeriodScope>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<PeriodScope><PeriodPage /></PeriodScope>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<PeriodScope><PeriodPicker aria-label="Period" value="2026-02" getStatus={closedBefore("2026-03")} /></PeriodScope>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Units" exportName="Units">
	{#snippet template()}
		<PeriodScope>
			<div class="flex flex-wrap gap-6">
				{#each UNITS as u (u.unit)}
					<figure class="m-0 flex flex-col items-start gap-2">
						<PeriodPicker aria-label={u.name} unit={u.unit} value={u.value} />
						{@render caption(`unit="${u.unit}"`)}
					</figure>
				{/each}
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<!-- The open list of each unit, as a still beside its trigger. -->
<Story name="The list" exportName="List">
	{#snippet template()}
		<PeriodScope>
			<div class="grid max-w-5xl gap-6 md:grid-cols-3">
				{#each UNITS as u (u.unit)}
					<OverlayFrame height="27rem" label={u.name} page={false}>
						<div class="flex justify-center p-4">
							<PeriodPicker
								aria-label={u.name}
								unit={u.unit}
								value={u.unit === "month" ? "2026-05" : u.unit === "quarter" ? "2026-Q2" : "2024"}
								getStatus={closedBefore(u.value)}
								open
								contentProps={STILL}
							/>
						</div>
					</OverlayFrame>
				{/each}
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<!-- The glyph keeps its place in a month without one, so the control never changes its width. -->
<Story name="Status per period" exportName="Status">
	{#snippet template()}
		<PeriodScope>
			<div class="flex flex-col gap-4">
				{#each ["2026-02", "2026-03"] as value (value)}
					<PeriodPicker aria-label="Period {value}" {value} getStatus={closedBefore("2026-03")} />
				{/each}
				<div class="w-[28rem] max-w-full">
					<PeriodPicker aria-label="Period, wide" value="2026-02" layout="fill" getStatus={closedBefore("2026-03")} />
				</div>
				<!-- A width from outside: the label takes the rest, the steps stay at the ends. -->
				<PeriodPicker aria-label="Period, stretched" value="2026-02" class="w-80" getStatus={closedBefore("2026-03")} />
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="Bounds and reasons" exportName="Bounds">
	{#snippet template()}
		<PeriodScope>
			<div class="flex flex-wrap items-start gap-6">
				<figure class="m-0 flex flex-col items-start gap-2">
					<PeriodPicker aria-label="Period with an end" value="2026-03" min="2024-07" max="2026-03" />
					{@render caption("the last month on offer: press the step on and it says why it is off")}
				</figure>
				<figure class="m-0 flex flex-col items-start gap-2">
					<PeriodPicker
						aria-label="Period with a reason"
						value="2026-03"
						getDisabled={(p) => (p < "2026-02" ? "Nothing was recorded before February 2026." : false)}
					/>
					{@render caption("open the list and press January: the reason stands under the months")}
				</figure>
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="All" exportName="All">
	{#snippet template()}
		<PeriodScope>
			<div class="flex flex-wrap items-start gap-6">
				<PeriodPicker aria-label="Year" unit="year" min="2019" max="2026" allLabel="All years" value={null} />
				<PeriodPicker aria-label="Year, one chosen" unit="year" min="2019" max="2026" allLabel="All years" value="2025" />
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="Fill the row" exportName="Fill">
	{#snippet template()}
		<PeriodScope>
			<div class="flex flex-wrap items-start gap-6">
				<div class="w-[358px] max-w-full">
					<PeriodPicker aria-label="Period" layout="fill" value="2026-02" getStatus={closedBefore("2026-03")} />
				</div>
				<div class="w-[390px] max-w-full">
					<OverlayFrame height="34rem" label="the list as a sheet">
						<div class="p-4">
							<PeriodPicker
								aria-label="Period, open"
								layout="fill"
								value="2026-02"
								getStatus={closedBefore("2026-03")}
								open
								contentProps={{ presentation: "sheet" }}
							/>
						</div>
					</OverlayFrame>
				</div>
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="Links" exportName="Links">
	{#snippet template()}<PeriodScope><PeriodLinks /></PeriodScope>{/snippet}
</Story>

<Story name="In a toolbar" exportName="Toolbar">
	{#snippet template()}
		<PeriodScope>
			<div class="flex flex-wrap items-center gap-2">
				<PeriodPicker aria-label="Period" value="2026-03" />
				<Button variant="secondary" size="row">Export</Button>
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}
		<PeriodScope>
			<div class="flex flex-wrap items-start gap-6">
				<figure class="m-0 flex flex-col items-start gap-2">
					<PeriodPicker aria-label="Period, waiting" value="2026-03" pending />
					{@render caption("pending: the label stays, the steps still work")}
				</figure>
				<figure class="m-0 flex flex-col items-start gap-2">
					<PeriodPicker aria-label="Period, not known yet" loading />
					{@render caption("loading: at its final size")}
				</figure>
				<figure class="m-0 flex flex-col items-start gap-2">
					<PeriodPicker aria-label="Period, off" value="2026-03" disabled />
					{@render caption("disabled")}
				</figure>
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<!-- The status comes and goes on the way, and the words are German: the widths must hold all the same. -->
<Story name="Steady width" exportName="SteadyWidth" tags={["!dev"]}>
	{#snippet template()}
		<PeriodScope lang="de">
			<div class="flex max-w-full flex-col items-start gap-4">
				<div data-case="fit" class="max-w-full">
					<PeriodPicker aria-label="Zeitraum" value="2026-05" getStatus={closedBefore("2026-07", "abgeschlossen")} />
				</div>
				<div data-case="fill" class="w-full max-w-xl">
					<PeriodPicker aria-label="Zeitraum, breit" layout="fill" value="2026-05" getStatus={closedBefore("2026-07", "abgeschlossen")} />
				</div>
				<div data-case="container" class="w-[320px] max-w-full">
					<PeriodPicker aria-label="Zeitraum, schmal" layout="fill" value="2026-05" getStatus={closedBefore("2026-07", "abgeschlossen")} />
				</div>
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent, step }) => {
		const label = (name: string) => canvas.getByRole("button", { name });
		const on = (period: string) => waitFor(() => expect(focused()).toBe(period));
		// The key that closed the list opens it again after half a second, not at once.
		const pause = () => new Promise((go) => setTimeout(go, 600));
		await step("Arrow down opens the list on the chosen month", async () => {
			label("March 2026").focus();
			await userEvent.keyboard("{ArrowDown}");
			await on("2026-03");
		});
		await step("Arrows move by one month and by one row", async () => {
			await userEvent.keyboard("{ArrowRight}");
			await on("2026-04");
			await userEvent.keyboard("{ArrowDown}");
			await on("2026-07");
			await userEvent.keyboard("{ArrowLeft}");
			await on("2026-06");
			await userEvent.keyboard("{ArrowRight}");
			await on("2026-07");
		});
		await step("End and Home go to the ends of the row", async () => {
			await userEvent.keyboard("{End}");
			await on("2026-09");
			await userEvent.keyboard("{Home}");
			await on("2026-07");
		});
		await step("Page down and Page up turn the year", async () => {
			await userEvent.keyboard("{PageDown}");
			await on("2027-07");
			await userEvent.keyboard("{PageUp}");
			await on("2026-07");
		});
		await step("Enter chooses, closes and is back on the label", async () => {
			await userEvent.keyboard("{Enter}");
			await gone();
			await waitFor(() => expect(label("July 2026")).toHaveFocus());
		});
		await step("Space chooses too", async () => {
			await pause();
			await userEvent.keyboard("{Enter}");
			await on("2026-07");
			await userEvent.keyboard("{ArrowRight}");
			await on("2026-08");
			await userEvent.keyboard(" ");
			await gone();
			await waitFor(() => expect(label("August 2026")).toHaveFocus());
			await userEvent.keyboard("{ArrowDown}");
			await on("2026-08");
			await userEvent.keyboard("{ArrowLeft}");
			await on("2026-07");
			await userEvent.keyboard("{Enter}");
			await gone();
			await waitFor(() => expect(label("July 2026")).toHaveFocus());
		});
		await step("Enter and Space open it, Esc closes it without a choice", async () => {
			await pause();
			for (const key of ["{Enter}", " "]) {
				await userEvent.keyboard(key);
				await on("2026-07");
				await userEvent.keyboard("{ArrowRight}");
				await on("2026-08");
				await userEvent.keyboard("{Escape}");
				await gone();
				await waitFor(() => expect(label("July 2026")).toHaveFocus());
			}
		});
		await step("At the end the step on shows why it is off", async () => {
			const reason = () => document.querySelector('[data-slot="toggletip-content"]');
			await userEvent.click(label("July 2026"));
			await on("2026-07");
			await userEvent.keyboard("{PageDown}");
			await on("2027-07");
			await userEvent.keyboard("{ArrowDown}{End}");
			await on("2027-12");
			await userEvent.keyboard("{Enter}");
			await gone();
			label("Next month").focus();
			await userEvent.keyboard("{Enter}");
			await waitFor(() => expect(reason()).toHaveTextContent("No later period"));
			await expect(label("Next month")).toHaveFocus();
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(reason()).toBeNull());
		});
	}}
>
	{#snippet template()}
		<PeriodScope>
			<div class="min-h-96"><PeriodPicker aria-label="Period" value="2026-03" max="2027-12" contentProps={{ presentation: "anchored" }} /></div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="German" exportName="German">
	{#snippet template()}
		<PeriodScope lang="de">
			<div class="flex flex-wrap items-start gap-6">
				<PeriodPicker aria-label="Zeitraum" value="2026-03" getStatus={closedBefore("2026-03", "abgeschlossen")} />
				<PeriodPicker
					aria-label="Quartal"
					unit="quarter"
					value="2026-Q1"
					messages={{
						quarter: ({ quarter, year }) => `${quarter}. Quartal ${year}`,
						quarterShort: ({ quarter }) => `${quarter}. Quartal`,
					}}
				/>
				<PeriodPicker aria-label="Jahr" unit="year" value={null} allLabel="Alle Jahre" />
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<!-- The step back is on the right, and its arrow points there. -->
		<PeriodScope>
			<div dir="rtl" class="flex flex-col items-start gap-4">
				<PeriodPicker aria-label="Period" value="2026-02" getStatus={closedBefore("2026-03")} />
				<div class="w-[358px] max-w-full"><PeriodPicker aria-label="Period, wide" layout="fill" value="2026-03" /></div>
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths">
	{#snippet template()}
		<PeriodScope>
			<div class="flex max-w-full flex-col gap-6">
				{#each [280, 360, 600, 960] as w (w)}
					<figure class="m-0 flex max-w-full flex-col items-start gap-2" style="width: {w}px">
						{@render caption(`${w}px`)}
						<div data-fit-part="fit" class="max-w-full">
							<PeriodPicker aria-label="Period, fit, {w}" value="2026-09" getStatus={closedBefore("2026-10")} />
						</div>
						<div data-fit-part="fill" class="w-full">
							<PeriodPicker aria-label="Period, fill, {w}" layout="fill" value="2026-09" getStatus={closedBefore("2026-10")} />
						</div>
					</figure>
				{/each}
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers">
	{#snippet template()}
		<PeriodScope>
			<div class="grid max-w-full gap-4 sm:grid-cols-[1fr_2fr]">
				{#each ["narrow", "wide"] as box (box)}
					<div class="min-w-0 rounded-surface bg-card p-4 shadow-elev-1">
						<PeriodPicker aria-label="Period, {box}" layout="fill" value="2026-02" getStatus={closedBefore("2026-03")} />
					</div>
				{/each}
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="Looks" exportName="Looks" tags={["!dev"]}>
	{#snippet template()}
		<PeriodScope>
			<div class="flex flex-wrap items-start gap-8">
				{#each LOOKS as look (look)}
					<figure class="m-0 flex flex-col items-start gap-2">
						<PeriodPicker aria-label="Period, {look}" {look} value="2026-02" getStatus={closedBefore("2026-03")} />
						{@render caption(look)}
					</figure>
				{/each}
			</div>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<PeriodScope>
			<DoDont
				goodWhy="One period for the page: the control stands in the head, and everything below follows it."
				badWhy="A month a form sends is a value of that form, with a label and an error of its own: that is a field."
			>
				{#snippet good()}
					<span class="flex flex-wrap items-center gap-3 text-title-s font-semibold text-ink-900">
						Workshop <PeriodPicker aria-label="Period" value="2026-03" />
					</span>
				{/snippet}
				{#snippet bad()}
					<span class="flex flex-col items-start gap-1.5 text-body font-medium text-ink-700">
						Start of the contract <PeriodPicker aria-label="Start of the contract" value="2026-03" />
					</span>
				{/snippet}
			</DoDont>
		</PeriodScope>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template()}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="flex flex-wrap gap-4 rounded-xl bg-(--au-surface-raised) p-4">
			<PeriodPicker aria-label="Period" value="2026-02" getStatus={closedBefore("2026-03")} />
			<PeriodPicker aria-label="Year" unit="year" value={null} allLabel="All years" />
			<PeriodPicker aria-label="Period, off" value="2026-03" disabled />
		</AuroraRoot>
	{/snippet}
</Story>
