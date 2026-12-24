<script module lang="ts">
	import { SMART_NATIVE_ARG_TYPES } from "../smart-field/story-args.js";
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, userEvent, waitFor } from "storybook/test";
	import type { KitParameters } from "$kit/kit-parameters";
	import { EmailField } from "./index.js";
	import { FieldGroup } from "../field-group/index.js";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	// Every specimen renders twice (Light and Dark) on one document, so each
	// field takes its own id.
	let seq = 0;
	function nextId(): string {
		seq += 1;
		return `emailfield-specimen-${seq}`;
	}
	import Demo from "./EmailField.demo.svelte";
	import SmartStill from "../smart-field/SmartStill.svelte";

	const IMPORT_LINE = 'import { EmailField } from "@aurora/svelte/email-field";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"An address field that finishes the provider, catches the domain typo before the mail leaves (once, kindly), and never touches the part before the @.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/email-field/EmailField.svelte",
		anatomy: [
			{ n: 1, label: "Shell (SmartField, light binding)", selector: '[data-slot="smart-shell"]' },
			{ n: 2, label: "Input (native edits and undo) and its value", selector: ".smart-overlay > .smart-sizer" },
			{ n: 3, label: "Ghost completion (fine pointer)", selector: '[data-slot="smart-ghost"]' },
			{ n: 4, label: "Status: ring, check, „?“, alert", selector: '[data-slot="smart-status"]' },
			{ n: 5, label: "The one line: hint, chip, starters, undo", selector: "[data-smart-line] .smart-line-text > span" },
		],
		keymap: [
			{ keys: "A–Z / 0–9 (any address character)", effect: "Any address character goes in natively; impossible ones (< > ( ) [ ] ; : \\ \" a second @, a space mid-address) are taken out again with their reason.", provenBy: "Refusal" },
			{ keys: ", (after the @)", effect: "Becomes the dot it meant; the line says so once.", provenBy: "Refusal" },
			{ keys: "→ / End", effect: "At the end of the value: takes the ghost (max@gma → max@gmail.com). Tab never does: Tab always leaves the field.", provenBy: "GhostCompletion" },
			{ keys: "Esc", effect: "Hides the ghost until the next keystroke.", provenBy: "GhostCompletion" },
			{ keys: "Tab (out of the field)", effect: "A typo or a live ghost becomes the chip „Meintest du …?“, announced with its place. After the 0.9 s pause, Tab reaches the chip first.", provenBy: "TypoChip" },
			{ keys: "Enter", effect: "In the form: a confident typo nobody answered stops the first submit once (sign-in): the chip shows, focus stays in the field, and a second Enter sends as typed.", provenBy: "SoftStop" },
			{ keys: "⌘Z / Ctrl+Z", effect: "Native undo; a taken suggestion is one step.", provenBy: "TypoChip" },
		],
		canon: [
			{ size: "default", classes: "FIELD_SHELL_CLASS: h-11 min-h-11 (flat 44, the field canon)", guard: "packages/svelte/src/lib/components/ui/field-class/field-class.test.ts" },
			{ size: "hero", classes: "smart-field.css [data-size=hero]: 56px (the hero shell's height), value at text-title", guard: "packages/svelte/src/lib/components/ui/smart-field/smart-field-tokens.test.ts" },
		],
		tokens: ["--field-edge", "--field-edge-hover", "--ring", "--primary-text", "--ink-500", "--placeholder", "--sev-success-text", "--sev-success-tint", "--sev-critical-accent", "--sev-critical-text", "--sev-warn-text", "--ink-900"],
		related: ["Components/Fields/SmartField", "Components/Fields/FieldGroup", "Components/Actions/Button"],
		guards: [
			"packages/svelte/src/lib/components/ui/email-field/email.test.ts",
			"packages/svelte/src/lib/components/ui/email-field/email-suggest.test.ts",
			"packages/svelte/src/lib/components/ui/email-field/EmailField.test.ts",
		],
		knownIssues: [],
		history: [
			{
				date: "2026-10-06",
				ruling:
					"Built to the email-field spec with the recommended options as defaults: (starters + one completion chip on touch), (soft stop once, on for autocomplete=username), (comma after @ becomes a dot, said once), (no @ lead; atLead switches B), (milestone charge).",
				ref: "The field rulings of 08.10",
			},
			{
				date: "2026-10-06",
				ruling:
					"Real mailboxes are never confidently corrected (ISP sweep); a space-joined list lands as its first address; a dot after @ names its reason; long addresses shrink in the chip with one ellipsis in the local part; the ghost and the leave chip never show together. The soft stop is reported by the field: bind:softStopped (or onsoftstop) relabels the action to „Trotzdem senden“ without touching the submit guard.",
			},
			{
				date: "2026-10-29",
				ruling:
					"Lands in Aurora on main's field grammar: FIELD_SHELL_CLASS (field edge, hover step, focus-ring outline, read-only edge and lock, disabled well), FieldGroup's meta line, and the shown-problem look (`PROBLEM_LOOK`). The IANA list is a lazy chunk; until it arrives no ending is called unknown.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/EmailField",
		// German forms, German plays: the file's specimens are the reference
		// app's configuration, so they pin the language toolbar to German
		// (preview.ts). The Playground and the English story speak the kit's
		// English.
		globals: { locale: "de" },
		component: EmailField,
		tags: ["status:unverified"],
		parameters: { kit, controls: { include: ["size", "asciiOnly", "touchCompletion", "disabled", "readonly"] } },
		argTypes: {
			size: { control: "inline-radio", options: ["default", "hero"], description: "`default` the 44px field, `hero` the 56px one-value step." },
			asciiOnly: { control: "boolean", description: "The server takes ASCII only: an umlaut before the @ is a blocking chip." },
			atLead: { control: "boolean", description: "An @ lead in the field." },
			touchCompletion: { control: "inline-radio", options: ["off", "starters", "starters+completion"], description: "What a finger gets instead of the ghost: nothing, starters, or starters plus one completion chip." },
			problemLook: { control: "inline-radio", options: ["red", "amber"], description: "How a shown problem looks." },
			disabled: { control: "boolean" },
			readonly: { control: "boolean" },
			enterkeyhint: SMART_NATIVE_ARG_TYPES.enterkeyhint,
		},
		args: { id: "emailfield-playground", name: "email", size: "default", asciiOnly: false, atLead: false, touchCompletion: "starters+completion", problemLook: "red", disabled: false, readonly: false },
	});

	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
	const lineOf = (root: HTMLElement, id: string) =>
		root.querySelector<HTMLElement>(`[data-smart-line][data-smart-for="${id}"]`)!;
