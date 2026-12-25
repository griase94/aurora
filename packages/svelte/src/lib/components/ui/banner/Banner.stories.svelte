<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import CalendarOff from "@lucide/svelte/icons/calendar-off";
	import { AppShell } from "@aurora/svelte/app-shell";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Banner, type BannerProps } from "@aurora/svelte/banner";
	import { Button } from "@aurora/svelte/button";
	import { Callout } from "@aurora/svelte/callout";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { FIELD_BRAND, FIELD_NAV, fieldUrl } from "../side-nav/demo-field-service-nav.js";
	import Live from "./Banner.demo.svelte";

	type Tone = NonNullable<BannerProps["tone"]>;
	const VARIANTS = ["tint", "edged", "solid"] as const;
	const ALIGNS = ["auto", "start", "center"] as const;
	const act = () => {};

	const TONES: { tone: Tone; title: string; text: string }[] = [
		{ tone: "neutral", title: "Test system.", text: "Nothing here is real, and nothing is sent." },
		{ tone: "open", title: "In review.", text: "Changes are possible again when the review is over." },
		{ tone: "info", title: "Maintenance on Sunday.", text: "The app is not available from 6 to 8 a.m." },
		{ tone: "success", title: "Back online.", text: "Everything you changed has been sent." },
		{ tone: "warn", title: "You are offline.", text: "Changes are kept and sent when the connection returns." },
		{ tone: "critical", title: "Payments are stopped.", text: "The bank refuses every transfer at the moment." },
		{ tone: "brand", title: "New.", text: "The schedule now shows the whole week." },
	];

	const kit: KitParameters = {
		importLine: 'import { Banner } from "@aurora/svelte/banner";',
		status: "unverified",
		purpose: "Tell everybody who is using it about a state of the whole application, in one sentence across its top edge.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/banner/Banner.svelte",
		anatomy: [
			{ n: 1, label: "Glyph of the tone", selector: '[data-slot="banner-icon"]' },
			{ n: 2, label: "Lead-in", selector: '[data-slot="banner-title"]' },
			{ n: 3, label: "Words", selector: '[data-slot="banner-words"]' },
			{ n: 4, label: "Act", selector: '[data-slot="banner-actions"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Goes to the act, then to the close button.", provenBy: "Keyboard" },
			{
				keys: "Enter / Space on the close button",
				effect: "Closes the banner and puts the focus back where it was before.",
				provenBy: "Keyboard",
			},
		],
		canon: [
			{ size: "one line", classes: "--au-control-h-row: 40 px, 44 under a finger", guard: "as high as a row of controls" },
			{ size: "words", classes: "max-inline-size: 90ch", guard: "a line that can be read at every width" },
		],
		tokens: [
			"--au-banner-pad-block",
			"--au-banner-safe-top",
			"--au-app-shell-safe-top",
			"--au-control-h-row",
			"--au-hit-min",
			"--au-ink-1",
			"--au-info-fill",
			"--au-warn-fill",
			"--au-critical-fill",
			"--au-success-fill",
			"--au-primary-fill",
		],
		related: [
			"Components/Feedback/Callout",
			"Components/Status & identity/ConnectionStatus",
			"Components/Page frames/AppShell",
		],
		guards: ["packages/svelte/src/lib/components/ui/banner/Banner.test.ts", "apps/docs/tests/kit/fit/banner.spec.ts"],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/Banner",
		component: Banner,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			tone: { control: "select", options: TONES.map((t) => t.tone) },
			title: { control: "text" },
			variant: { control: "inline-radio", options: [...VARIANTS] },
			align: { control: "inline-radio", options: [...ALIGNS] },
			showIcon: { control: "boolean" },
		},
		args: { tone: "warn", title: "", variant: "tint", align: "auto", showIcon: true },
	});
</script>

