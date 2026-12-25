<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Button } from "@aurora/svelte/button";
	import { CARD_PAD, CARD_SURFACE } from "@aurora/svelte/classes";
	import { CopyAnnouncer, CopyField } from "@aurora/svelte/copy-field";
	import * as Dialog from "@aurora/svelte/dialog";
	import { FactsRow, FactsTable } from "@aurora/svelte/facts-table";
	import { Result } from "@aurora/svelte/result";
	import CalendarCheck from "@lucide/svelte/icons/calendar-check";
	import Inbox from "@lucide/svelte/icons/inbox";
	import MailCheck from "@lucide/svelte/icons/mail-check";
	import Unlink from "@lucide/svelte/icons/unlink";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import AfterForm from "./Result.demo.svelte";

	const SIZES = ["sm", "md", "lg"] as const;
	const MARKS = ["tint", "edged", "solid", "plain"] as const;
	const ALIGNS = ["center", "start"] as const;
	const MOMENTS = ["auto", "play", "none"] as const;
	/** Every way a task ends, in words of its own. */
	const ENDS = [
		{ tone: "success", title: "Expense submitted", words: "We’ll check it this week and write to you." },
		{ tone: "open", title: "Waiting for approval", words: "Two people are looking at it. There is nothing for you to do." },
		{ tone: "info", title: "Already submitted", words: "This receipt came in last week, so nothing changed." },
		{ tone: "warn", title: "Sent without a receipt", words: "Add the receipt, then it can be paid." },
		{ tone: "critical", title: "Request declined", words: "The board has decided. The reason is in the email we sent you." },
		{ tone: "neutral", title: "Request withdrawn", words: "Nobody works on it any more." },
		{ tone: "brand", title: "Your account is ready", words: "Start with the first project." },
	] as const;

	const kit: KitParameters = {
		importLine: 'import { Result } from "@aurora/svelte/result";',
		status: "unverified",
		purpose: "Close a finished task in its own place: say how it ended, and lead on with one primary button.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/result/Result.svelte",
		anatomy: [
			{ n: 1, label: "Mark", selector: '[data-slot="result-mark"]' },
			{ n: 2, label: "Title", selector: '[data-slot="result-title"]' },
			{ n: 3, label: "Words", selector: '[data-slot="result-words"]' },
			{ n: 4, label: "Details", selector: '[data-slot="result-details"]' },
			{ n: 5, label: "Actions", selector: '[data-slot="result-actions"]' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "40 px mark, 18 px title, 13 px words", guard: "in a card or a small dialog" },
			{ size: "md", classes: "56 px mark, 21 px title, 15 px words", guard: "the default" },
			{ size: "lg", classes: "72 px mark, 24 px title, 15 px words", guard: "a page of its own" },
		],
		tokens: [
			"--au-result-mark",
			"--au-result-width",
			"--au-success-fill",
			"--au-success-on-fill",
			"--au-ink-3",
			"--done-moment",
			"--done-moment-mark",
			"--done-moment-dur",
		],
		related: [
			"Components/Feedback/EmptyState",
			"Components/Feedback/ResultBalance",
			"Components/Feedback/Toast",
			"Components/Feedback/Callout",
			"Components/Status & identity/StatusPill",
		],
		guards: [
			"packages/svelte/src/lib/components/ui/result/Result.test.ts",
			"packages/svelte/src/lib/components/ui/result/Result.hydrate.test.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/Result",
		component: Result,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			title: { control: "text" },
			tone: { control: "select", options: ENDS.map((end) => end.tone) },
			mark: { control: "inline-radio", options: [...MARKS] },
			size: { control: "inline-radio", options: [...SIZES] },
			align: { control: "inline-radio", options: [...ALIGNS] },
			moment: { control: "inline-radio", options: [...MOMENTS] },
			headingLevel: { control: "inline-radio", options: [1, 2, 3, 4] },
		},
		args: { title: "Expense submitted", tone: "success", mark: "tint", size: "md", align: "center", moment: "auto", headingLevel: 3 },
	});
</script>

<script lang="ts">
	let announcer = $state<CopyAnnouncer>();
	let dialogOpen = $state(true);
</script>

