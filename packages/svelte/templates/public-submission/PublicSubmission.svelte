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
		/** The confirmation box. A refusal hands it back, so it is not asked for twice. */
		consent?: boolean;
	};

	export type ClaimField = keyof ClaimValues | "proof";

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
		claimWindowDays = 90,
		contact = "claims@example.org",
		privacyHref = "/privacy",
		statusHref,
		onsubmit,
	}: {
		/** The form action's answer; `null` before the first post. */
		form?: ClaimResult | null;
		/** Values to start from: a draft kept on the device, a link that prefills. */
		values?: Partial<ClaimValues>;
		/**
		 * A receipt the form already holds. Only for an enhanced form that kept the
		 * page, and with it the file input: after a full-page post the input is
		 * empty, and the receipt has to be chosen again.
		 */
		proof?: ChosenFile | null;
		/** A post is on its way. */
		submitting?: boolean;
		/** The device is offline: the form stays usable, sending waits. */
		offline?: boolean;
		/** Claims are not taken right now: the reason is the page's heading, and says when they are taken again. */
		closed?: { title: string; description: string } | null;
		/** Working days until the money is paid, as promised on the page. */
		payoutDays?: number;
		/** How many days back an expense may lie. Said under the date, so nobody meets the rule first as a refusal; `0` for no limit. */
		claimWindowDays?: number;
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
	let consent = $state(start.consent ?? false);
	let chosen = $state<ChosenFile | null>(untrack(() => proof));

	/** Every field in the form's order: its control's id and its label. */
	const FIELDS: { key: ClaimField; id: string; label: string }[] = [
		{ key: "what", id: "claim-what", label: "What you paid for" },
		{ key: "amountCents", id: "claim-amount", label: "Amount" },
		{ key: "date", id: "claim-date", label: "Expense date" },
		{ key: "proof", id: "claim-proof", label: "Receipt" },
		{ key: "name", id: "claim-name", label: "Full name" },
		{ key: "email", id: "claim-email", label: "Email" },
		{ key: "iban", id: "claim-iban", label: "IBAN" },
		{ key: "consent", id: "claim-consent", label: "Confirmation" },
	];
	const label = (key: ClaimField) => FIELDS.find((f) => f.key === key)!.label;

	// The submit is ready from the start. A press with something missing is
	// answered by the fields: the smart fields' submit guard stops it, every
	// field that is empty or malformed says so in its own line, and focus moves
	// to the first of them. What a field asks for is said in this form's words:
	// the plain inputs, the receipt and the confirmation carry them as their
	// inputs' own validity, the email field takes them as a message.
	let whatInput = $state<HTMLInputElement | null>(null);
	let nameInput = $state<HTMLInputElement | null>(null);
	let consentBox = $state<HTMLInputElement | null>(null);
	$effect(() => whatInput?.setCustomValidity(what.trim() ? "" : "Say what you paid for."));
	$effect(() => nameInput?.setCustomValidity(name.trim() ? "" : "Enter your full name."));
	$effect(() => consentBox?.setCustomValidity(consent ? "" : "Confirm that you paid this yourself."));
	let heldOffline = $state(false);
	$effect(() => {
		// Back online: the held press is over.
		if (!offline) heldOffline = false;
	});
	const errors = $derived<Partial<Record<ClaimField, string>>>(refused?.errors ?? {});

	/** Runs once every field has passed. */
	function submit(event: SubmitEvent) {
		if (offline) {
			event.preventDefault();
			heldOffline = true;
			return;
		}
		onsubmit?.(event);
	}

	// The summary is the server's answer: it lists what a refused post names.
	const summary = $derived(
		FIELDS.filter((f) => refused?.errors[f.key]).map((f) => ({ key: f.key, label: f.label, message: refused!.errors[f.key]!, target: f.id })),
	);

	let announcer: CopyAnnouncer | undefined = $state();

	// The confirmation takes the form's place: its heading takes focus, so the
	// page scrolls to it and a screen reader starts there.
	let arrival: HTMLElement | undefined = $state();
	$effect(() => {
		if (received) arrival?.focus();
	});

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
					{ label: "We pay into", value: masked(received.values.iban), variant: "iban" },
				]
			: [],
	);
</script>

