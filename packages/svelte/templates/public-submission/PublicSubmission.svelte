<!--
	A public submission form: someone without an account hands in one expense
	with a date, an amount and a receipt, and leaves with a reference.

	The screen fetches nothing. `form` is the form action's answer: `null`
	before the first post, a refusal with field errors and the values to keep,
	or the receipt of a claim, which the confirmation replaces the form with.
-->
<script lang="ts" module>
	import type { ChosenFile } from "./ProofField.svelte";

	/** What the form posts, and what a refused post hands back so nothing is typed twice. */
	export type ClaimValues = {
		what: string;
		/** Integer minor units (cents). */
		amountCents: number | null;
		/** ISO date, `YYYY-MM-DD`. */
		date: string;
		name: string;
		email: string;
		iban: string;
	};

	export type ClaimField = keyof ClaimValues | "proof" | "consent";

	/** The form action's answer. */
	export type ClaimResult =
		| {
				ok: false;
				/** A refusal that belongs to no single field. */
				message?: string;
				errors: Partial<Record<ClaimField, string>>;
				values: Partial<ClaimValues>;
		  }
		| {
				ok: true;
				reference: string;
				/** ISO instant the claim arrived. */
				receivedAt: string;
				values: ClaimValues;
				proofName: string;
		  };

	export type { ChosenFile } from "./ProofField.svelte";
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { Button } from "@aurora/svelte/button";
	import { Callout } from "@aurora/svelte/callout";
	import { CheckboxRow } from "@aurora/svelte/checkbox";
	import { useAurora } from "@aurora/svelte/context";
	import { CopyAnnouncer, CopyField } from "@aurora/svelte/copy-field";
	import { formatInstant } from "@aurora/svelte/date";
	import { DateField } from "@aurora/svelte/date-field";
	import { DrillLink } from "@aurora/svelte/drill-link";
	import { EmailField } from "@aurora/svelte/email-field";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { FactsTable, type FactRow } from "@aurora/svelte/facts-table";
	import * as Field from "@aurora/svelte/field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { ErrorSummary } from "@aurora/svelte/field-messages";
	import * as Fieldset from "@aurora/svelte/fieldset";
	import { HeroPair } from "@aurora/svelte/hero-field";
	import { FormFooter } from "@aurora/svelte/form-footer";
	import { IbanField } from "@aurora/svelte/iban-field";
	import { Input } from "@aurora/svelte/input";
	import { formatMoney } from "@aurora/svelte/money-display";
	import { MoneyField } from "@aurora/svelte/money-field";
	import { Timeline, TimelineItem } from "@aurora/svelte/timeline";
	import CircleCheck from "@lucide/svelte/icons/circle-check";
	import WifiOff from "@lucide/svelte/icons/wifi-off";
	import ProofField from "./ProofField.svelte";

	let {
		form = null,
		values = {},
		proof = null,
		submitting = false,
		offline = false,
		closed = null,
		payoutDays = 5,
		contact = "claims@example.org",
		privacyHref = "/privacy",
		statusHref,
		onsubmit,
	}: {
		/** The form action's answer; `null` before the first post. */
		form?: ClaimResult | null;
		/** Values to start from: a draft kept on the device, a link that prefills. */
		values?: Partial<ClaimValues>;
		/** A receipt the form already holds (an enhanced form keeps it across a refusal). */
		proof?: ChosenFile | null;
		/** A post is on its way. */
		submitting?: boolean;
		/** The device is offline: the form stays usable, sending waits. */
		offline?: boolean;
		/** Claims are not taken right now; the reason replaces the form. */
		closed?: { title: string; description: string } | null;
		/** Working days until the money is paid, as promised on the page. */
		payoutDays?: number;
		/** Where questions go. */
		contact?: string;
		privacyHref?: string;
		/** Where a claim's status can be read; the confirmation links there with the reference. */
		statusHref?: (reference: string) => string;
		/** Called with the submit event before the browser posts. */
		onsubmit?: (event: SubmitEvent) => void;
	} = $props();

	const aurora = useAurora();
	const refused = $derived(form && !form.ok ? form : null);
	const received = $derived(form?.ok ? form : null);

	// The fields start from the draft, then from what a refused post hands back.
	const start = untrack(() => ({ ...values, ...refused?.values }));
	let what = $state(start.what ?? "");
	let amountCents = $state<number | null>(start.amountCents ?? null);
	let date = $state(start.date ?? "");
	let name = $state(start.name ?? "");
	let email = $state(start.email ?? "");
	let iban = $state(start.iban ?? "");
	let consent = $state(false);
	let chosen = $state<ChosenFile | null>(untrack(() => proof));

	/** Every field in the form's order: its control's id, its label, and what to say when it is left empty. */
	const FIELDS: { key: ClaimField; id: string; label: string; missing: string }[] = [
		{ key: "what", id: "claim-what", label: "What you paid for", missing: "Say what you paid for." },
		{ key: "amountCents", id: "claim-amount", label: "Amount", missing: "Enter the amount on the receipt." },
		{ key: "date", id: "claim-date", label: "Date paid", missing: "Enter the date you paid." },
		{ key: "proof", id: "claim-proof", label: "Receipt", missing: "Add the receipt." },
		{ key: "name", id: "claim-name", label: "Full name", missing: "Enter your full name." },
		{ key: "email", id: "claim-email", label: "Email", missing: "Enter your email address." },
		{ key: "iban", id: "claim-iban", label: "IBAN", missing: "Enter the IBAN of your account." },
		{ key: "consent", id: "claim-consent", label: "Confirmation", missing: "Confirm that you paid this yourself." },
	];
	const label = (key: ClaimField) => FIELDS.find((f) => f.key === key)!.label;

	const empty = $derived<Record<ClaimField, boolean>>({
		what: !what.trim(),
		amountCents: amountCents === null,
		date: !date,
		proof: !chosen,
		name: !name.trim(),
		email: !email.trim(),
		iban: !iban.trim(),
		consent: !consent,
	});

	// The submit is ready from the start. Pressed with something missing, the
	// form answers the way the server would: a summary on top, and each empty
	// field says what it needs until it is filled.
	let asked = $state.raw<readonly ClaimField[]>([]);
	let attempt = $state(0);
	const errors = $derived<Partial<Record<ClaimField, string>>>({
		...refused?.errors,
		...Object.fromEntries(FIELDS.filter((f) => asked.includes(f.key) && empty[f.key]).map((f) => [f.key, f.missing])),
	});

	function submit(event: SubmitEvent) {
		const gaps = FIELDS.filter((f) => empty[f.key]);
		if (gaps.length) {
			event.preventDefault();
			asked = gaps.map((f) => f.key);
			attempt += 1;
			return;
		}
		onsubmit?.(event);
	}
	const summary = $derived(
		FIELDS.filter((f) => errors[f.key]).map((f) => ({ key: f.key, label: f.label, message: errors[f.key]!, target: f.id })),
	);

	let announcer: CopyAnnouncer | undefined = $state();

	const when = (value: string) => formatInstant(value, { locale: aurora.locale, timeZone: aurora.timeZone, hourCycle: aurora.hourCycle, dateStyle: "long" });
	const money = (cents: number) => formatMoney(cents, "auto", { locale: aurora.locale, currency: aurora.currency });
	const masked = (value: string) => `${value.slice(0, 4)} •••• ${value.slice(-4)}`;

	const facts = $derived<FactRow[]>(
		received
			? [
					{ label: label("what"), value: received.values.what },
					{ label: label("amountCents"), value: money(received.values.amountCents ?? 0), variant: "amount" },
					{ label: label("date"), value: when(received.values.date), variant: "date" },
					{ label: label("proof"), value: received.proofName },
					{ label: "Paid to", value: masked(received.values.iban), variant: "iban" },
				]
			: [],
	);