</script>

<Story
	name="Default (sign-in)"
	exportName="Default"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/E-Mail-Adresse/) as HTMLInputElement;
		const button = canvas.getByRole("button", { name: /Link senden/ });
		await expect(input.getAttribute("autocomplete")).toBe("username");
		await expect(input.getAttribute("inputmode")).toBe("email");
		await userEvent.click(input);
		await userEvent.keyboard("julia.berger@web.de");
		await waitFor(() => expect(button.getAttribute("data-charge")).toBe("full"));
	}}
>
	{#snippet template()}<Demo show="signin" />{/snippet}
</Story>

<Story
	name="Ghost completion"
	exportName="GhostCompletion"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/E-Mail-Adresse/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("julia@gma");
		if (matchMedia("(pointer: coarse)").matches) {
			// Under a finger there is no ghost and no → key: the same completion
			// is a chip in the line (Moments „Touch: the completion chip").
			const chip = await waitFor(() => {
				const c = [...lineOf(canvasElement, "signin-email").querySelectorAll<HTMLElement>("[data-smart-chip]")].find((b) =>
					b.textContent?.includes("gmail.com"),
				);
				if (!c) throw new Error("no completion chip yet");
				return c;
			});
			await userEvent.click(chip);
			await expect(input.value).toBe("julia@gmail.com");
			return;
		}
		await waitFor(() =>
			expect(canvasElement.querySelector('[data-slot="smart-ghost"]')?.textContent).toContain("il.com"),
		);
		await userEvent.keyboard("{ArrowRight}");
		await expect(input.value).toBe("julia@gmail.com");
		// (That the take is ONE native undo step needs a real keyboard: proven
		// by the real-browser driver, not here — synthetic keys never undo.)
	}}
