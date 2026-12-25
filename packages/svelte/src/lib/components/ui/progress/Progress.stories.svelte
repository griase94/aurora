<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { CARD_PAD, CARD_SURFACE } from "@aurora/svelte/classes";
	import { Progress } from "@aurora/svelte/progress";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import Live from "./Progress.demo.svelte";

	type Lang = "en" | "de";
	const SIZES = ["sm", "md", "lg"] as const;
	/** Longer than anybody looks: the story of a job that has not shown yet. */
	const NOT_YET = 3_600_000;
	const again = () => {};

	const COPY = {
		en: {
			upload: "Uploading receipt.pdf",
			read: "Reading statement",
			match: "Matching payments",
			fetch: "Fetching receipts",
			card: "Import",
		},
		de: {
			upload: "Beleg.pdf wird hochgeladen",
			read: "Kontoauszug wird gelesen",
			match: "Zahlungen werden zugeordnet",
			fetch: "Belege werden abgerufen",
			card: "Import",
		},
	} as const;

	const kit: KitParameters = {
		importLine: 'import { Progress } from "@aurora/svelte/progress";',
		status: "unverified",
		purpose: "Show how far a job is that is running now: the words say it, the bar shows it, and neither claims more than is known.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/progress/Progress.svelte",
		anatomy: [
			{ n: 1, label: "Label", selector: '[data-slot="progress-label"]' },
			{ n: 2, label: "Words, with the sign of an end", selector: '[data-slot="progress-readout"]' },
			{ n: 3, label: "Bar", selector: '[data-slot="progress-bar"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "4 px bar", guard: "in a dense row, or as a bare bar" },
			{ size: "md", classes: "8 px bar", guard: "the default" },
			{ size: "lg", classes: "12 px bar", guard: "the one job of a screen" },
		],
		tokens: [
			"--au-progress-fill",
			"--au-progress-track",
			"--au-progress-width",
			"--au-ink-2",
			"--au-chart-track",
			"--au-edge-rule",
			"--au-dur-loop",
			"--au-success-text",
			"--au-critical-text",
		],
		related: [
			"Components/Data display/Meter",
			"Components/Status & identity/Stepper",
			"Components/Feedback/Skeleton",
			"Components/Actions/Button",
		],
		guards: ["packages/svelte/src/lib/components/ui/progress/Progress.test.ts"],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/Progress",
		component: Progress,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			label: { control: "text" },
			value: { control: "number" },
			max: { control: "number" },
			state: { control: "inline-radio", options: ["running", "failed", "done"] },
			readout: { control: "inline-radio", options: ["percent", "of"] },
			size: { control: "inline-radio", options: [...SIZES] },
		},
		args: { label: "Uploading receipt.pdf", value: 40, max: 100, state: "running", readout: "percent", size: "md" },
	});
</script>

