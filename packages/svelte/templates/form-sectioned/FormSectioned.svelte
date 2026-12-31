<!--
	A record's form with many fields, in named sections: one person of an
	organisation, edited or added. The save stays in reach while the form
	scrolls, and unsaved changes are asked about before they are lost.

	The screen fetches nothing. `person` is the stored record (`null` while it
	loads, or when there is none), `problem` a load that failed, `form` the
	answer of a refused save. A save that works leaves the page: the action
	redirects. The form is a plain post. Without JavaScript the amount, the
	date and the IBAN arrive as they were typed, and the manifest says what
	the action has to read.
-->
<script lang="ts" module>
	export type PersonRole = "member" | "reviewer" | "treasurer";
	/** The countries the postcode field knows. */
	export type PersonCountry = "DE" | "AT" | "CH";

	/** What the form posts, and what a refused post hands back so nothing is typed twice. */
	export type PersonValues = {
		name: string;
		email: string;
		/** Whether status emails go to the address. */
		notify: boolean;
		phone: string;
		country: PersonCountry;
		street: string;
		postcode: string;
		city: string;
		iban: string;
		accountHolder: string;
		/** ISO date, `YYYY-MM-DD`; empty for none. */
		memberSince: string;
		role: PersonRole;
		/** Integer minor units (cents). Read for a reviewer only. */
		approvalLimitCents: number | null;
		note: string;
	};

	export type PersonField = keyof PersonValues;

	/** The stored record: its values and what tells it from another person. */
	export type PersonRecord = PersonValues & { id: string };

	/** A save the server refused. */
	export type SaveRefusal = {
		/** A refusal that belongs to no single field. */
		message?: string;
		errors?: Partial<Record<PersonField, string>>;
		/** What was posted. After a full page load the fields start from it. */
		values?: Partial<PersonValues>;
	};
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { announce } from "@aurora/svelte/a11y";
	import { Button } from "@aurora/svelte/button";
	import { CheckboxRow } from "@aurora/svelte/checkbox";
	import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";
	import { DateField } from "@aurora/svelte/date-field";
	import { EmailField } from "@aurora/svelte/email-field";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import * as Field from "@aurora/svelte/field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { ErrorSummary } from "@aurora/svelte/field-messages";
	import * as Fieldset from "@aurora/svelte/fieldset";
	import { FormFooter, STICKY_FOOTER, stickyFooter } from "@aurora/svelte/form-footer";
	import { IbanField } from "@aurora/svelte/iban-field";
	import { Input } from "@aurora/svelte/input";
	import { MoneyField } from "@aurora/svelte/money-field";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { PostcodeCity } from "@aurora/svelte/postcode-city";
	import { RadioGroup } from "@aurora/svelte/radio-group";
	import { Select } from "@aurora/svelte/select";
	import { Skeleton } from "@aurora/svelte/skeleton";
	import { Textarea } from "@aurora/svelte/textarea";

	let {
		person = null,
		create = false,
		loading = false,
		problem = null,
		form = null,
		saving = false,
		held = null,
		listHref = "/people",
		recordHref,
		action,
		onretry,
		onsubmit,
		ondirty,
		onkeep,
		ondiscard,
	}: {
		/** The stored record; `null` while it loads, and when there is none. With `create`: what a new person starts from, if anything. */
		person?: PersonRecord | Partial<PersonValues> | null;
		/** A new person: there is no record to wait for, and the form starts empty. */
		create?: boolean;
		loading?: boolean;
		/** The record could not be loaded. */
		problem?: { title: string; description: string } | null;
		/** A save the server refused; `null` otherwise. */
		form?: SaveRefusal | null;
		/** The save is on its way. */
		saving?: boolean;
		/** The address of a navigation the app held back because of unsaved changes: the screen asks, and tells the answer through `ondiscard` or `onkeep`. */
		held?: string | null;
		/** The list of people. */
		listHref?: string;
		/** The person's own page: where Cancel and the back link lead. Without it they lead to the list. */
		recordHref?: string;
		/** Where the form posts; the page's own address when absent. */
		action?: string;
		/** Load the record again after a failed load. Without it the page fetches its own address afresh. */
		onretry?: () => void;
		/** Called with the submit event before the browser posts. */
		onsubmit?: (event: SubmitEvent) => void;
		/** Whether the form holds changes that are not saved: for the app's router, which holds a navigation back while it is true. */
		ondirty?: (dirty: boolean) => void;
		/** The reader stays: clear `held`. */
		onkeep?: () => void;
		/** The reader gives the changes up: go to the address. Without it the page loads that address. */
		ondiscard?: (to: string) => void;
	} = $props();

	const EMPTY: PersonValues = {
		name: "",
		email: "",
		notify: true,
		phone: "",
		country: "DE",
		street: "",
		postcode: "",
		city: "",
		iban: "",
		accountHolder: "",
		memberSince: "",
		role: "member",
		approvalLimitCents: null,
		note: "",
	};
	const KEYS = Object.keys(EMPTY) as PersonField[];
	/** The form's own fields out of a record and a refused post, later ones first; what none of them holds is empty. */
	function values(...sources: (Partial<PersonValues> | null | undefined)[]): PersonValues {
		const all: Record<string, unknown> = Object.assign({}, ...sources);
		return Object.fromEntries(KEYS.map((key) => [key, all[key] ?? EMPTY[key]])) as PersonValues;
	}
	/** The values in the form's order, so two of them compare as text. */
	const text = (of: PersonValues) => JSON.stringify(of, KEYS);

	const id = $derived(person && "id" in person ? person.id : undefined);
	const stored = $derived(values(person));

	// The reader's copy. It starts from the record, then from what a refused post hands back, and is the
	// reader's own from there: a record that is loaded again under the same id does not overwrite it.
	let v = $state(untrack(() => values(stored, form?.values)));
	let seeded = untrack(() => id);
	$effect.pre(() => {
		if (id === seeded) return;
		seeded = id;
		// Another person under the same screen, or the record arriving after a load.
		untrack(() => (v = values(stored, form?.values)));
	});

	const errors = $derived(form?.errors ?? {});

	/** Every field in the form's order: where its error leads, and its label. */
	const FIELDS: { key: PersonField; target: string; label: string }[] = [
		{ key: "name", target: "person-name", label: "Full name" },
		{ key: "email", target: "person-email", label: "Email" },
		{ key: "notify", target: "person-notify", label: "Status emails" },
		{ key: "phone", target: "person-phone", label: "Phone" },
		{ key: "country", target: "person-country", label: "Country" },
		{ key: "street", target: "person-street", label: "Street and number" },
		{ key: "postcode", target: "person-postcode", label: "Postcode" },
		{ key: "city", target: "person-city", label: "Town" },
		{ key: "iban", target: "person-iban", label: "IBAN" },
		{ key: "accountHolder", target: "person-holder", label: "Account holder" },
		{ key: "memberSince", target: "person-since", label: "Member since" },
		// A radio group takes no focus itself: the jump goes to the radio that holds the answer.
		{ key: "role", target: "#person-role input:checked", label: "Role" },
		{ key: "approvalLimitCents", target: "person-limit", label: "Approves up to" },
		{ key: "note", target: "person-note", label: "Note" },
	];
	const label = (key: PersonField) => FIELDS.find((f) => f.key === key)!.label;

	/** Whether a field is in the page: one is asked of a reviewer only. */
	const shown = (key: PersonField) => key !== "approvalLimitCents" || v.role === "reviewer";

	// The summary is the server's answer: it lists what a refused save names, as long as the field it
	// leads to is there.
	const summary = $derived(FIELDS.filter((f) => errors[f.key] && shown(f.key)).map((f) => ({ key: f.key, label: f.label, message: errors[f.key]!, target: f.target })));

	const ROLES: { value: PersonRole; label: string; description: string }[] = [
		{ value: "member", label: "Member", description: "Hands in claims of their own." },
		{ value: "reviewer", label: "Reviewer", description: "Checks claims and approves them up to a limit." },
		{ value: "treasurer", label: "Treasurer", description: "Approves any amount and pays out." },
	];

	const title = $derived(create ? "New person" : "Edit person");
	const exit = $derived(!create && recordHref ? recordHref : listHref);
	// The way back names where it leads: the person as stored, not as typed.
	const back = $derived(!create && recordHref && stored.name ? { href: recordHref, label: stored.name } : { href: listHref, label: "People" });

	// Unsaved: the reader's copy differs from the record. What a press on the submit sent is not asked
	// about, so the post itself passes the browser's question and the app's router. It is asked about
	// again once a refusal comes back, or as soon as the reader types on.
	let sentAs = $state<string | null>(null);
	$effect(() => {
		if (form) sentAs = null;
	});
	const unsaved = $derived(text(v) !== text(stored) && text(v) !== sentAs);

	let told = false;
	function tell(dirty: boolean) {
		if (dirty === told) return;
		told = dirty;
		ondirty?.(dirty);
	}
	$effect(() => tell(unsaved));

	// A full page load away (a typed address, a closed tab) is the browser's to ask about.
	$effect(() => {
		if (!unsaved) return;
		const ask = (event: BeforeUnloadEvent) => {
			if (unsaved) event.preventDefault();
		};
		window.addEventListener("beforeunload", ask);
		return () => window.removeEventListener("beforeunload", ask);
	});

	function submit(event: SubmitEvent) {
		sentAs = text(v);
		tell(false);
		onsubmit?.(event);
	}

	// The question before the changes are lost. The screen's own ways out ask it themselves: Cancel and the
	// back link. Every other way out inside the app is the router's, which hands the address in as `held`.
	let asking = $state(false);
	let target: string | null = null;
	let gone = false;
	function leave(event: MouseEvent, to: string) {
		// A press that opens another tab or window leaves nothing behind.
		if (!unsaved || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		target = to;
		asking = true;
	}
	$effect(() => {
		if (!held) return;
		target = held;
		asking = true;
	});
	function discard() {
		const to = target ?? exit;
		gone = true;
		// Given up is given up: the fields are the record's again before the page is left.
		v = values(stored);
		tell(false);
		if (ondiscard) ondiscard(to);
		else location.assign(to);
	}
	function answered(open: boolean) {
		asking = open;
		if (open) return;
		if (!gone) onkeep?.();
		gone = false;
		target = null;
	}

	let head = $state<HTMLElement | null>(null);
	$effect(() => {
		const el = head;
		if (!el) return;
		const press = (event: MouseEvent) => {
			const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
			if (link) leave(event, link.getAttribute("href")!);
		};
		el.addEventListener("click", press);
		return () => el.removeEventListener("click", press);
	});

	/** The failure the reader has pressed "Try again" on; none any more once it loads, so the same one is news again. */
	let tried = $state.raw<object | null | undefined>(null);
	$effect(() => {
		if (loading) tried = null;
	});
	// The answer to the reader's own try. The button that was pressed is gone, so the page is read from its heading, the
	// record's or the next failure's, unless the summary of a refused post takes the focus. Then the try is over.
	let shell = $state<HTMLElement | null>(null);
	let awaited = $state(false);
	$effect(() => {
		if (!awaited || loading || (problem && problem === tried)) return;
		awaited = false;
		if (!problem && untrack(() => (create || person) && summary.length > 0)) return;
		const title = untrack(() => shell)?.querySelector<HTMLElement>("h1");
		if (!title) return;
		title.tabIndex = -1;
		title.focus();
		if (problem) announce(problem.description, { from: title });
	});
	// Without a handler of the app's: the page's own address, fetched afresh, without the mark a form
	// action left in its query. Not a reload, which after a refused post would offer to send it again.
	function again() {
		awaited = true;
		tried = problem;
		if (onretry) {
			onretry();
			return;
		}
		const kept = [...new URLSearchParams(location.search)].filter(([key]) => !key.startsWith("/"));
		const query = new URLSearchParams(kept).toString();
		location.assign(location.origin + location.pathname + (query ? `?${query}` : ""));
	}
</script>

{#snippet cancel()}
	<Button variant="outline" size="cta" href={exit} onclick={(event: MouseEvent) => leave(event, exit)}>Cancel</Button>
{/snippet}

{#snippet waiting(fields: number, first = false)}
	<div class="flex flex-col gap-stack">
		<Skeleton shape="block" class="h-6 w-32" label={first ? "Loading the person" : null} />
		{#each [...Array(fields).keys()] as i (i)}
			<div class="flex flex-col gap-2">
				<Skeleton lineRole="meta" class="w-24" label={null} />
				<Skeleton shape="block" class="h-11 w-full" label={null} />
			</div>
		{/each}
	</div>
{/snippet}

<!-- Where there is no form, its answer stands in the middle of the page as on every other screen, not of the form's column. -->
<PageShell width={!loading && (problem || (!create && !person)) ? "list" : "form"} bind:ref={shell}>
	{#if loading}
		<PageHeader {title} back={{ href: listHref, label: "People" }} />
		<div class="@container flex flex-col gap-stack-loose">
			<!-- The form's own sections and fields, and its footer in its place: nothing moves when the record arrives. -->
			<div class="flex flex-col gap-section">
				{#each [4, 3, 2, 3, 1] as fields, i (i)}{@render waiting(fields, i === 0)}{/each}
			</div>
			<div class="flex justify-end gap-3 pt-4 {STICKY_FOOTER}" use:stickyFooter>
				<Skeleton shape="block" class="h-11 w-23" label={null} />
				<Skeleton shape="block" class="h-11 grow @md:w-35 @md:grow-0" label={null} />
			</div>
		</div>
	{:else if problem}
		<PageHeader back={{ href: listHref, label: "People" }} />
		<!-- Words only, as for a person who is not there: both are dead ends, and a drawing belongs to a first use. -->
		<EmptyState character="words" headingLevel={1} title={problem.title} description={problem.description}>
			{#snippet action()}<Button onclick={again}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if !create && !person}
		<!-- No way back in a head of its own: the one button leads there. -->
		<EmptyState character="words" headingLevel={1} title="There is no person here" description="They may have been removed, or the link is incomplete.">
			{#snippet action()}<Button variant="secondary" href={listHref}>Back to all people</Button>{/snippet}
		</EmptyState>
	{:else}
		<PageHeader bind:ref={head} {title} {back} />
		<!-- No `novalidate` here: the fields' submit guard sets it, so a page without JavaScript keeps the browser's own checks. -->
		<form method="POST" {action} class="flex flex-col gap-stack-loose" onsubmit={submit}>
			<!-- Always mounted: it speaks for the fields. -->
			<ErrorSummary items={summary} focusOnMount announceKey={form} />

			<!-- Section fieldsets keep their own distance from each other inside a `stack` column. The smart fields
			     confirm what the reader types and not what was stored (`seededCheck`): nobody asked about that. -->
			<div class="flex flex-col gap-stack">
				<Fieldset.Root variant="section">
					<Fieldset.Legend>Name and contact</Fieldset.Legend>
					<Field.Root for="person-name" name="name" required error={errors.name} errorKey={form}>
						<Field.Label>{label("name")}</Field.Label>
						<Input bind:value={v.name} autocomplete="name" />
					</Field.Root>
					<FieldGroup label={label("email")} for="person-email" required error={errors.email} errorKey={form} hint="Sign-in links go here.">
						{#snippet children({ describedBy, invalid })}
							<EmailField id="person-email" name="email" required bind:value={v.email} seededCheck={false} {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
					<Field.Root for="person-notify" error={errors.notify} errorKey={form}>
						<CheckboxRow
							id="person-notify"
							name="notify"
							bind:checked={v.notify}
							label="Send status emails"
							description="When one of their claims is approved, returned or paid."
						/>
					</Field.Root>
					<Field.Root for="person-phone" name="phone" optional error={errors.phone} errorKey={form}>
						<Field.Label>{label("phone")}</Field.Label>
						<Input type="tel" bind:value={v.phone} autocomplete="tel" />
					</Field.Root>
				</Fieldset.Root>

				<!-- A section that is optional as a whole says so once, in its description, and its fields carry no word of their own. -->
				<Fieldset.Root variant="section" description="Optional. For letters and the yearly statement.">
					<Fieldset.Legend>Home address</Fieldset.Legend>
					<!-- The country first: it sets how long a postcode is. -->
					<Field.Root for="person-country" name="country" error={errors.country} errorKey={form}>
						<Field.Label>{label("country")}</Field.Label>
						<Select bind:value={v.country} autocomplete="country">
							<option value="DE">Germany</option>
							<option value="AT">Austria</option>
							<option value="CH">Switzerland</option>
						</Select>
					</Field.Root>
					<Field.Root for="person-street" name="street" error={errors.street} errorKey={form}>
						<Field.Label>{label("street")}</Field.Label>
						<Input bind:value={v.street} autocomplete="address-line1" />
					</Field.Root>
					<PostcodeCity
						idPrefix="person"
						country={v.country}
						bind:postcode={v.postcode}
						bind:city={v.city}
						postcodeName="postcode"
						cityName="city"
						labels={{ postcode: label("postcode"), city: label("city") }}
						errors={{ postcode: errors.postcode, city: errors.city }}
						seededCheck={false}
					/>
				</Fieldset.Root>

				<Fieldset.Root variant="section" description="Optional. Where approved claims are paid.">
					<Fieldset.Legend>Payouts</Fieldset.Legend>
					<FieldGroup label={label("iban")} for="person-iban" error={errors.iban} errorKey={form}>
						{#snippet children({ describedBy, invalid })}
							<IbanField id="person-iban" name="iban" bind:value={v.iban} seededCheck={false} {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
					<Field.Root for="person-holder" name="accountHolder" description="Only if the account is in another name." error={errors.accountHolder} errorKey={form}>
						<Field.Label>{label("accountHolder")}</Field.Label>
						<Input bind:value={v.accountHolder} autocomplete="off" />
					</Field.Root>
				</Fieldset.Root>

				<Fieldset.Root variant="section">
					<Fieldset.Legend>Membership</Fieldset.Legend>
					<FieldGroup label={label("memberSince")} for="person-since" optional error={errors.memberSince} errorKey={form}>
						{#snippet children({ describedBy, invalid })}
							<DateField id="person-since" name="memberSince" bind:value={v.memberSince} plausible="past" direction="past" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
					<Field.Root for="person-role" name="role" error={errors.role} errorKey={form}>
						<Field.Label>{label("role")}</Field.Label>
						<RadioGroup items={ROLES} bind:value={v.role} />
					</Field.Root>
					<!-- Asked only of a reviewer, right under the answer that brings it up. -->
					{#if shown("approvalLimitCents")}
						<FieldGroup label={label("approvalLimitCents")} for="person-limit" required error={errors.approvalLimitCents} errorKey={form} hint="Per claim. Above it the treasurer decides.">
							{#snippet children({ describedBy, invalid })}
								<MoneyField id="person-limit" name="approvalLimitCents" required bind:cents={v.approvalLimitCents} {describedBy} {invalid} />
							{/snippet}
						</FieldGroup>
					{/if}
				</Fieldset.Root>

				<Fieldset.Root variant="section">
					<Fieldset.Legend>Internal</Fieldset.Legend>
					<Field.Root for="person-note" name="note" optional description="Only reviewers and the treasurer see it." error={errors.note} errorKey={form}>
						<Field.Label>{label("note")}</Field.Label>
						<Textarea bind:value={v.note} limit={500} />
					</Field.Root>
				</Fieldset.Root>
			</div>

			<FormFooter
				sticky
				secondary={cancel}
				submitting={saving}
				submitLabel={create ? "Add person" : "Save changes"}
				messages={{ submitting: "Saving…" }}
				nonFieldError={form?.message ? { severity: "critical", message: form.message } : undefined}
			/>
		</form>
	{/if}
</PageShell>

<ConfirmDialog
	bind:open={() => asking, answered}
	severity="warn"
	title="Discard your changes?"
	consequence="What you changed on this page is not saved yet. If you leave now, it is lost."
	confirmLabel="Discard changes"
	messages={{ cancel: "Keep editing" }}
	onConfirm={discard}
/>