>
	{#snippet template()}<Demo show="signin" />{/snippet}
</Story>

<Story name="Remembered address" exportName="Remembered">
	{#snippet template()}<Demo show="signin" remembered={["julia.berger@web.de"]} />{/snippet}
</Story>

<Story
	name="Typo chip"
	exportName="TypoChip"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/E-Mail-Adresse/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("julia.berger@gmial.con");
		await userEvent.tab();
		const chip = await waitFor(() => canvas.getByRole("button", { name: "Ändern in julia.berger@gmail.com" }), {
			timeout: 2000,
		});
		await userEvent.click(chip);
		await expect(input.value).toBe("julia.berger@gmail.com");
		// The undo button is the incoming voice: wait for the button itself,
		// not only its words (under a finger the outgoing chip row is still
		// fading out of the accessibility tree a frame longer).
		const undo = await waitFor(() => canvas.getByRole("button", { name: /Rückgängig/ }));
		await userEvent.click(undo);
		await waitFor(() => expect(input.value).toBe("julia.berger@gmial.con"));
		await sleep(10);
	}}
>
	{#snippet template()}<Demo show="signin" />{/snippet}
</Story>

<Story
	name="Soft stop once"
	exportName="SoftStop"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/E-Mail-Adresse/) as HTMLInputElement;
		await userEvent.click(input);
		// Enter within the 900 ms pause: the chip never had a chance to show.
		await userEvent.keyboard("julia.berger@gmial.com{Enter}");
		// The chip shows, focus stays in the field, the action relabels.
		await waitFor(() => expect(canvas.getByRole("button", { name: "Ändern in julia.berger@gmail.com" })).toBeTruthy());
		await expect(document.activeElement).toBe(input);
		await expect(canvas.getByRole("button", { name: /Trotzdem senden/ })).toBeTruthy();
		// A second Enter sends what was typed.
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(canvas.getByTestId("sent").textContent).toContain("julia.berger@gmial.com"));
	}}
>
	{#snippet template()}<Demo show="signin" />{/snippet}
</Story>

<Story
	name="Comma refusal"
	exportName="Refusal"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/E-Mail-Adresse/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("julia<");
		await expect(input.value).toBe("julia");
		await expect(lineOf(canvasElement, "signin-email").textContent).toContain("geht in einer Adresse nicht");
		await userEvent.keyboard("@web,de");
		await expect(input.value).toBe("julia@web.de");
	}}
>
	{#snippet template()}<Demo show="signin" />{/snippet}
</Story>

<Story
	name="Missing @ sign"
	exportName="MissingAt"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/E-Mail-Adresse/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("julia.berger");
		await userEvent.click(canvas.getByLabelText(/Dein Name/));
		await waitFor(() => expect(lineOf(canvasElement, "aus-email").textContent).toContain("Da fehlt das @"));
		await expect(input.getAttribute("aria-invalid")).toBe("true");
		// The field says it is wrong: the action beside it holds no charge.
		const weiter = canvas.getByRole("button", { name: "Weiter" });
		const wash = () => weiter.querySelector<HTMLElement>('[data-slot="button-charge"]')?.style.getPropertyValue("--charge");
		await waitFor(() => expect(Number(wash() || 0)).toBe(0));
	}}
