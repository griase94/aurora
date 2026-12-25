<script lang="ts" module>
	/** Which of the optional parts the form carries. */
	export interface Parts {
		title: boolean;
		category: boolean;
		note: boolean;
	}
	export const ALL: Parts = { title: true, category: true, note: true };
	/** What the form starts with: nothing, all but the category, everything, or a refused press on Save. */
	export type Start = "empty" | "gap" | "complete" | "refused";
</script>

<script lang="ts">
	// The short form of the pattern page: one record on one screen. Everything it does (what is
	// missing, the sentence under each field, the list after a refused press) comes from the parts.
	import { onMount } from "svelte";
	import { Button } from "@aurora/svelte/button";
	import { DateField } from "@aurora/svelte/date-field";
	import * as Field from "@aurora/svelte/field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { ErrorSummary } from "@aurora/svelte/field-messages";
	import { FormFooter } from "@aurora/svelte/form-footer";
	import { HeroPair } from "@aurora/svelte/hero-field";
	import { Input } from "@aurora/svelte/input";
	import { MoneyField } from "@aurora/svelte/money-field";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { Select } from "@aurora/svelte/select";
	import { smartSubmitGuard, type SmartGuardGap } from "@aurora/svelte/smart-field";
	import { Textarea } from "@aurora/svelte/textarea";
	import { AUSGABEN_KATEGORIEN } from "../fixtures/verein.js";

	let {
		parts = ALL,
		start = "empty",
		sticky = false,
		headingLevel = 1,
	}: {
		parts?: Parts;
		start?: Start;
		sticky?: boolean;
		/** 2 where the form stands in the middle of a Handbook page. */
		headingLevel?: 1 | 2;
	} = $props();

	const uid = $props.id();
	const id = (name: string) => `${uid}-${name}`;

	// svelte-ignore state_referenced_locally
	const filled = start === "gap" || start === "complete";
	let cents = $state<number | null>(filled ? 4280 : null);
	let date = $state(filled ? "2026-10-14" : "");
	let title = $state(filled ? "Saatgut Frühjahrsbeet" : "");
	// svelte-ignore state_referenced_locally
	let category = $state(start === "complete" ? AUSGABEN_KATEGORIEN[0]!.name : "");
	let note = $state("");

	/** What is still open, in the form's order; each gap leads to its field. */
	const missing = $derived(
		[
			{ open: cents === null, label: "Betrag", target: id("amount") },
			{ open: !date, label: "Datum", target: id("date") },
			{ open: parts.title && !title, label: "Bezeichnung", target: id("title") },
			{ open: parts.category && !category, label: "Kategorie", target: id("category") },
		].filter((gap) => gap.open),
	);

	// After a refused press the fields' guard has the gaps with their sentences: the list at the
	// top shows those the press left open, and a row goes once its field is filled.
	let form = $state<HTMLFormElement>();
	let refused = $state.raw<SmartGuardGap[]>([]);
	let open = $state.raw<SmartGuardGap[]>([]);
	$effect(() => {
		if (!form) return;
		const guard = smartSubmitGuard(form);
		return guard.subscribe((outcome) => {
			if (outcome !== "lapsed") refused = guard.gaps();
		});
	});
	$effect(() => {
		void [title, category];
		const asked = new Set(refused.map((gap) => gap.key));
		open = form && asked.size > 0 ? smartSubmitGuard(form).gaps().filter((gap) => asked.has(gap.key)) : [];
	});
	// The page shows the refused form without a press: the footer's own word for one, which moves no focus.
	onMount(() => {
		if (start === "refused") form?.dispatchEvent(new CustomEvent("formrefuse"));
	});
</script>

{#snippet cancel()}<Button type="button" variant="outline" size="cta">Abbrechen</Button>{/snippet}

<PageShell width="form">
	<PageHeader title="Neue Ausgabe" {headingLevel} back={{ href: "#ausgaben", label: "Ausgaben" }} />
	<form bind:this={form} class="form-rows flex flex-col" onsubmit={(e) => e.preventDefault()}>
		<ErrorSummary items={open} announceKey={refused} />
		<HeroPair>
			<FieldGroup label="Betrag" for={id("amount")} required>
				{#snippet children({ describedBy, invalid })}
					<MoneyField id={id("amount")} name="amount" size="hero" accent="var(--type-ausgabe)" sign="minus" required bind:cents {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Datum" for={id("date")} required>
				{#snippet children({ describedBy, invalid })}
					<DateField id={id("date")} name="date" size="hero" required bind:value={date} quick={["today", "yesterday"]} aria-describedby={describedBy} aria-invalid={invalid} />
				{/snippet}
			</FieldGroup>
		</HeroPair>
		{#if parts.title}
			<Field.Root for={id("title")} name="title" required>
				<Field.Label>Bezeichnung</Field.Label>
				<Input bind:value={title} placeholder="Wofür war das Geld?" />
			</Field.Root>
		{/if}
		{#if parts.category}
			<Field.Root for={id("category")} name="category" required>
				<Field.Label>Kategorie</Field.Label>
				<Select bind:value={category}>
					<option value="" disabled>Kategorie wählen</option>
					{#each AUSGABEN_KATEGORIEN.slice(0, 5) as k (k.name)}
						<option value={k.name}>{k.name}</option>
					{/each}
				</Select>
			</Field.Root>
		{/if}
		{#if parts.note}
			<Field.Root for={id("note")} name="note" optional>
				<Field.Label>Notiz</Field.Label>
				<Textarea rows={3} bind:value={note} placeholder="Barkauf am Pflanzenmarkt" />
			</Field.Root>
		{/if}
		<FormFooter {missing} {sticky} layout="inline" submitLabel="Speichern" secondary={cancel} />
	</form>
</PageShell>
