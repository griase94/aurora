<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import Plus from "@lucide/svelte/icons/plus";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { SideNav } from "@aurora/svelte/side-nav";
	import { AppShell } from "@aurora/svelte/app-shell";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Button } from "@aurora/svelte/button";
	import type { NavItem } from "@aurora/svelte/nav";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { FIELD_BRAND, FIELD_NAV, fieldUrl } from "../side-nav/demo-field-service-nav.js";

	const kit: KitParameters = {
		importLine: 'import { PageShell } from "@aurora/svelte/page-shell";',
		status: "unverified",
		purpose:
			"Hold a page's content in a centred column of one of four widths, with the content gutter, a local navigation and a side pane.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/page-shell/PageShell.svelte",
		anatomy: [
			{ n: 1, label: "Shell", selector: '[data-slot="page-shell"]' },
			{ n: 2, label: "Column", selector: '[data-slot="page-shell-column"]' },
			{ n: 3, label: "Local nav", selector: '[data-slot="page-shell-nav"]' },
			{ n: 4, label: "Content", selector: '[data-slot="page-shell-content"]' },
			{ n: 5, label: "Side pane", selector: '[data-slot="page-shell-aside"]' },
		],
		keymap: [
			{ keys: "Enter / Space", effect: "Opens or closes the local-nav disclosure below a 56rem column.", provenBy: "Keyboard" },
			{ keys: "Tab", effect: "Moves from the disclosure into the open navigation, then into the content.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "gutter", classes: "--page-pad 16px, 24px from a 40rem container, 32px from 64rem", guard: "page-frame.spec.ts" },
			{ size: "widths", classes: "--page-max form 640, list 1200, wide 1680, full 2400 px", guard: "page-shell.test.ts" },
		],
		tokens: ["--au-edge", "--au-surface-raised", "--au-surface-hover", "--au-radius-control", "--au-focus-ring", "--au-hit-min"],
		related: ["Components/Page frames/PageHeader", "Components/Page frames/AppShell", "Components/Page frames/SideNav"],
		guards: [
			"packages/svelte/src/lib/components/ui/page-shell/page-shell.test.ts",
			"apps/docs/tests/kit/page-frame.spec.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Page frames/PageShell",
		component: PageShell,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			width: { control: "inline-radio", options: ["form", "list", "wide", "full"] },
		},
		args: { width: "list" },
	});

	const SETTINGS: NavItem[] = [
		{ id: "profile", label: "Profile", href: "/settings/profile" },
		{ id: "team", label: "Team", href: "/settings/team" },
		{ id: "billing", label: "Billing", href: "/settings/billing" },
		{ id: "notifications", label: "Notifications", href: "/settings/notifications" },
	];

	const BOTTOM = ["dashboard", "jobs", "schedule"];
	const JOBS = Array.from({ length: 12 }, (_, i) => ({ id: 1040 + i, site: `Unit ${i + 3}, North depot`, what: i % 3 === 0 ? "Boiler service" : i % 3 === 1 ? "Leak check" : "Annual inspection" }));
</script>

<script lang="ts">
	let navOpen = $state(false);
	const pages = $state<Record<string, URL>>({});
	const pageOf = (key: string, start: string) => pages[key] ?? fieldUrl(start);
	const follow = (key: string) => (e: MouseEvent) => {
		const a = (e.target as Element).closest("a[href]");
		const href = a?.getAttribute("href");
		if (!href || /^https?:/.test(href) || href.startsWith("#")) return;
		e.preventDefault();
		pages[key] = fieldUrl(href);
	};
</script>