>
	{#snippet template()}<Demo show="auslage" asciiOnly />{/snippet}
</Story>

<Story name="ASCII only" exportName="Auslage">
	{#snippet template()}<Demo show="auslage" asciiOnly />{/snippet}
</Story>

<Story name="States sheet" exportName="StatesSheet">
	{#snippet template()}<Demo show="states" />{/snippet}
</Story>

<Story
	name="Smart states"
	exportName="Moments"
	parameters={{ docs: { description: { story: "Stills of what a person sees while typing and after leaving: each field acts focused (or was left) and holds its moment." } } }}
>
	{#snippet template()}<Demo show="moments" />{/snippet}
</Story>

<Story name="Touch: starters only" exportName="TouchStarters" tags={["!dev"]}>
	{#snippet template()}<Demo show="signin" touchCompletion="starters" />{/snippet}
</Story>

<Story name="@ lead" exportName="AtLead" tags={["!dev"]}>
	{#snippet template()}<Demo show="signin" atLead />{/snippet}
</Story>

<Story name="English pack" exportName="English">
	{#snippet template()}<Demo show="signin" lang="en" /><div class="mt-8"><Demo show="english" lang="en" /></div>{/snippet}
</Story>

<!-- ── The Handbuch page's specimen stories (13-chapter contract, ComponentPage.template.md).
     The file speaks German (the Speaks decorator provides the de pack) and
     every specimen says lang="de": the product copy here is German. ── -->

<Story name="Playground" exportName="Playground" globals={{ locale: "en" }}>
	{#snippet template(args)}
		<div class="w-80 max-w-full">
			<FieldGroup label="Email address" for="emailfield-playground" hint="The address you sign in with.">
				{#snippet children({ describedBy, invalid })}
					<EmailField {...args} id="emailfield-playground" {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div lang="de" class="w-80 max-w-full">
					<FieldGroup label="E-Mail-Adresse" for="emailfield-stage" hint="Die Adresse, mit der du im Verein bist.">
						{#snippet children({ describedBy, invalid })}
							<EmailField id="emailfield-stage" name="email" value="julia.berger@gmial.com" {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<!-- Mid-typing, so the ghost and the ring are drawn. -->
				<SmartStill type="julia.berger@gma" class="w-[24rem] max-w-full py-3 pl-10 pr-10">
					<div lang="de">
						<FieldGroup label="E-Mail-Adresse" for="emailfield-anatomy" hint="Die Adresse, mit der du im Verein bist." class="[&_label]:mb-2.5">
							{#snippet children({ describedBy, invalid })}
								<EmailField id="emailfield-anatomy" name="email" pointer="fine" {describedBy} {invalid} />
							{/snippet}
						</FieldGroup>
					</div>
				</SmartStill>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- Two sizes of one field: the 44px form field and the 56px one-value
		     step (a sign-in, a single question). -->
		<VariantMatrix variants={["default", "hero"]} sizes={[]} stackOnPhone>
			{#snippet cell(v)}
				{@const id = nextId()}
				<div lang="de" style:width="min(22rem, 100vw - 5rem)">
					<FieldGroup label="E-Mail-Adresse" for={id}>
						{#snippet children({ describedBy, invalid })}
							<EmailField {id} name="email" size={v as "default" | "hero"} value="julia.berger@web.de" {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="State matrix" exportName="StateMatrix" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow captionFirst
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="FIELD_SHELL_CLASS speaks FIELD_SURFACE's grammar on the shell: the field edge with its hover step, the `focus-ring` outline while the input has focus, the critical edge and the alert in the status slot for the server's word, read-only in the same box with a lock, disabled in the well. A problem the field finds itself takes the `PROBLEM_LOOK`."
			ruleSource="ui/field-class/index.ts"
		>
			{#snippet specimen(state)}
				{@const id = nextId()}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<div lang="de" class="w-[22.5rem] max-w-full">
					<FieldGroup
						label="E-Mail-Adresse"
						for={id}
						hint={invalid ? undefined : "Die Adresse, mit der du im Verein bist."}
						error={invalid ? "Diese Adresse ist schon bei einem anderen Mitglied hinterlegt." : undefined}
					>
						{#snippet children({ describedBy, invalid: inv })}
							<EmailField
								{id}
								name="email"
								value={state === "ruhe" || state === "hover" ? "" : "julia.berger@web.de"}
								disabled={state === "gesperrt"}
								readonly={state === "lesen"}
								{describedBy}
								invalid={inv}
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Every state" exportName="EveryState" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div lang="de" class="form-rows flex w-80 max-w-full flex-col">
			<FieldGroup label="E-Mail-Adresse" for="{ctx.id}-long">
				{#snippet children({ describedBy, invalid })}
					<EmailField id="{ctx.id}-long" name="email" value="marlene.haberl.kassenpruefung@obstbauverein-lindenplatz.example.org" {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The field finishes the provider, catches the domain typo once and kindly, and never touches the part before the @: what is sent is what the person meant."
			badWhy="A native type=email checks nothing until submit, then speaks the browser's language in a balloon, and lets „julia.berger@gmial.com“ through: the sign-in link goes nowhere."
		>
			{#snippet good()}
				<div lang="de" class="w-full max-w-sm">
					<FieldGroup label="E-Mail-Adresse" for="emailfield-good">
						{#snippet children({ describedBy, invalid })}
							<EmailField id="emailfield-good" name="email" value="julia.berger@gmial.com" {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
			{#snippet bad()}
				<div lang="de" class="w-full max-w-sm">
					<FieldGroup label="E-Mail-Adresse" for="emailfield-bad">
						{#snippet children({ describedBy })}
							<input
								id="emailfield-bad"
								type="email"
								value="julia.berger@gmial.com"
								aria-describedby={describedBy}
								class="h-11 w-full rounded-control border border-field-edge bg-(--au-field-ground) px-3 text-base md:pointer-fine:text-lead"
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
