<script lang="ts">
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import { Callout } from "@aurora/svelte/callout";
	import { DateField } from "@aurora/svelte/date-field";
	import { EmailField } from "@aurora/svelte/email-field";
	import * as Field from "@aurora/svelte/field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { FormFooter } from "@aurora/svelte/form-footer";
	import { Input } from "@aurora/svelte/input";
	import { Select } from "@aurora/svelte/select";
	import { Textarea } from "@aurora/svelte/textarea";
	import { TOOLS } from "$lib/loans";
	import type { PageProps } from "./$types";

	let { form }: PageProps = $props();
	const errors = $derived(form && "errors" in form ? form.errors : undefined);
	const saved = $derived(form && "saved" in form ? form.saved : undefined);

	// What was typed comes back when the server refuses it without JavaScript.
	const sent = untrack(() => (form && "values" in form ? form.values : undefined));
	let borrower = $state(sent?.borrower ?? "");
	let email = $state(sent?.email ?? "");
	let tool = $state(sent?.tool ?? "");
	let due = $state(sent?.due ?? "");
	let note = $state(sent?.note ?? "");
	let submitting = $state(false);

	const missing = $derived(
		[!borrower && "Borrower", !email && "Email", !tool && "Tool", !due && "Due"].filter((x): x is string => !!x),
	);
</script>

<svelte:head><title>New loan · Toolshed</title></svelte:head>

<main class="mx-auto max-w-2xl px-4 py-6">
	<h1 class="text-title">New loan</h1>
	{#if saved}
		<div class="mt-4"><Callout tone="success" role="status" title="The loan for {saved} is stored." /></div>
	{/if}
	<form
		method="POST"
		class="mt-4 grid gap-4"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update();
				submitting = false;
			};
		}}
	>
		<Field.Root name="borrower" required error={errors?.borrower} errorKey={form}>
			<Field.Label>Borrower</Field.Label>
			<Input bind:value={borrower} data-missing={!borrower} />
		</Field.Root>
		<FieldGroup label="Email" for="loan-email" required error={errors?.email} errorKey={form}>
			{#snippet children({ describedBy, invalid })}
				<EmailField id="loan-email" name="email" required bind:value={email} {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>
		<Field.Root name="tool" required error={errors?.tool} errorKey={form}>
			<Field.Label>Tool</Field.Label>
			<Select bind:value={tool} data-missing={!tool}>
				<option value="">Choose a tool</option>
				{#each TOOLS as name (name)}<option value={name}>{name}</option>{/each}
			</Select>
		</Field.Root>
		<FieldGroup label="Due" for="loan-due" required error={errors?.due} errorKey={form}>
			{#snippet children({ describedBy, invalid })}
				<DateField
					id="loan-due"
					name="due"
					required
					bind:value={due}
					plausible="future"
					aria-describedby={describedBy}
					aria-invalid={invalid}
				/>
			{/snippet}
		</FieldGroup>
		<Field.Root name="note" optional error={errors?.note}>
			<Field.Label>Note</Field.Label>
			<Textarea bind:value={note} />
		</Field.Root>
		<FormFooter {missing} {submitting} submitLabel="Store the loan" />
	</form>
</main>
