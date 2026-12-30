<!--
	One area of an app's settings: rules in named sections, a switch that saves
	the moment it is turned, a value that is changed in a dialog, and the one act
	with consequences at the end, with its question.

	The screen fetches nothing. Every save is a post of its own to
	`formActions.save` with the `rule` it is about and its new `value`; the
	answer is the page with `rules` as they stand now, or with `refusal`.
-->
<script lang="ts">
	import { tick, untrack } from "svelte";
	import { announce } from "@aurora/svelte/a11y";
	import { Button } from "@aurora/svelte/button";
	import { Callout } from "@aurora/svelte/callout";
	import { CARD_SURFACE } from "@aurora/svelte/classes";
	import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";
	import { useAurora } from "@aurora/svelte/context";
	import * as Dialog from "@aurora/svelte/dialog";
	import { DrillLink } from "@aurora/svelte/drill-link";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import * as Field from "@aurora/svelte/field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { formatMoney } from "@aurora/svelte/money-display";
	import { MoneyField } from "@aurora/svelte/money-field";
	import type { NavItem } from "@aurora/svelte/nav";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { RadioGroup } from "@aurora/svelte/radio-group";
	import { SideNav } from "@aurora/svelte/side-nav";
	import { Skeleton } from "@aurora/svelte/skeleton";
	import { Switch } from "@aurora/svelte/switch";
	import {
		PAYOUT_DAY,
		SECOND_APPROVAL,
		TIME_TO_CLAIM,
		type ClaimRules,
		type Rule,
		type RuleRefusal,
		type SwitchRule,
		type ValueRule,
	} from "./claim-rules.js";

	let {
		rules,
		areas,
		url,
		organisation,
		changedBy,
		waiting = 0,
		saving = [],
		refusal = null,
		problem = null,
		edit,
		formHref,
		formActions = { save: "?/save" },
		onsave,
		onretry,
	}: {
		/** The rules as they stand; `undefined` while they load. */
		rules?: ClaimRules;
		/** The areas of the settings, this one among them. */
		areas: NavItem[];
		/** The page's own address, which picks the current area. Default: the address of the context's router. */
		url?: URL;
		/** Whom the rules are for. */
		organisation: string;
		/** Who may change them, when the person signed in may not: every rule then only shows how it stands. Empty where nobody is to be named. */
		changedBy?: string[];
		/** Claims that wait right now; said before the form is closed. */
		waiting?: number;
		/**
		 * The rules whose save is on its way: each one saves by itself. An app that takes the posts over adds a rule in
		 * `onsave` and takes it out once its answer stands on the page.
		 */
		saving?: readonly Rule[];
		/** The last save that did not go through, refused or cut off on the way; `null` otherwise. */
		refusal?: RuleRefusal | null;
		/** The rules could not be loaded. */
		problem?: { title: string; description: string } | null;
		/** The page opens with this rule's dialog: for a link that leads there. A refused value opens it as well. */
		edit?: ValueRule;
		/** The public form these rules are for. */
		formHref: string;
		/** Where a save posts, with `rule` and `value`: `on` or `off`, or a choice's value; `amount` comes with the figure in `cents`. */
		formActions?: { save: string };
		/** A save is about to be posted; `event.preventDefault()` takes it over. */
		onsave?: (rule: Rule, event: SubmitEvent) => void;
		/** Load the rules again after they failed. Without it the page's address is fetched afresh. */
		onretry?: () => void;
	} = $props();

	const uid = $props.id();
	const aurora = useAurora();
	const SECTION = "flex flex-col gap-stack";
	const HEADING = "text-title-s font-semibold text-ink-900";
	const CARD = `${CARD_SURFACE} divide-y divide-(--hairline) px-(--card-pad)`;

	const locked = $derived(changedBy !== undefined);
	const busy = (rule: Rule) => saving.includes(rule);
	/** The refusal the reader has answered with another try: over, although the app may still hold it. */
	let past = $state.raw<RuleRefusal | null>(null);
	function answer(rule: Rule) {
		if (refusal?.rule === rule) past = refusal;
	}
	const refusedAt = (rule: Rule) => (refusal?.rule === rule && refusal !== past && !busy(rule) ? refusal.message : undefined);

	type Reading = { reads: string; means: string };
	/** The rules that are on or off: their name, what turning them means, and how each one stands for somebody who only reads. */
	const SWITCH: { [R in Exclude<SwitchRule, "formOpen">]: { name: string; description: string; on: Reading; off: Reading } } = {
		receiptRequired: {
			name: "A receipt",
			description: "While this is off, a claim without one has to say why.",
			on: { reads: "Required", means: "No claim is taken without one." },
			off: { reads: "Optional", means: "A claim without one has to say why." },
		},
		categoryRequired: {
			name: "A category",
			description: "While this is off, whoever approves the claim adds it.",
			on: { reads: "Required", means: "Whoever sends the claim picks one." },
			off: { reads: "Optional", means: "Whoever approves the claim adds it." },
		},
		tellClaimant: {
			name: "An email after each step",
			description: "To the claimant, when a claim is approved, returned or paid.",
			on: { reads: "On", means: "To the claimant, when a claim is approved, returned or paid." },
			off: { reads: "Off", means: "The claimant looks up how a claim stands." },
		},
	};

	const money = (cents: number) => formatMoney(cents, "auto", { locale: aurora.locale, currency: aurora.currency });
	const days = (count: number | null) => `${(count ?? 0).toLocaleString(aurora.locale)} ${count === 1 ? "day" : "days"}`;
	/** The rules with a value: their name, what the dialog asks, and how the value reads in its row. */
	const VALUE: { [R in ValueRule]: { name: string; question: string; reads: (rules: ClaimRules) => string } } = {
		latestAfterDays: {
			name: "Time to claim",
			question: "How long after the expense is a claim still taken?",
			reads: (r) => TIME_TO_CLAIM.find((o) => o.value === String(r.latestAfterDays ?? "none"))?.label ?? days(r.latestAfterDays),
		},
		secondApprovalFromCents: {
			name: "Second approval",
			question: "When do two people have to approve?",
			reads: (r) => (r.secondApprovalFromCents === null ? "Never" : `From ${money(r.secondApprovalFromCents)}`),
		},
		payoutDay: {
			name: "Payout day",
			question: "When are approved claims paid?",
			reads: (r) => PAYOUT_DAY.find((o) => o.value === r.payoutDay)?.label ?? "",
		},
	};
	const isValue = (rule: Rule | undefined): rule is ValueRule => rule !== undefined && rule in VALUE;

	/** Where the reader turned a switch to, until the answer has come. After it `rules` alone say how it stands: a refused one turns back. */
	let turned = $state.raw<Partial<Record<SwitchRule, boolean>>>({});
	const stands = (rule: SwitchRule) => turned[rule] ?? rules?.[rule] ?? false;
	function turn(rule: SwitchRule, next: boolean) {
		answer(rule);
		turned = { ...turned, [rule]: next };
	}

	// One dialog for the values: which one it changes, and what is picked in it.
	let editing = $state<ValueRule>();
	let editOpen = $state(false);
	/** The question before the form is closed. */
	let closing = $state(false);
	let picked = $state<string | null>(null);
	let cents = $state<number | null>(null);
	/** A rule's value as a post says it. */
	const stored = (rule: ValueRule) => String(rules?.[rule] ?? "none");
	/** What the open dialog has posted; it closes once `rules` say the same. */
	let posted = $state<string | null>(null);
	/** The choices, with the value in force among them also when it was set elsewhere. */
	const times = $derived.by(() => {
		const now = rules ? stored("latestAfterDays") : "none";
		return TIME_TO_CLAIM.some((o) => o.value === now) ? TIME_TO_CLAIM : [{ value: now, label: days(Number(now)) }, ...TIME_TO_CLAIM];
	});
	function change(rule: ValueRule, refused: RuleRefusal | undefined = undefined) {
		if (!rules || locked) return;
		const now = refused?.value ?? stored(rule);
		const amount = rule === "secondApprovalFromCents" && now !== "none";
		editing = rule;
		picked = amount ? "amount" : now;
		cents = amount ? Number(now) || null : null;
		posted = null;
		// Opened by hand it starts from how things stand, without the complaint about the last try.
		if (!refused) answer(rule);
		editOpen = true;
	}
	// The dialog opens by itself where a link leads to it, and for a refused value that nobody has in front of them.
	let opened = false;
	let heard: RuleRefusal | null = null;
	$effect(() => {
		if (!rules) return;
		const first = !opened;
		const news = refusal === heard ? null : refusal;
		opened = true;
		heard = refusal;
		if (untrack(() => editOpen)) return;
		if (news && isValue(news.rule)) change(news.rule, news);
		else if (first && edit) change(edit);
	});

	// Before the parts are drawn: a switch shows by a small shake that its save was refused, when it turns back in the
	// same moment in which the save ends.
	// A copy, for an app that adds to its list and takes away from it instead of handing over a new one.
	let wasSaving = untrack(() => [...saving]);
	$effect.pre(() => {
		const before = wasSaving;
		wasSaving = [...saving];
		const waits = (rule: SwitchRule) => busy(rule) || (!before.includes(rule) && rules?.[rule] !== turned[rule] && !refusedAt(rule));
		const left = Object.entries(turned).filter(([rule]) => waits(rule as SwitchRule));
		if (left.length < Object.keys(turned).length) turned = Object.fromEntries(left);
		// Refused, or no answer at all: the dialog stays, with everything that was typed.
		if (editing && refusedAt(editing)) posted = null;
		if (editing && posted !== null && !busy(editing) && stored(editing) === posted) {
			posted = null;
			editOpen = false;
		}
		// Somebody else closed the form while the question was open.
		if (!rules?.formOpen) closing = false;
	});

	let formSwitch = $state<HTMLFormElement>();

	/** Posts one rule, or stops it: a rule saves once at a time. */
	const save = (rule: Rule) => (event: SubmitEvent) => {
		if (busy(rule)) {
			event.preventDefault();
			return;
		}
		answer(rule);
		onsave?.(rule, event);
		if (rule === editing) posted = picked === "amount" ? String(cents) : picked;
	};

	let shell = $state<HTMLElement | null>(null);
	/** The failure the reader has pressed "Try again" on, or that it loads since; `undefined` while nobody has. */
	let tried = $state.raw<object | "loading" | null | undefined>();
	$effect(() => {
		if (tried === undefined) return;
		// It loads: whatever comes then is news, the same failure once more included.
		if (!rules && !problem) tried = "loading";
		if ((!rules && !problem) || problem === tried) return;
		tried = undefined;
		// The button that was pressed is gone, so the page is read from its heading.
		const title = shell?.querySelector<HTMLElement>("h1") ?? null;
		if (!title) return;
		title.tabIndex = -1;
		title.focus();
		if (problem) announce(problem.description, { from: title });
	});
	function again() {
		tried = problem;
		if (onretry) {
			onretry();
			return;
		}
		// The page's own address, fetched afresh, without the mark a form action left in its query. Not a reload, which after
		// a post would offer to send it again.
		const kept = [...new URLSearchParams(location.search)].filter(([key]) => !key.startsWith("/"));
		const query = new URLSearchParams(kept).toString();
		location.assign(location.origin + location.pathname + (query ? `?${query}` : ""));
	}
