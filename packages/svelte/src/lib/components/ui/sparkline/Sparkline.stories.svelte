<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect } from "storybook/test";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Delta } from "@aurora/svelte/delta";
	import { de } from "@aurora/svelte/locales/de";
	import { Sparkline } from "@aurora/svelte/sparkline";
	import { StatCard } from "@aurora/svelte/stat-card";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const SIZES = ["sm", "md", "lg"] as const;
	const BASELINES = ["auto", "zero"] as const;

	interface Month {
		name: string;
		total: number | null;
	}
	const NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
	const NAMES_DE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
	const NAMES_HE = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני"];
	const series = (totals: (number | null)[], names = NAMES): Month[] =>
		totals.map((total, i) => ({ name: names[i % names.length] ?? "", total }));

	const BALANCE = [3100, 2980, 3260, 3410, 3290, 3520, 3480, 3720, 3650, 3890, 4010, 4120];
	const MONTHS = series(BALANCE);
	const GAPS = series([3100, 2980, 3260, null, null, 3520, 3480, null, 3650, null, 4010, 4120]);
	const CROSSING = series([420, 180, -160, -310, -90, 240, 380, 210, -40, 160, 350, 520]);
	const LARGE = series(
		BALANCE.map((n) => n * 3217.45),
		NAMES_DE,
	);

	const getLabel = (m: Month) => m.name;
	const getValue = (m: Month) => m.total;
	const money = (locale: string, currency: string, digits = 0) => {
		const print = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: digits });
		return (n: number) => print.format(n).replace("-", "\u2212");
	};
	const euro = money("en", "EUR");
	const euroDe = money("de-DE", "EUR", 2);
	const shekel = money("he", "ILS");

	const kit: KitParameters = {
		importLine: 'import { Sparkline } from "@aurora/svelte/sparkline";',
		status: "unverified",
		purpose: "Show the course of one figure as a small line beside or under it.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/sparkline/Sparkline.svelte",
		anatomy: [
			{ n: 1, label: "Readout: one point in words, the last one at rest", selector: '[data-slot="sparkline-readout"]' },
			{ n: 2, label: "Line", selector: '[data-slot="sparkline-line"]' },
			{ n: 3, label: "Last point", selector: '[data-slot="sparkline-point"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Moves to the line, where it has a readout.", provenBy: "Keyboard" },
			{ keys: "Arrow right / Arrow up", effect: "Walks to the next value.", provenBy: "Keyboard" },
			{ keys: "Arrow left / Arrow down", effect: "Walks to the value before.", provenBy: "Keyboard" },
			{ keys: "Home / End", effect: "Goes to the first or the last value.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "sm", classes: "1.5rem high, no readout", guard: "in the meta slot of a StatCard, in a row" },
			{ size: "md", classes: "2.5rem high, readout above", guard: "the default" },
			{ size: "lg", classes: "4rem high, readout above", guard: "under the one figure of a page" },
		],
		tokens: [
			"--au-sparkline-height",
			"--au-sparkline-max-width",
			"--au-ink-1",
			"--au-ink-3",
			"--au-ink-4",
			"--au-chart-halo",
			"--au-chart-crosshair",
			"--au-radius-inner",
			"--au-hit-min",
		],
		related: ["Components/Status & identity/Delta", "Components/Data display/StatCard"],
		guards: [
			"packages/svelte/src/lib/components/ui/sparkline/spark.test.ts",
			"packages/svelte/src/lib/components/ui/sparkline/Sparkline.test.ts",
			"packages/svelte/src/lib/components/ui/sparkline/Sparkline.client.test.ts",
		],
		knownIssues: [
			{
				date: "2026-12-24",
				what: "Untested with TalkBack: whether its volume-key and swipe gestures move a custom slider. The picture's sentence has the first, last, lowest and highest value either way.",
				where: "packages/svelte/src/lib/components/ui/sparkline/Sparkline.svelte",
				kind: "note",
			},
		],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Charts/Sparkline",
		component: Sparkline,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			size: { control: "inline-radio", options: [...SIZES] },
			baseline: { control: "inline-radio", options: [...BASELINES] },
			area: { control: "boolean" },
			readout: { control: "boolean" },
		},
		args: { size: "md", baseline: "auto", area: false, readout: true },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<Sparkline {...args} label="Balance, last 12 months" items={MONTHS} {getLabel} {getValue} format={euro} />
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full max-w-md">
					<Sparkline label="Balance, last 12 months" items={MONTHS} {getLabel} {getValue} format={euro} />
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-72 max-w-full">
					<Sparkline size="lg" label="Balance, last 12 months" items={MONTHS} {getLabel} {getValue} format={euro} />
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-8">
			{#each SIZES as size (size)}
				<figure class="m-0 flex flex-col gap-2">
					<figcaption class="text-meta text-ink-500"><code>{size}</code></figcaption>
					<Sparkline {size} label="Balance, size {size}" items={MONTHS} {getLabel} {getValue} format={euro} />
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Area and baseline" exportName="AreaAndBaseline" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-8">
			{#each BASELINES as baseline (baseline)}
				<figure class="m-0 flex flex-col gap-2">
					<figcaption class="text-meta text-ink-500"><code>area baseline="{baseline}"</code></figcaption>
					<Sparkline area {baseline} size="lg" label="Balance, baseline {baseline}" items={MONTHS} {getLabel} {getValue} format={euro} />
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-8">
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">below and above zero</figcaption>
				<Sparkline area label="Result per month" items={CROSSING} {getLabel} {getValue} format={euro} />
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">below zero throughout</figcaption>
				<Sparkline area label="Shortfall per month" items={series([-120, -180, -150, -260, -310, -240])} {getLabel} {getValue} format={euro} />
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">values missing</figcaption>
				<Sparkline area label="Balance with gaps" items={GAPS} {getLabel} {getValue} format={euro} />
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">nothing changed</figcaption>
				<Sparkline label="Fee per month" items={series([24, 24, 24, 24, 24, 24])} {getLabel} {getValue} format={euro} />
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">two values</figcaption>
				<Sparkline label="Balance, two months" items={MONTHS.slice(0, 2)} {getLabel} {getValue} format={euro} />
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">one value</figcaption>
				<Sparkline label="Balance, one month" items={MONTHS.slice(0, 1)} {getLabel} {getValue} format={euro} />
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">no value</figcaption>
				<Sparkline label="Balance, not begun" items={[] as Month[]} {getLabel} {getValue} format={euro} />
			</figure>
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent, step }) => {
		const line = canvas.getByRole("slider", { name: "Balance, last 12 months" });
		const says = (text: RegExp) => expect(line).toHaveAttribute("aria-valuetext", expect.stringMatching(text));
		await step("Tab reaches the line, which rests on the last value", async () => {
			await userEvent.tab();
			await expect(line).toHaveFocus();
			await says(/^Dec: .*4,120/);
		});
		await step("The arrows walk along the line, and stop at its end", async () => {
			await userEvent.keyboard("{ArrowLeft}");
			await says(/^Nov/);
			await userEvent.keyboard("{ArrowDown}");
			await says(/^Oct/);
			await userEvent.keyboard("{ArrowRight}{ArrowUp}{ArrowRight}");
			await says(/^Dec/);
		});
		await step("Home and End go to the first and the last value", async () => {
			await userEvent.keyboard("{Home}");
			await says(/^Jan: .*3,100/);
			await userEvent.keyboard("{End}");
			await says(/^Dec/);
		});
	}}
>
	{#snippet template()}
		<div class="max-w-md">
			<Sparkline label="Balance, last 12 months" items={MONTHS} {getLabel} {getValue} format={euro} />
		</div>
	{/snippet}
</Story>

<Story name="Under a figure" exportName="UnderAFigure" tags={["!dev"]}>
	{#snippet template()}
		<div class="w-72 max-w-full">
			<StatCard label="Balance" value="€4,120" format="money" sub="end of December">
				{#snippet meta()}
					<Delta size="sm" value={4120} previous={3100} period="January" />
					<Sparkline size="sm" area label="Balance, last 12 months" items={MONTHS} {getLabel} {getValue} format={euro} />
				{/snippet}
			</StatCard>
		</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div lang="de">
			<AuroraRoot locale="de-DE" messages={de} class="flex flex-col gap-8">
				<div class="w-56 max-w-full">
					<Sparkline
						label="Kontostand der letzten zwölf Monate"
						items={LARGE}
						getLabel={(m) => `Abrechnungszeitraum ${m.name}`}
						{getValue}
						format={euroDe}
					/>
				</div>
				<Sparkline label="Kontostand, ganze Breite" items={LARGE} {getLabel} {getValue} format={euroDe} />
			</AuroraRoot>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="he" class="max-w-md">
			<Sparkline
				area
				label="יתרה, ששת החודשים האחרונים"
				items={series(BALANCE.slice(0, 6), NAMES_HE)}
				{getLabel}
				{getValue}
				format={shekel}
				messages={{
					summary: ({ first, last, lowest, highest }) =>
						`${first.value} (${first.label}) – ${last.value} (${last.label}). ${lowest.value} (${lowest.label}), ${highest.value} (${highest.label}).`,
				}}
			/>
		</div>
	{/snippet}
</Story>

<Story
	name="Widths"
	exportName="Widths"
	tags={["!dev"]}
	play={async ({ canvasElement, step }) => {
		await step("The last point ends inside the box, flush with its edge", async () => {
			for (const line of canvasElement.querySelectorAll('[data-slot="sparkline"]')) {
				const point = line.querySelector('[data-kind="last"]');
				const over = (point?.getBoundingClientRect().right ?? Number.NaN) - line.getBoundingClientRect().right;
				await expect(Math.abs(over)).toBeLessThan(1);
			}
		});
		await step("No line is wider than 26rem", async () => {
			const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
			for (const line of canvasElement.querySelectorAll('[data-slot="sparkline"]'))
				await expect(line.getBoundingClientRect().width).toBeLessThanOrEqual(26 * rem + 0.5);
		});
	}}
>
	{#snippet template()}
		<div class="flex flex-col gap-8">
			{#each [160, 320, 960] as width (width)}
				<div class="max-w-full" style:inline-size="{width}px">
					<Sparkline area label="Balance at {width}" items={MONTHS} {getLabel} {getValue} format={euro} />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers">
	{#snippet template()}
		<div class="flex flex-col gap-8">
			<Sparkline label="Balance, last 12 months" items={MONTHS} {getLabel} {getValue} format={euro} />
			<Sparkline size="sm" label="Balance, small" items={MONTHS} {getLabel} {getValue} format={euro} />
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The months nobody recorded stay empty: a gap says that nothing is known."
			badWhy="The same months as zero. The line falls to the ground and claims that the money was gone."
		>
			{#snippet good()}
				<div class="w-72 max-w-full">
					<Sparkline label="Balance with gaps" items={GAPS} {getLabel} {getValue} format={euro} />
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-72 max-w-full">
					<Sparkline label="Balance with zeros" items={GAPS} {getLabel} getValue={(m) => m.total ?? 0} format={euro} />
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