</script>

{#snippet steps(done: boolean)}
	<Timeline>
		<TimelineItem tone={done ? "success" : "neutral"} size="sm">
			<p class="text-body font-medium text-ink-900">{done ? "We have your claim" : "You send the claim"}</p>
			<p class="text-meta text-ink-500">{done && received ? when(received.receivedAt) : "You get a reference by email straight away."}</p>
		</TimelineItem>
		<TimelineItem tone={done ? "open" : "neutral"} size="sm">
			<p class="text-body font-medium text-ink-900">We check it</p>
			<p class="text-meta text-ink-500">Usually within two working days. We write to you if anything is unclear.</p>
		</TimelineItem>
		<TimelineItem size="sm">
			<p class="text-body font-medium text-ink-900">We pay you back</p>
			<p class="text-meta text-ink-500">By bank transfer, within {payoutDays} working days of your claim.</p>
		</TimelineItem>
	</Timeline>
{/snippet}

<div class="@container">
	{#if received}
		<CopyAnnouncer bind:this={announcer} />
		<div class="mx-auto flex max-w-xl flex-col gap-section">
			<header class="flex flex-col gap-stack">
				<CircleCheck class="size-10 text-severity-success" aria-hidden="true" />
				<div class="flex flex-col gap-stack-tight">
					<h1 class="text-display font-semibold text-balance text-ink-900">We have your claim</h1>
					<p class="text-lead text-pretty text-ink-700">
						Thank you, {received.values.name.split(" ")[0]}. A copy is on its way to {received.values.email}.
					</p>
				</div>
				<div class="flex flex-col gap-stack-tight">
					<p class="text-meta text-ink-500" id="claim-reference-label">Your reference</p>
					<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
						<p class="text-figure-s font-semibold text-id text-ink-900" aria-labelledby="claim-reference-label">{received.reference}</p>
						<CopyField display="icon" label="Reference" value={received.reference} field="reference" onCopied={(text) => announcer?.announce(text)} />
					</div>
				</div>
			</header>

			<section class="flex flex-col gap-stack" aria-labelledby="claim-next">
				<h2 id="claim-next" class="text-title-s font-semibold text-ink-900">What happens next</h2>
				{@render steps(true)}
			</section>

			<section class="flex flex-col gap-stack" aria-labelledby="claim-sent">
				<h2 id="claim-sent" class="text-title-s font-semibold text-ink-900">What you sent</h2>
				<FactsTable rows={facts} />
			</section>

			<div class="flex flex-wrap items-center gap-x-6 gap-y-3">
				<Button variant="secondary" href="?">Claim another expense</Button>
				{#if statusHref}
					<DrillLink href={statusHref(received.reference)}>Check the status</DrillLink>
				{/if}
			</div>
		</div>
	{:else}
		<div class="grid gap-x-16 gap-y-section @4xl:grid-cols-[minmax(0,34rem)_minmax(0,20rem)] @4xl:justify-between">
			<div class="flex min-w-0 flex-col gap-section">
				<header class="flex flex-col gap-stack-tight">
					<h1 class="text-display font-semibold text-balance text-ink-900">Claim an expense</h1>
					{#if !closed}
						<p class="text-lead text-pretty text-ink-700">
							Paid for something on our behalf? Tell us what it was and add the receipt. We check it and pay you back within {payoutDays} working days.
						</p>
					{/if}
				</header>

				{#if closed}
					<EmptyState headingLevel={2} title={closed.title} description={closed.description}>
						{#snippet action()}<Button variant="secondary" href="mailto:{contact}">Write to us</Button>{/snippet}
					</EmptyState>
				{:else}
					<form method="POST" enctype="multipart/form-data" novalidate class="flex flex-col gap-section" onsubmit={submit}>
						{#if offline}
							<Callout tone="warn" title="You are offline" subtitle="Keep filling in the form. What you enter stays on this device, and you can send it once you are back online.">
								{#snippet icon()}<WifiOff />{/snippet}
							</Callout>
						{/if}
						{#if summary.length}
							<!-- Mounted anew for each refused attempt, so it takes focus each time. -->
							{#key attempt}<ErrorSummary items={summary} focusOnMount />{/key}
						{/if}

						<!-- Section fieldsets keep their own distance from each other inside a `stack` column. -->
						<div class="flex flex-col gap-stack">
						<Fieldset.Root variant="section">
							<Fieldset.Legend>The expense</Fieldset.Legend>
							<Field.Root for="claim-what" name="what" required error={errors.what}>
								<Field.Label>What did you pay for?</Field.Label>
								<Input bind:value={what} placeholder="Paint for the open day" autocomplete="off" />
							</Field.Root>
							<HeroPair class="gap-y-4">
								<FieldGroup label={label("amountCents")} for="claim-amount" required error={errors.amountCents} hint="The total on the receipt.">
									{#snippet children({ describedBy, invalid })}
										<MoneyField id="claim-amount" name="amountCents" size="hero" required bind:cents={amountCents} {describedBy} {invalid} />
									{/snippet}
								</FieldGroup>
								<FieldGroup label={label("date")} for="claim-date" required error={errors.date}>
									{#snippet children({ describedBy, invalid })}
										<DateField id="claim-date" name="date" size="hero" required bind:value={date} quick={["heute", "gestern"]} direction="past" aria-describedby={describedBy} aria-invalid={invalid} />
									{/snippet}
								</FieldGroup>
							</HeroPair>
							<ProofField id="claim-proof" label={label("proof")} required bind:chosen error={errors.proof} hint="A photo or a PDF, up to 10 MB." />
						</Fieldset.Root>

						<Fieldset.Root variant="section" description="So we know who to pay and where to reach you.">
							<Fieldset.Legend>Your details</Fieldset.Legend>
							<Field.Root for="claim-name" name="name" required error={errors.name}>
								<Field.Label>{label("name")}</Field.Label>
								<Input bind:value={name} autocomplete="name" />
							</Field.Root>
							<FieldGroup label={label("email")} for="claim-email" required error={errors.email} hint="We send the confirmation here.">
								{#snippet children({ describedBy, invalid })}
									<EmailField id="claim-email" name="email" required bind:value={email} {describedBy} {invalid} />
								{/snippet}
							</FieldGroup>
							<FieldGroup label={label("iban")} for="claim-iban" required error={errors.iban} hint="The account we pay the money into.">
								{#snippet children({ describedBy, invalid })}
									<IbanField id="claim-iban" name="iban" required bind:value={iban} {describedBy} {invalid} />
								{/snippet}
							</FieldGroup>
						</Fieldset.Root>
						</div>

						<div>
						<div class="flex flex-col gap-stack">
							<Field.Root for="claim-consent" error={errors.consent}>
								<CheckboxRow id="claim-consent" name="consent" required bind:checked={consent} invalid={!!errors.consent} label="I paid this myself and the receipt is genuine." />
							</Field.Root>
							<p class="text-meta text-pretty text-ink-500">
								We use these details only to handle this claim. <a class="font-medium text-ink-700 underline underline-offset-2" href={privacyHref}>Privacy notice</a>
							</p>
						</div>
							<FormFooter
								{submitting}
								submitLabel="Send claim"
								nonFieldError={refused?.message ? { severity: "critical", message: refused.message } : undefined}
							/>
						</div>
					</form>
				{/if}
			</div>

			<aside class="hidden flex-col gap-stack-loose @4xl:pt-2 {closed ? '' : '@4xl:flex'}" aria-labelledby="claim-steps">
				<div class="flex flex-col gap-stack">
					<h2 id="claim-steps" class="text-title-s font-semibold text-ink-900">What happens next</h2>
					{@render steps(false)}
				</div>
				<p class="text-meta text-ink-500">
					Questions? Write to <a class="font-medium text-ink-700 underline underline-offset-2" href="mailto:{contact}">{contact}</a>
				</p>
			</aside>
		</div>
	{/if}
</div>