{#snippet expenseWays()}
	<Button>Back to expenses</Button>
	<Button variant="ghost">Submit another</Button>
{/snippet}

{#snippet submitted(size: (typeof SIZES)[number] = "md")}
	<Result title="Expense submitted" headingLevel={3} {size} actions={expenseWays}>
		We’ll check it this week and write to you.
	</Result>
{/snippet}

{#snippet facts()}
	<FactsTable>
		<FactsRow label="Reference">
			<!-- The button stands before the value, so the value keeps the table's edge. -->
			<span class="whitespace-nowrap">
				<CopyField
					display="icon"
					class="-my-3 -me-2 align-middle"
					label="Reference"
					field="reference"
					value="EX-2041-77"
					onCopied={(label, button) => announcer?.announce(label, button)}
				/>
				<span class="text-id">EX-2041-77</span>
			</span>
		</FactsRow>
		<FactsRow label="Amount" tabular>€1,240.50</FactsRow>
		<FactsRow label="Paid to">Harbour Paints</FactsRow>
	</FactsTable>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<!-- Another setting is another result: it plays its moment again. -->
		{#key [args.tone, args.mark, args.size, args.moment].join()}
			<Result
				title={args.title ?? ""}
				headingLevel={args.headingLevel ?? 3}
				tone={args.tone}
				mark={args.mark}
				size={args.size}
				align={args.align}
				moment={args.moment}
				actions={expenseWays}
			>
				We’ll check it this week and write to you.
			</Result>
		{/key}
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<div class="py-8">{@render submitted()}</div>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-96 max-w-full">
					<Result title="Expense submitted" headingLevel={3} moment="none" details={facts} actions={expenseWays}>
						We’ll check it this week and write to you.
					</Result>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="After a form" exportName="AfterForm">
	{#snippet template()}<AfterForm />{/snippet}
</Story>

<Story name="Tones" exportName="Tones" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid grid-cols-[repeat(auto-fit,minmax(min(16rem,100%),1fr))] gap-x-6 gap-y-10">
			{#each ENDS as end (end.tone)}
				<Result title={end.title} headingLevel={3} tone={end.tone}>{end.words}</Result>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Marks" exportName="Marks" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-10">
			{#each MARKS as mark (mark)}
				<figure class="m-0 flex flex-col gap-3">
					<div class="flex flex-wrap items-center gap-x-6 gap-y-4">
						{#each ENDS as end (end.tone)}
							<div class="w-14"><Result title={end.tone} headingLevel={3} tone={end.tone} {mark} size="sm" style="--au-result-mark: 3.5rem" class="[&_[data-slot=result-title]]:sr-only" /></div>
						{/each}
					</div>
					<figcaption class="text-meta text-ink-500"><code>mark="{mark}"</code></figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Own icon" exportName="OwnIcon" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid grid-cols-[repeat(auto-fit,minmax(min(14rem,100%),1fr))] gap-x-6 gap-y-10">
			<Result title="Look in your inbox" headingLevel={3} tone="info" icon={MailCheck}>We sent a link to ada@example.com.</Result>
			<Result title="In the queue" headingLevel={3} tone="open" icon={Inbox}>Somebody opens it today.</Result>
			<Result title="You have a place" headingLevel={3} icon={CalendarCheck}>See you on Friday at seven.</Result>
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-14">
			{#each SIZES as size (size)}
				<figure class="m-0 flex flex-col gap-4">
					{@render submitted(size)}
					<figcaption class="text-center text-meta text-ink-500"><code>size="{size}"</code></figcaption>
				</figure>
			{/each}
			<figure class="m-0 flex flex-col gap-4">
				<Result title="Expense submitted" headingLevel={3} size="lg" style="--au-result-mark: 6rem">We’ll check it this week and write to you.</Result>
				<figcaption class="text-center text-meta text-ink-500"><code>--au-result-mark: 6rem</code></figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="With details" exportName="Details">
	{#snippet template()}
		<CopyAnnouncer bind:this={announcer} />
		<Result title="Expense submitted" headingLevel={3} details={facts} actions={expenseWays}>
			We’ll check it this week and write to you.
		</Result>
	{/snippet}
</Story>

<Story name="In a dialog" exportName="InDialog" tags={["!dev"]}>
	{#snippet template()}
		<OverlayFrame fit height="22rem">
			{#snippet children(to)}
				<Dialog.Root bind:open={dialogOpen}>
					<Dialog.Content size="sm" portal={to}>
						<!-- The dialog keeps its name; the result has the visible title. -->
						<Dialog.Title class="sr-only">Invite a person</Dialog.Title>
						<Result title="Invitation sent" headingLevel={3} class="pt-4">
							Imani Rookwood gets a link that works for a week.
							{#snippet actions()}
								<Button>Back to members</Button>
								<Button variant="ghost">Invite another person</Button>
							{/snippet}
						</Result>
					</Dialog.Content>
				</Dialog.Root>
			{/snippet}
		</OverlayFrame>
	{/snippet}
</Story>

<Story name="In a card" exportName="InCard" tags={["!dev"]}>
	{#snippet template()}
		<section class="{CARD_SURFACE} {CARD_PAD} max-w-md">
			<Result title="Statement imported" headingLevel={3} size="sm" align="start">
				Every payment is matched to an invoice.
				{#snippet actions()}
					<Button>Go to payments</Button>
					<Button variant="ghost">Import another</Button>
				{/snippet}
			</Result>
		</section>
	{/snippet}
</Story>

<Story name="Error page" exportName="ErrorPage" tags={["!dev"]}>
	{#snippet template()}
		<!-- As a page of its own the title is its h1; here the docs page has one. -->
		<div class="grid min-h-[32rem] place-items-center px-4">
			<Result title="This link has expired" headingLevel={2} size="lg" tone="neutral" icon={Unlink}>
				A sign-in link works for one hour. We can send you a new one.
				{#snippet actions()}<Button>Send a new link</Button>{/snippet}
			</Result>
		</div>
	{/snippet}
</Story>

<Story name="Waiting" exportName="Waiting" tags={["!dev"]}>
	{#snippet template()}
		<Result title="Waiting for approval" headingLevel={3} tone="open">
			Two people are looking at it. We’ll write to you once it is decided.
			{#snippet actions()}<Button variant="secondary">See the request</Button>{/snippet}
		</Result>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The title says what happened to which thing, the words what comes next, and one button is lit."
			badWhy="Success of what? And with two lit buttons nobody knows which one is next."
		>
			{#snippet good()}
				<Result title="Expense submitted" headingLevel={3} size="sm" moment="none" actions={expenseWays}>We’ll check it this week and write to you.</Result>
			{/snippet}
			{#snippet bad()}
				<Result title="Success!" headingLevel={3} size="sm" moment="none">
					Your action was completed.
					{#snippet actions()}
						<Button>Back to expenses</Button>
						<Button>Submit another</Button>
					{/snippet}
				</Result>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="German" exportName="German" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div lang="de" class="flex flex-col gap-14">
			<Result title="Auslage eingereicht" headingLevel={3}>
				Wir prüfen sie diese Woche und schreiben dir.
				{#snippet actions()}
					<Button>Zu den Auslagen</Button>
					<Button variant="ghost">Weitere einreichen</Button>
				{/snippet}
			</Result>
			<Result title="Der Link ist abgelaufen" headingLevel={3} tone="neutral" icon={Unlink}>
				Ein Anmeldelink gilt eine Stunde. Wir können dir einen neuen schicken.
				{#snippet actions()}<Button>Neuen Link anfordern</Button>{/snippet}
			</Result>
		</div>
	{/snippet}
</Story>

<Story name="Long words" exportName="LongContent" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div lang="de" class="w-[320px] max-w-full">
			<Result title="Aufwandsentschädigungsvereinbarung für Maximiliane Oberhuber-Featherstonehaugh eingereicht" headingLevel={3}>
				Die Übungsleiterpauschalenbescheinigung liegt unter
				<span class="hyphens-none [overflow-wrap:anywhere]">Jahresabschluss_2041_Entwurf_mit_Anlagenverzeichnis_unterschrieben.pdf</span>
				bei den Unterlagen.
				{#snippet actions()}
					<Button>Zur Aufwandsentschädigungsübersicht zurückkehren</Button>
					<Button variant="ghost">Weitere Vereinbarung einreichen</Button>
				{/snippet}
			</Result>
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-8">
			{#each ["15rem", "22rem", "30rem"] as width (width)}
				<div class="max-w-full min-w-0" style:width>
					<Result title="Expense submitted" headingLevel={3} details={facts} actions={expenseWays}>
						We’ll check it this week and write to you.
					</Result>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex flex-col gap-14">
			{#each ALIGNS as align (align)}
				<Result title="تم إرسال الطلب" headingLevel={3} {align}>
					سنراجعه هذا الأسبوع ونكتب إليك.
					{#snippet actions()}
						<Button>العودة إلى الطلبات</Button>
						<Button variant="ghost">طلب آخر</Button>
					{/snippet}
				</Result>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template()}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="flex flex-col gap-12 rounded-xl bg-(--au-surface) px-4 py-10">
			{@render submitted()}
			<div class="grid grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] gap-x-6 gap-y-10">
				{#each ENDS.slice(1) as end (end.tone)}
					<Result title={end.title} headingLevel={3} tone={end.tone} size="sm">{end.words}</Result>
				{/each}
			</div>
		</AuroraRoot>
	{/snippet}
</Story>