<!-- A page under the banner: only there it shows that the band belongs to the frame. -->
{#snippet page(band: import("svelte").Snippet)}
	<div class="w-full overflow-hidden rounded-xl bg-(--au-surface) outline outline-1 outline-(--au-edge-hairline)">
		{@render band()}
		<div class="flex flex-col gap-1 px-4 pt-6 pb-10 sm:px-6">
			<p class="m-0 text-title-s font-semibold text-ink-900">Jobs</p>
			<p class="m-0 text-body text-ink-500">Six open, two of them today.</p>
		</div>
	</div>
{/snippet}

{#snippet offline()}
	<Banner tone="warn">You are offline. Changes are kept and sent when the connection returns.</Banner>
{/snippet}

{#snippet closed()}
	<Banner title="March is closed." onDismiss={act}>
		Corrections go into April.
		{#snippet actions()}<Button variant="link">Go to April</Button>{/snippet}
	</Banner>
{/snippet}

{#snippet shell(band: import("svelte").Snippet)}
	<AuroraRoot brand={FIELD_BRAND}>
		<!-- The sample's links stay on the page. -->
		<AppShell
			items={FIELD_NAV}
			bottomItems={["dashboard", "jobs", "schedule"]}
			url={fieldUrl("/jobs/open")}
			onclick={(e) => (e.target as Element).closest("a[href]") && e.preventDefault()}
		>
			{#snippet banner()}{@render band()}{/snippet}
			<div class="flex flex-col gap-3 p-4 sm:p-6">
				{#each [1041, 1042, 1043, 1044, 1045, 1046, 1047, 1048, 1049, 1050] as job (job)}
					<div class="rounded-surface bg-card p-4 text-body text-ink-700 shadow-elev-1">Job {job}, boiler service</div>
				{/each}
			</div>
		</AppShell>
	</AuroraRoot>
{/snippet}

<!-- A box of its own: a bar that is fixed to the window stays inside a transformed one. -->
{#snippet device(band: import("svelte").Snippet, width?: number)}
	<div
		class="overflow-auto rounded-xl outline outline-1 outline-(--au-edge-hairline)"
		style="inline-size: {width ? `${width}px` : '100%'}; max-inline-size: 100%; block-size: 32rem; transform: translateZ(0)"
	>
		{@render shell(band)}
	</div>
{/snippet}

{#snippet variants()}
	<div class="flex flex-col gap-6">
		{#each VARIANTS as variant (variant)}
			<div class="flex flex-col gap-2">
				<p class="m-0 px-4 text-meta text-ink-500">{variant}</p>
				{#each TONES as { tone, title, text } (tone)}
					<!-- Many on one page here, so each landmark gets a name of its own. An app shows one. -->
					<Banner {tone} {variant} {title} aria-label="{title} {variant}">{text}</Banner>
				{/each}
			</div>
		{/each}
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		{#snippet band()}
			<Banner tone={args.tone} title={args.title} variant={args.variant} align={args.align} showIcon={args.showIcon} onDismiss={act}>
				Changes are kept and sent when the connection returns.
				{#snippet actions()}<Button variant="link">See what waits</Button>{/snippet}
			</Banner>
		{/snippet}
		{@render page(band)}
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render page(offline)}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-[min(40rem,calc(100vw-4rem))]">
					<Banner title="March is closed.">
						Corrections go into April.
						{#snippet actions()}<Button variant="link">Go to April</Button>{/snippet}
					</Banner>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Tones" exportName="Tones" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-2">
			{#each TONES as { tone, title, text } (tone)}<Banner {tone} {title}>{text}</Banner>{/each}
		</div>
	{/snippet}
</Story>

<Story name="Variants" exportName="Variants" tags={["!dev"]}>
	{#snippet template()}{@render variants()}{/snippet}
</Story>

<Story name="Align" exportName="Align" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#each ALIGNS as align (align)}
				<div class="flex flex-col gap-2">
					<p class="m-0 text-meta text-ink-500">{align}</p>
					<Banner {align} tone="neutral" title="Test system." aria-label="One line, {align}" onDismiss={act}>Nothing is sent.</Banner>
					<Banner {align} tone="neutral" title="Test system." aria-label="Two lines, {align}" onDismiss={act}>
						Nothing here is real, and nothing is sent. The sample data is made up and comes back every night, whatever was
						changed or deleted during the day.
					</Banner>
					<Banner {align} tone="warn" title="You are offline." aria-label="Two lines with a glyph, {align}" onDismiss={act}>
						Changes are kept on this device and sent when the connection returns. Jobs that somebody else changes in the
						meantime are shown again as soon as it does.
					</Banner>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="With an action" exportName="WithAction" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-2">
			<Banner title="March is closed.">
				Corrections go into April.
				{#snippet actions()}<Button variant="link">Go to April</Button>{/snippet}
			</Banner>
			<Banner tone="warn" title="You see this as a guest.">
				Changes are not kept.
				{#snippet actions()}<a href="#sign-in">Sign in</a>{/snippet}
			</Banner>
			<Banner tone="critical" variant="solid" title="Payments are stopped." onDismiss={act}>
				The bank refuses every transfer at the moment.
				{#snippet actions()}<Button variant="link">See the transfers</Button>{/snippet}
			</Banner>
		</div>
	{/snippet}
</Story>

<Story name="Act states" exportName="ActStates" tags={["!dev"]}>
	{#snippet template()}
		<!-- A filled Button on purpose: whatever comes in reads as a text act. -->
		<div class="flex flex-col gap-2">
			{#each ["tint", "solid"] as const as variant (variant)}
				{#each [{ state: "ready" }, { state: "busy", pending: true }, { state: "disabled", disabled: true }, { state: "gated", gated: true }, { state: "disabled link", href: "#", disabled: true }] as { state, ...props } (state)}
					<Banner tone="critical" {variant} title="Payments are stopped." aria-label="{variant}, {state}">
						The act is {state}.
						{#snippet actions()}<Button variant="primary" {...props}>Try again</Button>{/snippet}
					</Banner>
				{/each}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Custom glyph" exportName="CustomGlyph" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-2">
			<Banner icon={CalendarOff} title="March is closed.">Corrections go into April.</Banner>
			<Banner showIcon={false} title="Maintenance on Sunday.">The app is not available from 6 to 8 a.m.</Banner>
		</div>
	{/snippet}
</Story>

<Story name="Dismiss" exportName="Dismiss">
	{#snippet template()}<Live />{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	tags={["!dev"]}
	play={async ({ canvas, userEvent, step }) => {
		const start = canvas.getByRole("button", { name: "Go offline" });
		await step("it arrives without taking the focus", async () => {
			start.focus();
			await userEvent.keyboard("{Enter}");
			await waitFor(() => expect(canvas.getByRole("region", { name: "Warning" })).toBeVisible());
			await expect(start).toHaveFocus();
		});
		await step("closing it puts the focus back", async () => {
			await userEvent.tab({ shift: true });
			await expect(canvas.getByRole("button", { name: "Close notice" })).toHaveFocus();
			await userEvent.keyboard("{Enter}");
			await waitFor(() => expect(canvas.queryByRole("region")).toBeNull());
			await waitFor(() => expect(start).toHaveFocus());
		});
	}}
>
	{#snippet template()}<Live />{/snippet}
</Story>

<Story name="In the app frame" exportName="InAppFrame" tags={["!dev"]}>
	{#snippet template()}{@render device(closed)}{/snippet}
</Story>

<Story name="In the app frame, phone" exportName="InAppFramePhone" tags={["!dev"]}>
	{#snippet template()}{@render device(offline, 390)}{/snippet}
</Story>

<Story name="Outside a shell" exportName="OutsideShell" tags={["!dev"]}>
	{#snippet template()}
		<!-- It stays at the top while the page scrolls under it. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			class="h-72 overflow-auto rounded-xl bg-(--au-surface) outline outline-1 outline-(--au-edge-hairline)"
			role="group"
			aria-label="A page that scrolls"
			tabindex="0"
		>
			<Banner class="sticky top-0 z-(--au-sticky-layer,40)" tone="neutral" title="Test system.">Nothing is sent.</Banner>
			<div class="flex flex-col gap-3 p-4">
				{#each [1041, 1042, 1043, 1044, 1045, 1046, 1047, 1048] as job (job)}
					<div class="rounded-surface bg-card p-4 text-body text-ink-700 shadow-elev-1">Job {job}, boiler service</div>
				{/each}
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#each [320, 390, 768, 1440, 3440] as width (width)}
				<div class="flex max-w-full flex-col gap-2" style="width: {width}px">
					<p class="m-0 text-meta text-ink-500">{width} px</p>
					<Banner tone="warn" aria-label="Offline, {width}">You are offline. Changes are kept and sent when the connection returns.</Banner>
					<Banner title="March is closed." aria-label="Closed, {width}" onDismiss={act}>
						Corrections go into April.
						{#snippet actions()}<Button variant="link">Go to April</Button>{/snippet}
					</Banner>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Long words" exportName="LongContent" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div class="w-[320px] max-w-full">
			<Banner tone="warn" title="Umsatzsteuervoranmeldungszeitraum abgeschlossen." onDismiss={act}>
				Aufwandsentschädigungen und Übungsleiterpauschalen lassen sich erst im nächsten Abrechnungszeitraum ändern.
				{#snippet actions()}<Button variant="link">Abrechnungszeitraum wechseln</Button>{/snippet}
			</Banner>
		</div>
	{/snippet}
</Story>

<Story name="German" exportName="German" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div class="flex flex-col gap-2">
			<Banner tone="neutral" title="Testsystem.">Hier ist nichts echt, und nichts wird verschickt.</Banner>
			<Banner tone="warn">Du bist offline. Änderungen bleiben erhalten und werden gesendet, sobald die Verbindung zurück ist.</Banner>
			<Banner title="Der März ist abgeschlossen." onDismiss={act}>
				Korrekturen gehören in den April.
				{#snippet actions()}<Button variant="link">Zum April</Button>{/snippet}
			</Banner>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex flex-col gap-2">
			<Banner tone="warn" align="start" title="أنت غير متصل." messages={{ bannerDismiss: "إغلاق" }} onDismiss={act}>
				تُحفظ التغييرات وتُرسل عند عودة الاتصال.
				{#snippet actions()}<Button variant="link">عرض التغييرات</Button>{/snippet}
			</Banner>
			<Banner tone="neutral" title="نظام تجريبي." messages={{ bannerDismiss: "إغلاق" }} onDismiss={act}>لا يُرسل شيء.</Banner>
		</div>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template()}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="rounded-xl bg-(--au-surface) py-4">
			{@render variants()}
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="It is true for the whole app, so it is part of the frame, above everything."
			badWhy="It is about one card. As a banner it reads as if the whole app had a problem."
		>
			{#snippet good()}{@render page(offline)}{/snippet}
			{#snippet bad()}
				{#snippet receipt()}<Banner tone="warn" title="A receipt is missing.">Job 1042 cannot be paid without it.</Banner>{/snippet}
				{@render page(receipt)}
			{/snippet}
		</DoDont>
		<div class="mt-4">
			<DoDont
				goodWhy="A notice about one surface stands on it, as a Callout."
				badWhy="Two banners compete, and the page starts lower with each. Show the most serious one."
			>
				{#snippet good()}<Callout tone="warn" title="A receipt is missing." subtitle="Job 1042 cannot be paid without it." role="note" />{/snippet}
				{#snippet bad()}
					{#snippet two()}
						<Banner tone="neutral" title="Test system.">Nothing is sent.</Banner>
						<Banner tone="info" title="Maintenance on Sunday.">The app is not available from 6 to 8 a.m.</Banner>
					{/snippet}
					{@render page(two)}
				{/snippet}
			</DoDont>
		</div>
	{/snippet}
</Story>