{#snippet stages(lang: Lang)}
	{@const c = COPY[lang]}
	<div class="flex max-w-md flex-col gap-6">
		<Progress label={c.upload} value={null} delay="none" />
		<Progress label={c.upload} value={0} delay="none" />
		<Progress label={c.upload} value={40} delay="none" />
		<Progress label={c.upload} value={99.6} delay="none" />
		<Progress label={c.upload} value={100} delay="none" />
		<Progress label={c.upload} value={100} state="done" />
		<Progress label={c.upload} value={40} state="failed" onRetry={again} />
		<Progress label={c.upload} value={40} state="failed" />
	</div>
{/snippet}

{#snippet card(lang: Lang)}
	{@const c = COPY[lang]}
	<section class="{CARD_SURFACE} {CARD_PAD} max-w-md">
		<p class="m-0 mb-4 text-title-s font-semibold text-ink-900">{c.card}</p>
		<div class="flex flex-col gap-6">
			<Progress label={c.read} value={100} state="done" />
			<Progress label={c.match} value={7} max={24} readout="of" delay="none" />
			<Progress label={c.fetch} value={null} delay="none" />
			<Progress label={c.upload} value={62} state="failed" onRetry={again} />
		</div>
	</section>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="max-w-md">
			<Progress
				label={args.label ?? ""}
				value={args.value ?? null}
				max={args.max}
				state={args.state}
				readout={args.readout}
				size={args.size}
				delay="none"
				onRetry={again}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render card("en")}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-80 max-w-full"><Progress label="Export for March" value={100} state="done" /></div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Live" exportName="Live">
	{#snippet template()}
		<!-- It runs by itself on a press. The second one stops once. -->
		<div class="grid gap-8">
			<Live />
			<Live label="Uploading statement.csv" start="Upload, stops once" fails />
		</div>
	{/snippet}
</Story>

<Story name="Stages" exportName="Stages" tags={["!dev"]}>
	{#snippet template()}{@render stages("en")}{/snippet}
</Story>

<Story name="One height" exportName="OneHeight" tags={["!dev"]}>
	{#snippet template()}
		<!-- Not shown yet, running, without a share, finishing, failed, done: the frames are equally high. -->
		<div class="flex max-w-md flex-col gap-4">
			{#each [{ value: 40, delay: NOT_YET }, { value: 40 }, { value: null }, { value: 100 }, { value: 40, state: "failed" as const }, { value: 100, state: "done" as const }] as job, i (i)}
				<div class="rounded-control bg-muted p-3"><Progress label="Uploading receipt.pdf" delay="none" onRetry={again} {...job} /></div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Unknown share" exportName="Unknown" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-md"><Progress label="Uploading receipt.pdf" value={null} delay="none" /></div>
	{/snippet}
</Story>

<Story name="Finishing" exportName="Finishing" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-md"><Progress label="Uploading receipt.pdf" value={100} delay="none" /></div>
	{/snippet}
</Story>

<Story name="Failed and done" exportName="Failed" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-6">
			<Progress label="Uploading receipt.pdf" value={62} state="failed" onRetry={again} />
			<Progress label="Uploading statement.csv" value={62} state="failed" />
			<Progress label="Uploading minutes.pdf" value={8} state="failed" messages={{ jobFailed: "File too large" }} />
			<Progress label="Uploading contract.pdf" value={100} state="done" />
		</div>
	{/snippet}
</Story>

<Story name="Readouts" exportName="Readouts" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-6">
			<Progress label="Sending reminders" value={7} max={24} delay="none" />
			<Progress label="Sending reminders" value={7} max={24} readout="of" delay="none" />
			<Progress label="Sending reminders" value={7} max={24} readout={(s) => `${s.format(s.max - s.value)} to go`} delay="none" />
		</div>
	{/snippet}
</Story>

<Story name="Bare" exportName="Bare" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<!-- In a row that has its own words. -->
		<div class="flex max-w-md items-center gap-3 text-body text-ink-700">
			<span id="{ctx.id}-file" class="flex-none">receipt.pdf</span>
			<Progress layout="bare" size="sm" aria-labelledby="{ctx.id}-file" value={40} delay="none" class="min-w-16 flex-1" />
			<span class="flex-none tabular-nums">1.2 of 3 MB</span>
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-6">
			{#each SIZES as size (size)}
				<Progress label={size} {size} value={40} delay="none" />
				<Progress label="{size}, share not known" {size} value={null} delay="none" />
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="In a card" exportName="InCard" tags={["!dev"]}>
	{#snippet template()}{@render card("en")}{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Everything is sent and the job still works: the words say finishing until it is done."
			badWhy="Done is said too early. Whoever leaves now loses the upload."
		>
			{#snippet good()}<div class="max-w-sm"><Progress label="Uploading receipt.pdf" value={100} delay="none" /></div>{/snippet}
			{#snippet bad()}<div class="max-w-sm"><Progress label="Uploading receipt.pdf" value={100} state="done" /></div>{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="German" exportName="German" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div class="flex flex-col gap-8">
			{@render card("de")}
			{@render stages("de")}
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each ["10rem", "20rem", "32rem"] as width (width)}
				<div class="flex max-w-full min-w-0 flex-col gap-6" style:width>
					<Progress label="Uploading receipt.pdf" value={40} delay="none" />
					<Progress label="Sending reminders" value={1200} max={24000} readout="of" delay="none" />
					<Progress label="Uploading statement.csv" value={62} state="failed" onRetry={again} />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Long words" exportName="LongContent" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div class="flex w-[320px] max-w-full flex-col gap-6">
			{#each [{ value: 40 }, { value: 100 }, { value: 40, state: "failed" as const }] as job, i (i)}
				<Progress
					label="Jahresabschluss_2026_Entwurf_mit_Anlagenverzeichnis_unterschrieben.pdf wird hochgeladen"
					delay="none"
					onRetry={again}
					{...job}
				/>
			{/each}
			<Progress label="Aufwandsentschädigungen und Übungsleiterpauschalen werden berechnet" value={null} delay="none" />
		</div>
	{/snippet}
</Story>

<Story name="Large text" exportName="LargeText" tags={["!dev"]}>
	{#snippet template()}
		<!-- A phone of 320 px at 200 % text, in the proportions of the usual text size. -->
		<div class="flex w-40 max-w-full flex-col gap-8">
			<Progress label="Uploading receipt.pdf" value={40} delay="none" />
			<Progress label="Uploading receipt.pdf" value={40} state="failed" onRetry={again} />
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex max-w-md flex-col gap-6">
			<Progress label="رفع الإيصال" value={40} delay="none" />
			<Progress label="رفع الإيصال" value={null} delay="none" messages={{ jobRunning: "قيد التنفيذ" }} />
			<Progress label="رفع الإيصال" value={100} state="done" messages={{ jobDone: "تم" }} />
		</div>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template()}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="flex flex-col gap-6 rounded-xl bg-(--au-surface) p-4">
			{@render card("en")}
		</AuroraRoot>
	{/snippet}
</Story>
