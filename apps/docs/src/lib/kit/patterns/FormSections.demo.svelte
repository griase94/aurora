<script lang="ts">
	// The long form of the pattern page: named sections, one pitch, two right edges (half and
	// whole), and a footer that stays in reach. The fields are the ones for their values.
	import { Button } from "@aurora/svelte/button";
	import { CheckboxRow } from "@aurora/svelte/checkbox";
	import { DateField } from "@aurora/svelte/date-field";
	import { EmailField } from "@aurora/svelte/email-field";
	import * as Field from "@aurora/svelte/field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { ErrorSummary } from "@aurora/svelte/field-messages";
	import * as Fieldset from "@aurora/svelte/fieldset";
	import { FormFooter } from "@aurora/svelte/form-footer";
	import { IbanField } from "@aurora/svelte/iban-field";
	import { Input } from "@aurora/svelte/input";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { PostcodeCity } from "@aurora/svelte/postcode-city";
	import { RadioGroup } from "@aurora/svelte/radio-group";
	import { smartSubmitGuard, type SmartGuardGap } from "@aurora/svelte/smart-field";

	const uid = $props.id();
	const id = (name: string) => `${uid}-${name}`;

	let first = $state("Marlene");
	let last = $state("Haberl");
	let born = $state("");
	let email = $state("marlene.haberl@example.org");
	let phone = $state("");
	let street = $state("Lindwurmstraße 12");
	let postcode = $state("80337");
	let city = $state("München");
	let kind = $state("ordentlich");
	let since = $state("2026-10-01");
	let iban = $state("");
	let debit = $state(false);

	const KINDS = [
		{ value: "ordentlich", label: "Ordentlich", description: "60 € im Jahr, mit Stimmrecht." },
		{ value: "foerder", label: "Fördernd", description: "Ab 30 € im Jahr, ohne Stimmrecht." },
		{ value: "jugend", label: "Jugend", description: "Bis 27 Jahre, 20 € im Jahr." },
	];

	const missing = $derived(
		[
			{ open: !first, label: "Vorname", target: id("first") },
			{ open: !last, label: "Nachname", target: id("last") },
			{ open: !email, label: "E-Mail", target: id("email") },
			{ open: !street, label: "Straße", target: id("street") },
			{ open: !postcode, label: "PLZ", target: id("home-postcode") },
			{ open: !city, label: "Ort", target: id("home-city") },
			{ open: !since, label: "Eintritt", target: id("since") },
			{ open: !iban, label: "IBAN", target: id("iban") },
			{ open: !debit, label: "Lastschrift", target: id("debit") },
		].filter((gap) => gap.open),
	);

	// After a refused press: what the press left open, as links above the first section. A long form is
	// where a gap lies off the screen.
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
		void missing;
		const asked = new Set(refused.map((gap) => gap.key));
		open = form && asked.size > 0 ? smartSubmitGuard(form).gaps().filter((gap) => asked.has(gap.key)) : [];
	});
</script>

{#snippet cancel()}<Button type="button" variant="outline" size="cta">Abbrechen</Button>{/snippet}

<PageShell width="form">
	<PageHeader title="Neues Mitglied" back={{ href: "#mitglieder", label: "Mitglieder" }} />
	<form bind:this={form} class="flex flex-col gap-stack" onsubmit={(e) => e.preventDefault()}>
		<ErrorSummary items={open} announceKey={refused} />
		<Fieldset.Root variant="section">
			<Fieldset.Legend>Person</Fieldset.Legend>
			<!-- A row of fields is part of the form's one pitch: `form-rows` keeps it where the row stacks. -->
			<div class="form-rows grid gap-x-4 sm:grid-cols-2">
				<Field.Root for={id("first")} name="first" required>
					<Field.Label>Vorname</Field.Label>
					<Input bind:value={first} autocomplete="given-name" />
				</Field.Root>
				<Field.Root for={id("last")} name="last" required>
					<Field.Label>Nachname</Field.Label>
					<Input bind:value={last} autocomplete="family-name" />
				</Field.Root>
				<FieldGroup label="Geburtsdatum" for={id("born")} optional hint="Nur für den Jugendbeitrag.">
					{#snippet children({ describedBy })}
						<DateField id={id("born")} name="born" bind:value={born} plausible="past" direction="past" aria-describedby={describedBy} />
					{/snippet}
				</FieldGroup>
			</div>
		</Fieldset.Root>

		<Fieldset.Root variant="section">
			<Fieldset.Legend>Kontakt</Fieldset.Legend>
			<div class="form-rows grid gap-x-4 sm:grid-cols-2">
				<FieldGroup label="E-Mail" for={id("email")} required>
					{#snippet children({ describedBy, invalid })}
						<EmailField id={id("email")} name="email" required bind:value={email} seededCheck={false} {describedBy} {invalid} />
					{/snippet}
				</FieldGroup>
				<Field.Root for={id("phone")} name="phone" optional>
					<Field.Label>Telefon</Field.Label>
					<Input type="tel" bind:value={phone} autocomplete="tel" />
				</Field.Root>
			</div>
			<Field.Root for={id("street")} name="street" required>
				<Field.Label>Straße und Hausnummer</Field.Label>
				<Input bind:value={street} autocomplete="street-address" />
			</Field.Root>
			<PostcodeCity idPrefix={id("home")} required bind:postcode bind:city postcodeName="postcode" cityName="city" seededCheck={false} />
		</Fieldset.Root>

		<Fieldset.Root variant="section">
			<Fieldset.Legend>Beitrag</Fieldset.Legend>
			<Field.Root for={id("kind")} name="kind">
				<Field.Label>Mitgliedsart</Field.Label>
				<RadioGroup items={KINDS} bind:value={kind} layout="cards" columns={1} />
			</Field.Root>
			<div class="form-rows grid gap-x-4 sm:grid-cols-2">
				<FieldGroup label="Eintritt" for={id("since")} required>
					{#snippet children({ describedBy, invalid })}
						<DateField id={id("since")} name="since" required bind:value={since} aria-describedby={describedBy} aria-invalid={invalid} />
					{/snippet}
				</FieldGroup>
			</div>
			<FieldGroup label="IBAN" for={id("iban")} required>
				{#snippet children({ describedBy, invalid })}
					<IbanField id={id("iban")} name="iban" required bind:value={iban} {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<CheckboxRow id={id("debit")} name="debit" required bind:checked={debit} label="Der Beitrag darf von diesem Konto abgebucht werden." />
		</Fieldset.Root>

		<FormFooter sticky {missing} submitLabel="Mitglied anlegen" secondary={cancel} />
	</form>
</PageShell>
