<!--
	The public page where a member without an account reports a broken tool, and
	leaves with a reference. `form` is the form action's answer.
-->
<script lang="ts" module>
	import type { ChosenFile } from "./ProofField.svelte";

	/** What the form posts, and what a refused post hands back so nothing is typed twice. */
	export type ReportValues = {
		tool: string;
		/** ISO date, `YYYY-MM-DD`. */
		date: string;
		/** Whole cents. */
		cost: number | null;
		email: string;
	};

	export type ReportField = keyof ReportValues | "photo";

	/** The form action's answer. */
	export type ReportResult =
		| {
				ok: false;
				/** A refusal that belongs to no single field. */
				message?: string;
				errors: Partial<Record<ReportField, string>>;
				values: Partial<ReportValues>;
		  }
		| {
				ok: true;
				reference: string;
				values: ReportValues;
				photoName: string;
		  };
</script>

<script lang="ts">
	import { tick, untrack } from "svelte";
	import { Button } from "@aurora/svelte/button";
	import { CopyAnnouncer, CopyField } from "@aurora/svelte/copy-field";
	import { DateField } from "@aurora/svelte/date-field";
	import { EmailField } from "@aurora/svelte/email-field";
	import { FactsTable, type FactRow } from "@aurora/svelte/facts-table";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { ErrorSummary } from "@aurora/svelte/field-messages";
	import * as Fieldset from "@aurora/svelte/fieldset";
	import { FormFooter } from "@aurora/svelte/form-footer";
	import { formatMoney } from "@aurora/svelte/money-display";
	import { MoneyField } from "@aurora/svelte/money-field";
	import { smartSubmitGuard } from "@aurora/svelte/smart-field";
	import { Select } from "@aurora/svelte/select";
	import { useAurora } from "@aurora/svelte/context";
	import { formatInstant } from "@aurora/svelte/date";
	import { TOOLS } from "$lib/loans";
	import CircleCheck from "@lucide/svelte/icons/circle-check";
	import ProofField from "./ProofField.svelte";

	let {
		form = null,
	}: {
		/** The form action's answer; `null` before the first post. */
		form?: ReportResult | null;
	} = $props();

	const aurora = useAurora();
	const refused = $derived(form && !form.ok ? form : null);
	const received = $derived(form?.ok ? form : null);

	// The fields start from what a refused post hands back.
	const start = untrack(() => ({ ...refused?.values }));
	let tool = $state(start.tool ?? "");
	let date = $state(start.date ?? "");
	let cost = $state<number | null>(start.cost ?? null);
	let email = $state(start.email ?? "");
	let chosen = $state<ChosenFile | null>(null);

	/** Every field in the form's order: its control's id and its label. */
	const FIELDS: { key: ReportField; id: string; label: string }[] = [
		{ key: "tool", id: "report-tool", label: "Tool" },
		{ key: "date", id: "report-date", label: "The day it broke" },
		{ key: "cost", id: "report-cost", label: "What a repair would cost" },
		{ key: "photo", id: "report-photo", label: "Photo" },
		{ key: "email", id: "report-email", label: "Email" },
	];
	const label = (key: ReportField) => FIELDS.find((f) => f.key === key)!.label;

	// A press with something missing is answered by the fields; the guard cannot
	// speak for the photo, so the screen does, on the same press.
	let formEl: HTMLFormElement | undefined = $state();
	let pressed = $state(false);
	$effect(() => {
		if (!formEl) return;
		return smartSubmitGuard(formEl).subscribe(() => (pressed = true));
	});
	const errors = $derived<Partial<Record<ReportField, string>>>({ ...refused?.errors });
	// The photo's own sentence while there is none. A page that comes back
	// refused cannot bring the file with it: say so at once, not on the next press.
	const photoMissing = $derived(chosen ? undefined : refused ? "Add the photo again." : pressed ? "Add a photo." : undefined);

	function submit(event: SubmitEvent) {
		pressed = true;
		if (chosen) return;
		event.preventDefault();
		// The sentence first, then focus: the control is then read with it.
		void tick().then(() => document.getElementById("report-photo")?.focus());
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
	const facts = $derived<FactRow[]>(
		received
			? [
					{ label: label("tool"), value: received.values.tool },
					{ label: label("date"), value: when(received.values.date), variant: "date" },
					{ label: label("cost"), value: money(received.values.cost ?? 0), variant: "amount" },
					{ label: label("photo"), value: received.photoName },
				]
			: [],
	);
</script>

<div class="mx-auto w-full max-w-[34rem] px-gutter py-section">
	{#if received}
		<CopyAnnouncer bind:this={announcer} />
		<div class="flex flex-col gap-section">
			<header class="flex flex-col gap-stack">
				<CircleCheck class="size-10 text-severity-success" aria-hidden="true" />
				<div class="flex flex-col gap-stack-tight">
					<h1 bind:this={arrival} tabindex="-1" class="text-display font-semibold text-balance text-ink-900">We have your report</h1>
					<p class="text-lead text-pretty text-ink-700">Thank you. Our answer goes to {received.values.email}.</p>
				</div>
				<div class="flex flex-col gap-stack-tight">
					<p class="text-meta text-ink-500">Your reference</p>
					<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
						<p class="text-figure-s font-semibold text-id text-ink-900">{received.reference}</p>
						<CopyField display="icon" label="Reference" value={received.reference} field="reference" onCopied={(text) => announcer?.announce(text)} />
					</div>
				</div>
			</header>

			<section class="flex flex-col gap-stack" aria-labelledby="report-sent">
				<h2 id="report-sent" class="text-title-s font-semibold text-ink-900">What you sent</h2>
				<FactsTable rows={facts} />
			</section>

			<!-- A full page load: the next report starts from an empty form and an empty file input. -->
			<div><Button variant="secondary" href="?" data-sveltekit-reload>Report another tool</Button></div>
		</div>
	{:else}
		<div class="flex flex-col gap-stack-loose">
			<header class="flex flex-col gap-stack-tight">
				<h1 class="text-display font-semibold text-balance text-ink-900">Report a broken tool</h1>
				<p class="text-lead text-pretty text-ink-700">Something broke while you had it? Tell us which tool and add a photo. We answer by email.</p>
			</header>

			<form bind:this={formEl} method="POST" enctype="multipart/form-data" novalidate class="flex flex-col gap-stack-loose" onsubmit={submit}>
				<!-- Always mounted (it speaks for the fields), and out of the column's layout until it has something to list. -->
				<ErrorSummary class="contents" items={summary} focusOnMount announceKey={form} />
				<Fieldset.Root variant="section">
					<Fieldset.Legend>The damage</Fieldset.Legend>
					<FieldGroup label={label("tool")} for="report-tool" required error={errors.tool} errorKey={form}>
						{#snippet children({ describedBy, invalid })}
							<Select id="report-tool" name="tool" required bind:value={tool} aria-describedby={describedBy} aria-invalid={invalid}>
								<option value="">Choose a tool</option>
								{#each TOOLS as name (name)}<option value={name}>{name}</option>{/each}
							</Select>
						{/snippet}
					</FieldGroup>
					<FieldGroup label={label("date")} for="report-date" required error={errors.date} errorKey={form}>
						{#snippet children({ describedBy, invalid })}
							<DateField id="report-date" name="date" required bind:value={date} direction="past" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
					<FieldGroup label={label("cost")} for="report-cost" required error={errors.cost} errorKey={form} hint="An estimate is enough.">
						{#snippet children({ describedBy, invalid })}
							<MoneyField id="report-cost" name="cost" required bind:cents={cost} {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
					<ProofField id="report-photo" name="photo" label={label("photo")} required bind:chosen error={refused?.errors.photo} errorKey={form} missing={photoMissing} hint="Up to 10 MB." accept="image/*" chooseLabel="Add photo" />
				</Fieldset.Root>
				<Fieldset.Root variant="section" description="Where our answer goes.">
					<Fieldset.Legend>You</Fieldset.Legend>
					<FieldGroup label={label("email")} for="report-email" required error={errors.email} errorKey={form}>
						{#snippet children({ describedBy, invalid })}
							<EmailField id="report-email" name="email" required bind:value={email} {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</Fieldset.Root>
				<FormFooter submitLabel="Send report" nonFieldError={refused?.message ? { severity: "critical", message: refused.message } : undefined} />
			</form>
		</div>
	{/if}
</div>