<!-- Before sending the steps are numbered: empty rings beside a form read as radio buttons. Afterwards they show how far the claim is. -->
{#snippet one()}{@render number(1)}{/snippet}
{#snippet two()}{@render number(2)}{/snippet}
{#snippet three()}{@render number(3)}{/snippet}
{#snippet number(n: number)}
	<span class="grid h-[1lh] shrink-0 place-items-center text-body">
		<span class="grid size-5 place-items-center rounded-full bg-muted text-micro font-semibold text-ink-700 tabular-nums">{n}</span>
	</span>
{/snippet}

{#snippet steps(done: boolean)}
	<Timeline>
		<TimelineItem tone={done ? "success" : "neutral"} size="sm" dot={done ? undefined : one}>
			<p class="text-body font-medium text-ink-900">{done ? "We have your claim" : "You send the claim"}</p>
			<p class="text-meta text-ink-500">{done && received ? when(received.receivedAt) : "You get a confirmation by email straight away."}</p>
		</TimelineItem>
		<TimelineItem tone={done ? "open" : "neutral"} size="sm" dot={done ? undefined : two}>
			<p class="text-body font-medium text-ink-900">We check it</p>
			<p class="text-meta text-ink-500">Usually within two working days. We write to you if anything is unclear.</p>
		</TimelineItem>
		<TimelineItem size="sm" dot={done ? undefined : three}>
			<p class="text-body font-medium text-ink-900">We pay you back</p>
			<p class="text-meta text-ink-500">By bank transfer, within {payoutDays} working days of your claim.</p>
		</TimelineItem>
	</Timeline>
{/snippet}

{#snippet questions()}
	<p class="text-meta text-ink-500">
		Questions? Write to <a class="font-medium text-ink-700 underline underline-offset-2" href="mailto:{contact}">{contact}</a>
	</p>
{/snippet}

<!-- The form with its aside from 56rem; one column of 34rem, in the middle, where it stands alone. The confirmation keeps the first and gives the second more room, for what was sent. -->
<div class="@container">
	{#if received}
		<CopyAnnouncer bind:this={announcer} />
		<div class="mx-auto grid max-w-[34rem] gap-x-16 gap-y-section @4xl:mx-0 @4xl:max-w-none @4xl:grid-cols-[minmax(0,34rem)_minmax(0,24rem)] @4xl:grid-rows-[auto_auto_1fr] @4xl:justify-between">
			<header class="flex min-w-0 flex-col gap-stack">
				<CircleCheck class="size-10 text-severity-success" aria-hidden="true" />
				<div class="flex flex-col gap-stack-tight">
					<h1 bind:this={arrival} tabindex="-1" class="text-display font-semibold text-balance text-ink-900">We have your claim</h1>
					<p class="text-lead text-pretty text-ink-700">
						Thank you, {received.values.name.split(" ")[0]}. The confirmation is on its way to {received.values.email}.
					</p>
				</div>
				<div class="flex flex-col gap-stack-tight">
					<p class="text-meta text-ink-500">Your reference</p>
					<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
						<p class="text-figure-s font-semibold text-id text-ink-900">{received.reference}</p>
						<CopyField display="icon" label="Reference" value={received.reference} field="reference" onCopied={(text) => announcer?.announce(text)} />
					</div>
				</div>
			</header>

			<section class="flex min-w-0 flex-col gap-stack" aria-labelledby="claim-next">
				<h2 id="claim-next" class="text-title-s font-semibold text-ink-900">What happens next</h2>
				{@render steps(true)}
			</section>

			<section class="flex min-w-0 flex-col gap-stack @4xl:col-start-2 @4xl:row-span-3 @4xl:row-start-1 @4xl:pt-2" aria-labelledby="claim-sent">
				<h2 id="claim-sent" class="text-title-s font-semibold text-ink-900">What you sent</h2>
				<FactsTable rows={facts} />
			</section>

			<div class="flex flex-col gap-stack-loose">
			<div class="flex flex-wrap items-center gap-x-6 gap-y-3">
				<!-- A full page load, also under a client router: the next claim starts from an empty form and an empty file input. -->
				<Button variant="secondary" href="?" data-sveltekit-reload>Claim another expense</Button>
				{#if statusHref}
					<DrillLink href={statusHref(received.reference)}>Check the status</DrillLink>
				{/if}
			</div>
			{@render questions()}
			</div>
		</div>
	{:else if closed}
		<!-- A shut door, said plainly: the reason is the heading, and it says when the door opens again. -->
		<div class="mx-auto flex max-w-[34rem] flex-col gap-stack-loose">
			<header class="flex flex-col gap-stack-tight">
				<h1 class="text-display font-semibold text-balance text-ink-900">{closed.title}</h1>
				<p class="text-lead text-pretty text-ink-700">{closed.description}</p>
			</header>
			<div><Button variant="secondary" href="mailto:{contact}">Write to us</Button></div>
		</div>
	{:else}
		<div class="grid gap-x-16 gap-y-section @4xl:grid-cols-[minmax(0,34rem)_minmax(0,20rem)] @4xl:justify-between">
			<div class="mx-auto flex w-full max-w-[34rem] min-w-0 flex-col gap-stack-loose @4xl:mx-0 @4xl:gap-section">
				<header class="flex flex-col gap-stack-tight">
					<h1 class="text-display font-semibold text-balance text-ink-900">Claim an expense</h1>
					<p class="text-lead text-pretty text-ink-700">
						Paid for something on our behalf? Tell us what it was and add the receipt. We check it and pay you back within {payoutDays} working days.
					</p>
				</header>

					<form method="POST" enctype="multipart/form-data" novalidate class="flex flex-col gap-stack-loose" onsubmit={submit}>
						{#if offline}
							<Callout tone="warn" title="You are offline" subtitle="Keep filling in the form: nothing is lost while this page stays open. You can send it once you are back online.">
								{#snippet icon()}<WifiOff />{/snippet}
							</Callout>
						{/if}
						<ErrorSummary items={summary} focusOnMount announceKey={form} />

						<!-- The fields, then what the person confirms and sends: one group, a step apart. -->
						<div class="flex flex-col gap-stack-loose">
						<!-- Section fieldsets keep their own distance from each other inside a `stack` column. -->
						<div class="flex flex-col gap-stack">
						<Fieldset.Root variant="section">
							<Fieldset.Legend>The expense</Fieldset.Legend>
							<!-- Plain fields stand in Field.Root: what the server said about one steps back as soon as it is edited. -->
							<Field.Root for="claim-what" name="what" required error={errors.what} errorKey={form}>
								<Field.Label>What did you pay for?</Field.Label>
								<Input bind:ref={whatInput} bind:value={what} placeholder="Paint for the open day" autocomplete="off" />
							</Field.Root>
							<HeroPair class="gap-y-4">
								<FieldGroup label={label("amountCents")} for="claim-amount" required error={errors.amountCents} errorKey={form} hint="The total on the receipt.">
									{#snippet children({ describedBy, invalid })}
										<MoneyField id="claim-amount" name="amountCents" size="hero" required bind:cents={amountCents} {describedBy} {invalid} />
									{/snippet}
								</FieldGroup>
								<FieldGroup label={label("date")} for="claim-date" required error={errors.date} errorKey={form} hint={claimWindowDays ? `Within the last ${claimWindowDays} days.` : undefined}>
									{#snippet children({ describedBy, invalid })}
										<DateField id="claim-date" name="date" size="hero" required bind:value={date} quick={["heute", "gestern"]} direction="past" aria-describedby={describedBy} aria-invalid={invalid} />
									{/snippet}
								</FieldGroup>
							</HeroPair>
							<ProofField id="claim-proof" label={label("proof")} required bind:chosen error={refused?.errors.proof} errorKey={form} missing={refused ? "Add the receipt again." : undefined} hint="A photo or a PDF, up to 10 MB." />
						</Fieldset.Root>

						<Fieldset.Root variant="section" description="Who we pay, and where the confirmation goes.">
							<Fieldset.Legend>Your details</Fieldset.Legend>
							<Field.Root for="claim-name" name="name" required error={errors.name} errorKey={form}>
								<Field.Label>{label("name")}</Field.Label>
								<Input bind:ref={nameInput} bind:value={name} autocomplete="name" />
							</Field.Root>
							<FieldGroup label={label("email")} for="claim-email" required error={errors.email} errorKey={form}>
								{#snippet children({ describedBy, invalid })}
									<EmailField id="claim-email" name="email" required bind:value={email} smartMessages={{ required: "Enter your email address." }} {describedBy} {invalid} />
								{/snippet}
							</FieldGroup>
							<FieldGroup label={label("iban")} for="claim-iban" required error={errors.iban} errorKey={form}>
								{#snippet children({ describedBy, invalid })}
									<IbanField id="claim-iban" name="iban" required bind:value={iban} {describedBy} {invalid} />
								{/snippet}
							</FieldGroup>
						</Fieldset.Root>
						</div>

						<div>
						<div class="flex flex-col gap-stack">
							<Field.Root for="claim-consent" error={errors.consent} errorKey={form}>
								<!-- What a press says while it is not ticked stands in the script, on the input's validity. -->
								<CheckboxRow bind:ref={consentBox} id="claim-consent" name="consent" required bind:checked={consent} label="I paid this myself and the receipt is genuine." />
							</Field.Root>
							<p class="text-meta text-pretty text-ink-500">
								We use these details only to handle this claim. <a class="font-medium text-ink-700 underline underline-offset-2" href={privacyHref}>Privacy notice</a>
							</p>
						</div>
							<FormFooter
								{submitting}
								submitLabel="Send claim"
								messages={{ submitting: "Sending…" }}
								nonFieldError={offline && heldOffline
									? { severity: "warn", message: "You are offline. Send the claim once you are back online." }
									: refused?.message
										? { severity: "critical", message: refused.message }
										: undefined}
							/>
						</div>
						<!-- Beside the form from 56rem (the aside); under it on a phone, where the aside is not shown. -->
						<div class="@4xl:hidden">{@render questions()}</div>
						</div>
					</form>
			</div>

			<aside class="hidden flex-col gap-stack-loose @4xl:flex @4xl:pt-2" aria-labelledby="claim-steps">
				<div class="flex flex-col gap-stack">
					<h2 id="claim-steps" class="text-title-s font-semibold text-ink-900">What happens next</h2>
					{@render steps(false)}
				</div>
				{@render questions()}
			</aside>
		</div>
	{/if}
</div>