{#snippet jobsTable()}
	<div data-testid="jobs-table" class="overflow-hidden rounded-xl bg-(--au-surface-raised) shadow-(--au-elev-1)">
		<table class="w-full text-start text-sm text-(--au-ink-2)">
			<thead class="text-(--au-ink-3)">
				<tr><th class="px-4 py-2 text-start font-medium">Job</th><th class="px-4 py-2 text-start font-medium">Site</th><th class="px-4 py-2 text-start font-medium">Work</th></tr>
			</thead>
			<tbody>
				{#each JOBS as job (job.id)}
					<tr class="border-t border-(--au-edge-hairline)"><td class="px-4 py-2 text-(--au-ink-1)">{job.id}</td><td class="px-4 py-2">{job.site}</td><td class="px-4 py-2">{job.what}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
{/snippet}

{#snippet newJob()}
	<Button><Plus />New job</Button>
{/snippet}

{#snippet listPage()}
	<PageHeader
		title="Open jobs"
		breadcrumbs={[{ label: "Home", href: "/" }, { label: "Jobs", href: "/jobs" }, { label: "Open jobs" }]}
		actions={newJob}
	>
		{#snippet meta()}12 open · 3 due today{/snippet}
	</PageHeader>
	{@render jobsTable()}
{/snippet}

{#snippet settingsNav(key: string)}
	<SideNav items={SETTINGS} aria-label={key === "keyboard" ? "Settings" : `Settings (${key})`} url={pageOf(key, "/settings/billing")} />
{/snippet}

{#snippet sidePane()}
	<aside aria-label="Plan summary" class="rounded-xl bg-(--au-surface-raised) p-4 text-sm text-(--au-ink-2) shadow-(--au-elev-1)">
		<p class="font-medium text-(--au-ink-1)">Team plan</p>
		<p>Renews on the first of the month. Invoices go to the billing address.</p>
	</aside>
{/snippet}

{#snippet frame(width: number, body: import("svelte").Snippet, testid = "frame")}
	<!-- An article each: a header outside one would be a banner landmark, one per document. -->
	<article data-testid={testid} class="max-w-full overflow-hidden rounded-xl bg-(--au-surface) outline outline-1 outline-(--au-edge-hairline)" style="inline-size: {width}px">
		{@render body()}
	</article>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="rounded-xl bg-(--au-surface)">
			<PageShell {...args}>{@render listPage()}</PageShell>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full rounded-xl bg-(--au-surface)">
					<PageShell>{@render listPage()}</PageShell>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-[64rem] max-w-full rounded-xl bg-(--au-surface)">
					<PageShell width="wide" nav={anatomyNav} aside={sidePane}>
						<PageHeader title="Billing" titleHandoff={false} />
						<p class="text-sm text-(--au-ink-2)">Payment method, invoices and the billing address.</p>
					</PageShell>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

{#snippet anatomyNav()}{@render settingsNav("anatomy")}{/snippet}

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="One PageShell per page: the gutter and the width come from one place."
			badWhy="Padding added around the shell doubles the gutter and moves the column off the top bar's edges."
		>
			{#snippet good()}
				<article class="w-full rounded-lg bg-(--au-surface)"><PageShell width="form"><PageHeader title="New job" headingLevel={2} titleHandoff={false} /></PageShell></article>
			{/snippet}
			{#snippet bad()}
				<article class="w-full rounded-lg bg-(--au-surface) p-8"><PageShell width="form"><PageHeader title="New job" headingLevel={2} titleHandoff={false} /></PageShell></article>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#snippet closed()}<PageShell nav={closedNav} navLabel="Settings: Billing"><PageHeader title="Billing" headingLevel={2} titleHandoff={false} /></PageShell>{/snippet}
			{#snippet closedNav()}{@render settingsNav("closed")}{/snippet}
			{#snippet open()}<PageShell nav={openNav} navLabel="Settings: Billing" navOpen><PageHeader title="Billing" headingLevel={2} titleHandoff={false} /></PageShell>{/snippet}
			{#snippet openNav()}{@render settingsNav("open")}{/snippet}
			{#snippet wide()}<PageShell nav={wideNav} aside={sidePane}><PageHeader title="Billing" headingLevel={2} titleHandoff={false} /><p class="text-sm text-(--au-ink-2)">Nav and side pane as columns.</p></PageShell>{/snippet}
			{#snippet wideNav()}{@render settingsNav("wide")}{/snippet}
			<figure class="m-0 flex flex-col gap-1.5">{@render frame(390, closed, "nav-closed")}<figcaption class="text-xs text-(--au-ink-3)">Local nav closed below 56rem</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render frame(390, open, "nav-open")}<figcaption class="text-xs text-(--au-ink-3)">Local nav open</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render frame(1200, wide, "nav-columns")}<figcaption class="text-xs text-(--au-ink-3)">Nav and side pane as columns from 72rem</figcaption></figure>
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" tags={["!dev"]}
	play={async ({ canvasElement, userEvent }) => {
		const root = canvasElement as HTMLElement;
		const toggle = root.querySelector<HTMLButtonElement>('[data-slot="page-shell-nav-toggle"]');
		await expect(toggle).toBeTruthy();
		toggle!.focus();
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(toggle!.getAttribute("aria-expanded")).toBe("true"));
		await userEvent.tab();
		await waitFor(() => expect(root.querySelector('[data-slot="page-shell-nav"]')!.contains(document.activeElement)).toBe(true));
		toggle!.focus();
		await userEvent.keyboard(" ");
		await waitFor(() => expect(toggle!.getAttribute("aria-expanded")).toBe("false"));
	}}
>
	{#snippet template()}
		{#snippet body()}
			<PageShell nav={kbNav} navLabel="Settings: Billing" bind:navOpen>
				<PageHeader title="Billing" headingLevel={2} titleHandoff={false} />
			</PageShell>
		{/snippet}
		{#snippet kbNav()}{@render settingsNav("keyboard")}{/snippet}
		{@render frame(390, body)}
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-4">
			{#each ["form", "list", "wide"] as const as w (w)}
				{#snippet body()}
					<PageShell width={w}>
						<div data-testid="width-{w}" class="rounded-lg bg-(--au-primary-tint) p-3 text-sm text-(--au-primary-on-tint)">width="{w}"</div>
					</PageShell>
				{/snippet}
				{@render frame(1400, body)}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-4">
			{#each [320, 640, 1024, 1280] as w (w)}
				{#snippet body()}<PageShell><div data-fit-part="content" class="rounded-lg bg-(--au-surface-raised) p-3 text-sm text-(--au-ink-2)">{w}px container</div></PageShell>{/snippet}
				{@render frame(w, body, `container-${w}`)}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}
			<PageShell nav={rtlNav} aside={sidePane}>
				<PageHeader title="Billing" headingLevel={2} titleHandoff={false} back={{ href: "/settings", label: "Settings" }} />
			</PageShell>
		{/snippet}
		{#snippet rtlNav()}{@render settingsNav("rtl")}{/snippet}
		<div dir="rtl">{@render frame(1200, body)}</div>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}<PageShell>{@render listPage()}</PageShell>{/snippet}
		{@render frame(320, body)}
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}
			<PageShell nav={longNav} navLabel="Einstellungen: Rechnungsempfängerverwaltung">
				<PageHeader title="Rechnungsempfängerverwaltung und Zahlungsbedingungen" headingLevel={2} titleHandoff={false} />
			</PageShell>
		{/snippet}
		{#snippet longNav()}{@render settingsNav("long")}{/snippet}
		{@render frame(390, body)}
	{/snippet}
</Story>

<Story name="Zoom" exportName="Zoom" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}<PageShell>{@render listPage()}</PageShell>{/snippet}
		<div style="font-size: 200%">{@render frame(640, body)}</div>
	{/snippet}
</Story>

{#snippet shellApp(key: string)}
	<AppShell items={FIELD_NAV} bottomItems={BOTTOM} url={pageOf(key, "/jobs/open")} onclick={follow(key)}>
		{#snippet notice()}
			<div class="rounded-lg bg-(--au-info-tint) px-4 py-3 text-sm text-(--au-info-on-tint)">Two jobs were moved to tomorrow.</div>
		{/snippet}
		<PageShell>{@render listPage()}</PageShell>
	</AppShell>
{/snippet}

<Story name="In shell" exportName="InShell" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#if ctx.viewMode === "docs"}
			<div class="flex flex-col gap-6">
				{#each [390, 768, 1280] as w (w)}
					<div
						class="overflow-auto rounded-xl outline outline-1 outline-(--au-edge-hairline)"
						style="inline-size: {w}px; max-inline-size: 100%; block-size: 32rem; transform: translateZ(0)"
					>
						<AuroraRoot brand={FIELD_BRAND}>{@render shellApp(`in-shell-${w}`)}</AuroraRoot>
					</div>
				{/each}
			</div>
		{:else}
			<AuroraRoot brand={FIELD_BRAND}>{@render shellApp("in-shell")}</AuroraRoot>
		{/if}
	{/snippet}
</Story>