</script>

{#snippet nav()}<SideNav items={areas} {url} aria-label="Settings" />{/snippet}

<!-- The way to what stood in the way of a save. -->
{#snippet wayOut(rule: Rule, place = "")}
	{#if refusedAt(rule) && refusal?.fix}<div class={place}><DrillLink href={refusal.fix.href}>{refusal.fix.label}</DrillLink></div>{/if}
{/snippet}

<!-- A rule that is on or off: it saves the moment it is turned, and turns back when the save is refused. For somebody who
     only reads it is a word like every other value: a switch that cannot be turned still looks as if it could. -->
{#snippet toggle(rule: keyof typeof SWITCH)}
	{@const { name, description, on, off } = SWITCH[rule]}
	{#if locked}
		{@const now = stands(rule) ? on : off}
		{@render value(name, now.means, now.reads)}
	{:else}
		<form
			method="POST"
			action={formActions.save}
			onsubmit={save(rule)}
			class={refusedAt(rule) && "pb-2.5"}
			onchange={async ({ currentTarget: form }) => {
				// The post carries the new state once the page has it.
				await tick();
				form.requestSubmit();
			}}
		>
			<input type="hidden" name="rule" value={rule} />
			<Field.Root for="{uid}-{rule}" name="value" error={refusedAt(rule)} errorKey={refusal}>
				<Switch
					layout="row"
					{description}
					value="on"
					uncheckedValue="off"
					pending={busy(rule)}
					bind:checked={() => stands(rule), (next) => turn(rule, next)}
				>{name}</Switch>
			</Field.Root>
			<!-- Under the reason, where its words begin. -->
			{@render wayOut(rule, "ms-5 mt-1")}
		</form>
	{/if}
{/snippet}

<!-- A rule with a value: how it stands, and the way to change it, which says the value as well. The value stands under
     its rule on a phone and beside it where there is room. -->
{#snippet value(name: string, description: string, reads: string, rule: ValueRule | undefined = undefined)}
	{@const id = rule && `${uid}-${rule}`}
	{@const changes = rule !== undefined && !locked}
	<div
		class={[
			"grid min-h-11 items-center gap-x-4 py-2.5",
			changes ? "grid-cols-[minmax(0,1fr)_auto] @[40rem]:grid-cols-[minmax(0,1fr)_auto_auto]" : "@[40rem]:grid-cols-[minmax(0,1fr)_auto]",
		]}
	>
		<div class="col-start-1 row-start-1 flex min-w-0 flex-col gap-0.5">
			<p class="text-lead text-ink-900">{name}</p>
			<p class="text-meta text-pretty text-ink-500">{description}</p>
		</div>
		<p id={id && `${id}-value`} class="col-start-1 row-start-2 mt-1 text-body font-medium text-ink-900 tabular-nums @[40rem]:col-start-2 @[40rem]:row-start-1 @[40rem]:mt-0 @[40rem]:max-w-44 @[40rem]:text-end @[40rem]:text-balance">{reads}</p>
		{#if rule && changes}
			<Button id="{id}-change" class="col-start-2 row-span-2 row-start-1 @[40rem]:col-start-3 @[40rem]:row-span-1" size="sm" variant="secondary" aria-label="Change: {name}" aria-describedby="{id}-value" onclick={() => change(rule)}>Change</Button>
		{/if}
	</div>
{/snippet}

<PageShell width="form" {nav} navLabel="Settings: Claims" bind:ref={shell}>
	{#if problem}
		<EmptyState character="words" headingLevel={1} title={problem.title} description={problem.description}>
			{#snippet action()}<Button onclick={again}>Try again</Button>{/snippet}
		</EmptyState>
	{:else}
		<PageHeader title="Rules for claims">
			{#snippet meta()}<span>For everyone in {organisation}.{locked ? "" : " A change counts at once."}</span>{/snippet}
		</PageHeader>

		{#if !rules}
			<div class="flex flex-col gap-stack-loose">
				{#each [3, 2, 2, 1] as rows, i (i)}
					<div class={SECTION}>
						<Skeleton class="w-32" label={i === 0 ? "Loading the rules" : null} />
						<div class={CARD}>
							{#each { length: rows } as _, j (j)}
								<div class="flex min-h-11 items-center justify-between gap-4 py-2.5">
									<!-- On a phone a rule's sentence or its value takes a third line. -->
									<div class="flex flex-1 flex-col gap-1.5">
										<Skeleton class="w-40" label={null} />
										<Skeleton lineRole="meta" class="w-full max-w-72" label={null} />
										<Skeleton lineRole="meta" class="w-20 @[40rem]:hidden" label={null} />
									</div>
									<Skeleton shape="block" class="h-6 w-11 rounded-full" label={null} />
								</div>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="flex flex-col gap-stack-loose">
				{#if changedBy}
					<Callout tone="neutral" title="You can see these rules, but not change them" subtitle={changedBy.length > 0 ? `${new Intl.ListFormat(aurora.locale, { type: "disjunction" }).format(changedBy)} can do that for you.` : undefined} />
				{/if}

				<section class={SECTION} aria-labelledby="{uid}-needs">
					<h2 id="{uid}-needs" class={HEADING}>What a claim needs</h2>
					<div class={CARD}>
						{@render toggle("receiptRequired")}
						{@render toggle("categoryRequired")}
						{@render value(VALUE.latestAfterDays.name, "How long after the expense a claim is still taken.", VALUE.latestAfterDays.reads(rules), "latestAfterDays")}
					</div>
				</section>

				<section class={SECTION} aria-labelledby="{uid}-approval">
					<h2 id="{uid}-approval" class={HEADING}>Approval</h2>
					<div class={CARD}>
						{@render value(VALUE.secondApprovalFromCents.name, "When a claim needs two people instead of one.", VALUE.secondApprovalFromCents.reads(rules), "secondApprovalFromCents")}
						<!-- A rule nobody can change is still one people look for here: it says how it stands, and why it offers nothing. -->
						{@render value("Approving one’s own claim", "This rule is fixed: somebody else decides, whatever the amount.", "Never")}
					</div>
				</section>

				<section class={SECTION} aria-labelledby="{uid}-payout">
					<h2 id="{uid}-payout" class={HEADING}>Payout</h2>
					<div class={CARD}>
						{@render value(VALUE.payoutDay.name, "Approved claims are paid together.", VALUE.payoutDay.reads(rules), "payoutDay")}
						{@render toggle("tellClaimant")}
					</div>
				</section>

				<section class={SECTION} aria-labelledby="{uid}-form">
					<div class="flex items-baseline justify-between gap-4">
						<h2 id="{uid}-form" class={HEADING}>The claim form</h2>
						<DrillLink href={formHref}>See the form</DrillLink>
					</div>
					<!-- A row like the ones above. That it has a card of its own and asks first says enough about its weight. -->
					<div class={CARD}>
						<div class="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2.5">
							<div class="flex min-w-0 flex-col gap-0.5">
								<p class="text-lead text-ink-900">{rules.formOpen ? "The form is open" : "The form is closed"}</p>
								<p class="text-meta text-pretty text-ink-500">
									{rules.formOpen ? "Everyone with the link can send a claim." : "Whoever opens it reads that no claims are taken right now."}
								</p>
								{#if refusedAt("formOpen")}<p role="alert" class="mt-1 text-meta text-severity-critical-text">{refusedAt("formOpen")}</p>{/if}
								{@render wayOut("formOpen", "mt-1")}
							</div>
							{#if !locked}
								{@const act = rules.formOpen ? "Close the form…" : "Open the form"}
								<form bind:this={formSwitch} method="POST" action={formActions.save} onsubmit={save("formOpen")} class="grid shrink-0">
									<input type="hidden" name="rule" value="formOpen" />
									<input type="hidden" name="value" value={rules.formOpen ? "off" : "on"} />
									<!-- One button for both, so the focus stays on it. Closing stops everyone at once and asks first; opening does no harm. -->
									<Button type={rules.formOpen ? "button" : "submit"} size="sm" variant="secondary" pending={busy("formOpen")} aria-label={act} onclick={rules.formOpen ? () => (closing = true) : undefined}>
										<!-- On the narrowest phones the row's own words say what it closes. -->
										<span class="@max-[21rem]:hidden">{act}</span><span class="@[21rem]:hidden">{rules.formOpen ? "Close…" : "Open"}</span>
									</Button>
								</form>
							{/if}
						</div>
					</div>
				</section>
			</div>
		{/if}
	{/if}
</PageShell>

<Dialog.Root bind:open={editOpen}>
	<!-- In at the choice that is in force, and back to the row, also in a browser that does not focus a pressed button. -->
	<!-- An amount may be typed: a drag on a phone must not close the sheet and lose it. Closing on purpose does not ask, since
	     the dialog holds one choice that is quickly made again; a dialog with more in it asks first. -->
	<Dialog.Content
		size="sm"
		dragToDismiss={false}
		pending={editing !== undefined && busy(editing)}
		initialFocus={() => document.getElementById(`${uid}-edit`)?.querySelector<HTMLElement>(":checked") ?? null}
		returnFocus={() => document.getElementById(`${uid}-${editing}-change`)}
	>
		{#if editing}
			{@const rule = editing}
			<Dialog.Header>
				<Dialog.Title>{VALUE[rule].name}</Dialog.Title>
				<Dialog.Description>{VALUE[rule].question}</Dialog.Description>
			</Dialog.Header>
			<Dialog.Body>
				<div class="flex flex-col gap-stack">
					{#if refusedAt(rule)}
						{#snippet way()}{#if refusal?.fix}<Button size="sm" variant="secondary" href={refusal.fix.href}>{refusal.fix.label}</Button>{/if}{/snippet}
						<Callout tone="critical" title="That was not saved" subtitle={refusedAt(rule)} actions={refusal?.fix ? way : undefined} />
					{/if}
					<form id="{uid}-edit" method="POST" action={formActions.save} novalidate onsubmit={save(rule)} class="form-rows flex flex-col">
						<input type="hidden" name="rule" value={rule} />
						{#if rule === "secondApprovalFromCents"}
							<RadioGroup items={SECOND_APPROVAL} name="value" bind:value={picked} aria-label={VALUE[rule].name} />
							{#if picked === "amount"}
								<!-- Without an amount the field stops the post itself, and says so. -->
								<FieldGroup label="Amount" for="{uid}-amount" required>
									{#snippet children({ describedBy, invalid })}
										<MoneyField id="{uid}-amount" name="cents" bind:cents min={1} required {describedBy} {invalid} />
									{/snippet}
								</FieldGroup>
							{/if}
						{:else}
							<RadioGroup items={rule === "payoutDay" ? PAYOUT_DAY : times} name="value" bind:value={picked} aria-label={VALUE[rule].name} />
						{/if}
					</form>
				</div>
			</Dialog.Body>
			<Dialog.Footer>
				<Dialog.Close data-dialog-cancel>
					{#snippet child({ props })}<Button {...props} variant="ghost">Cancel</Button>{/snippet}
				</Dialog.Close>
				<Button type="submit" form="{uid}-edit" pending={busy(rule)}>Save</Button>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>

<ConfirmDialog
	bind:open={closing}
	severity="warn"
	title="Close the claim form?"
	consequence={waiting > 0
		? `Nobody can send a claim until you open it again. ${waiting === 1 ? "The claim that waits stays" : `The ${waiting} claims that wait stay`}, and can still be decided.`
		: "Nobody can send a claim until you open it again."}
	confirmLabel="Close the form"
	onConfirm={() => formSwitch?.requestSubmit()}
	contentProps={{ returnFocus: () => formSwitch?.querySelector("button") ?? null }}
/>
