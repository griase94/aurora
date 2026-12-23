<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import { Breadcrumbs } from "@aurora/svelte/breadcrumbs";
	import { matchNav, navTrailToBreadcrumbs, type BreadcrumbItem } from "@aurora/svelte/nav";
	import { Button } from "@aurora/svelte/button";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { FIELD_NAV, fieldUrl } from "../side-nav/demo-field-service-nav.js";

	const kit: KitParameters = {
		importLine: 'import { Breadcrumbs } from "@aurora/svelte/breadcrumbs";',
		status: "unverified",
		purpose:
			"Show the trail from the root to the current page, collapse its middle into a menu when it is long, and turn into a back link when narrow.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/breadcrumbs/Breadcrumbs.svelte",
		anatomy: [
			{ n: 1, label: "Navigation", selector: '[data-slot="breadcrumbs"]' },
			{ n: 2, label: "Link", selector: '[data-slot="breadcrumbs-link"]' },
			{ n: 3, label: "Separator", selector: '[data-slot="breadcrumbs-separator"]' },
			{ n: 4, label: "Collapsed levels", selector: '[data-slot="breadcrumbs-overflow-trigger"]' },
			{ n: 5, label: "Current page", selector: '[data-slot="breadcrumbs-current"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Moves through the links and the button of the collapsed levels.", provenBy: "Keyboard" },
			{ keys: "Enter / Space / Arrow down", effect: "Opens the menu of collapsed levels and focuses its first link.", provenBy: "Keyboard" },
			{ keys: "Arrow down / up", effect: "Moves between the links of the open menu.", provenBy: "Keyboard" },
			{ keys: "Escape", effect: "Closes the menu and returns focus to its button.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "items", classes: "13px / 500 --au-ink-3, current --au-ink-1; links 32px tall; labels cut at 16rem", guard: "page-frame.spec.ts" },
		],
		tokens: ["--au-ink-1", "--au-ink-3", "--au-state-hover", "--au-focus-ring", "--au-radius-inner", "--au-hit-min"],
		related: ["Components/Page frames/PageHeader", "Components/Page frames/SideNav"],
		guards: [
			"packages/svelte/src/lib/components/ui/breadcrumbs/breadcrumbs.test.ts",
			"apps/docs/tests/kit/page-frame.spec.ts",
		],
		knownIssues: [],
		history: [],
	};

	const TRAIL: BreadcrumbItem[] = [
		{ label: "Home", href: "/" },
		{ label: "Customers", href: "/customers" },
		{ label: "North depot", href: "/customers/north" },
		{ label: "Sites", href: "/customers/north/sites" },
		{ label: "Boiler room", href: "/customers/north/sites/7" },
		{ label: "Service history" },
	];

	const LONG: BreadcrumbItem[] = [
		{ label: "Home", href: "/" },
		{ label: "Quarterly maintenance agreements for every site of the north depot", href: "/agreements" },
		{ label: "Wartungsvertragsverlängerungsbestätigung" },
	];

	/** The trail of a job's own page, which the navigation does not list: its last item is a link, and the job is appended. */
	const FROM_NAV: BreadcrumbItem[] = [...navTrailToBreadcrumbs(matchNav(FIELD_NAV, fieldUrl("/jobs/open/1042"))), { label: "Job 1042" }];

	/** "Archive" is a group without a page of its own. */
	const UNLINKED: BreadcrumbItem[] = [{ label: "Home", href: "/" }, { label: "Archive" }, { label: "Agreements", href: "/archive/agreements" }];

	const { Story } = defineMeta({
		title: "Components/Page frames/Breadcrumbs",
		component: Breadcrumbs,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: { maxVisible: { control: { type: "number", min: 2, max: 8 } } },
		args: { items: TRAIL, maxVisible: 4 },
	});
</script>

<script lang="ts">
	let open = $state(false);
</script>

{#snippet box(width: number, body: import("svelte").Snippet, testid = "frame")}
	<div data-testid={testid} class="max-w-full rounded-xl bg-(--au-surface) p-4" style="inline-size: {width}px">
		{@render body()}
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="rounded-xl bg-(--au-surface) p-4"><Breadcrumbs {...args} /></div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full rounded-xl bg-(--au-surface) p-4"><Breadcrumbs items={TRAIL} /></div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-[44rem] max-w-full rounded-xl bg-(--au-surface) p-4"><Breadcrumbs items={TRAIL} /></div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The trail names the levels above the page; the current page ends it, not linked."
			badWhy="A trail of one level says nothing a back link would not say better."
		>
			{#snippet good()}<Breadcrumbs aria-label="Good trail" items={TRAIL.slice(0, 4).concat({ label: "Boiler room" })} />{/snippet}
			{#snippet bad()}<Breadcrumbs aria-label="Poor trail" items={[{ label: "Boiler room" }]} />{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#snippet short()}<Breadcrumbs aria-label="Short trail" items={TRAIL.slice(0, 3).concat({ label: "Sites" })} />{/snippet}
			{#snippet collapsed()}<Breadcrumbs aria-label="Collapsed trail" items={TRAIL} />{/snippet}
			{#snippet narrow()}<Breadcrumbs aria-label="Narrow trail" items={TRAIL} />{/snippet}
			{#snippet unlinked()}<Breadcrumbs aria-label="Trail with an unlinked level" items={UNLINKED} />{/snippet}
			{#snippet toolbar()}<div class="flex items-center gap-4"><Breadcrumbs aria-label="Trail in a toolbar" items={TRAIL.slice(0, 2).concat({ label: "Sites" })} /><Button variant="outline">Export</Button></div>{/snippet}
			{#snippet nav()}<Breadcrumbs aria-label="Trail from the navigation" items={FROM_NAV} />{/snippet}
			<figure class="m-0 flex flex-col gap-1.5">{@render box(720, short)}<figcaption class="text-xs text-(--au-ink-3)">Up to maxVisible items: the whole trail</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(720, collapsed, "collapsed")}<figcaption class="text-xs text-(--au-ink-3)">Over maxVisible: the middle in a menu</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(360, narrow, "narrow")}<figcaption class="text-xs text-(--au-ink-3)">Below a 40rem container: a back link to the parent</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(720, nav)}<figcaption class="text-xs text-(--au-ink-3)">Made by navTrailToBreadcrumbs, with the page itself appended</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(720, unlinked, "unlinked")}<figcaption class="text-xs text-(--au-ink-3)">A level without a page is plain text; a linked last item is the parent, not the current page</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(900, toolbar, "toolbar")}<figcaption class="text-xs text-(--au-ink-3)">In a row the trail takes the room the rest leaves</figcaption></figure>
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" tags={["!dev"]}
	play={async ({ canvasElement, userEvent }) => {
		const root = canvasElement as HTMLElement;
		const trigger = root.querySelector<HTMLButtonElement>('[data-slot="breadcrumbs-overflow-trigger"]');
		await expect(trigger).toBeTruthy();
		trigger!.focus();
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(trigger!.getAttribute("aria-expanded")).toBe("true"));
		await waitFor(() => expect(document.activeElement?.getAttribute("href")).toBe("/customers"));
		// The menu sets its first focus twice while it opens; a key in between is undone.
		await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
		await userEvent.keyboard("{ArrowDown}");
		await waitFor(() => expect(document.activeElement?.getAttribute("href")).toBe("/customers/north"));
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(trigger!.getAttribute("aria-expanded")).toBe("false"));
		await waitFor(() => expect(document.activeElement).toBe(trigger));
	}}
>
	{#snippet template()}
		{#snippet body()}<Breadcrumbs items={TRAIL} bind:overflowOpen={open} />{/snippet}
		{@render box(720, body)}
		<p data-testid="overflow-state" class="mt-2 text-xs text-(--au-ink-3)">overflowOpen: {open}</p>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		{#snippet wide()}<Breadcrumbs aria-label="Trail, right to left" items={TRAIL} />{/snippet}
		{#snippet narrow()}<Breadcrumbs aria-label="Narrow trail, right to left" items={TRAIL} />{/snippet}
		<div dir="rtl" class="flex flex-col gap-4">
			{@render box(720, wide, "rtl-wide")}
			{@render box(360, narrow, "rtl-narrow")}
		</div>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}<Breadcrumbs items={TRAIL} />{/snippet}
		{@render box(320, body)}
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}<Breadcrumbs items={LONG} />{/snippet}
		<div lang="de">{@render box(720, body)}</div>
	{/snippet}
</Story>

<!-- CSS zoom scales every rem the way page zoom does; a font size on the frame would not reach them. -->
<Story name="Zoom" exportName="Zoom" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}<Breadcrumbs items={TRAIL} />{/snippet}
		<div style="zoom: 2">{@render box(320, body)}</div>
	{/snippet}
</Story>
