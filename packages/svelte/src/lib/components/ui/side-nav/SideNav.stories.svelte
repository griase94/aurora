<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import { SideNav } from "@aurora/svelte/side-nav";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import {
		FIELD_NAV,
		FIELD_NAV_EDGES,
		FIELD_NAV_SECTIONS,
		fieldUrl,
		LONG_WORD_NAV,
	} from "./demo-field-service-nav.js";

	const kit: KitParameters = {
		importLine: 'import { SideNav } from "@aurora/svelte/side-nav";',
		status: "unverified",
		purpose:
			"Show an app's main navigation as links, groups and sections, with one current page, expanded, as a rail or in a drawer.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/side-nav/SideNav.svelte",
		anatomy: [
			{ n: 1, label: "Navigation", selector: '[data-slot="side-nav"]' },
			{ n: 2, label: "Section label", selector: '[data-slot="side-nav-section-label"]' },
			{ n: 3, label: "Link", selector: '[data-slot="side-nav-link"]' },
			{ n: 4, label: "Icon", selector: '[data-slot="side-nav-icon"]' },
			{ n: 5, label: "Badge", selector: '[data-slot="side-nav-badge"]' },
			{ n: 6, label: "Group toggle", selector: '[data-slot="side-nav-toggle"]' },
			{ n: 7, label: "Children", selector: '[data-slot="side-nav-children"]' },
			{ n: 8, label: "Footer list", selector: '[data-slot="side-nav-foot"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Moves through the links and group toggles in order.", provenBy: "Keyboard" },
			{ keys: "Enter / Space", effect: "Opens or closes the focused group.", provenBy: "Keyboard" },
			{ keys: "Arrow right (left in RTL)", effect: "Opens a rail item's flyout and focuses its first link.", provenBy: "Keyboard" },
			{ keys: "Arrow down / up, Home / End", effect: "Moves between the links of an open flyout.", provenBy: "Keyboard" },
			{ keys: "Escape, Arrow left (right in RTL)", effect: "Closes the flyout and returns focus to its rail item.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "expanded", classes: "rows --au-row-h (40 px, 44 coarse), children subitemHeight: compact 32 px, regular --au-option-h (36 px), row --au-row-h, all 44 coarse", guard: "side-nav.test.ts" },
			{ size: "rail", classes: "4rem wide, 6rem with labels; items --au-hit-min (44 px)", guard: "side-nav.spec.ts" },
		],
		tokens: [
			"--au-app-shell-nav-ink",
			"--au-app-shell-nav-ink-muted",
			"--au-app-shell-nav-hover-fill",
			"--au-app-shell-nav-press-fill",
			"--au-app-shell-nav-focus-ring",
			"--au-app-shell-nav-active-fill",
			"--au-app-shell-nav-active-ink",
			"--au-app-shell-nav-indicator",
			"--au-app-shell-nav-radius",
			"--au-app-shell-nav-subitem-height",
			"--au-app-shell-rail-width",
			"--au-app-shell-nav-surface",
		],
		related: ["Components/Status & identity/BrandMark"],
		guards: [
			"packages/svelte/src/lib/components/ui/side-nav/side-nav.test.ts",
			"packages/svelte/src/lib/components/ui/side-nav/side-nav.binding.test.ts",
			"apps/docs/tests/kit/side-nav.spec.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Page frames/SideNav",
		component: SideNav,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			layout: { control: "inline-radio", options: ["expanded", "rail", "drawer"] },
			railLabels: { control: "inline-radio", options: ["always", "touch", "never"] },
			navMark: { control: "inline-radio", options: ["tint", "ink", "bar"] },
			// Named as a string: read from the prop, the type is a list, and a length from the URL would be dropped.
			subitemHeight: { control: "text", type: "string" },
		},
		args: { items: FIELD_NAV, layout: "expanded", railLabels: "always", navMark: "tint", subitemHeight: "compact" },
	});

	const NAV_MARKS = ["tint", "ink", "bar"] as const;
	const SUBITEM_HEIGHTS = ["compact", "regular", "row", "1.75rem"] as const;
	/** Where the mark is shown: on a top-level row and on a child. */
	const MARKED = [["top", "/invoices"], ["child", "/jobs/open"]] as const;

	const FORCED = [
		["Rest", undefined],
		["Hover", "hover"],
		["Focus", "focus-visible"],
		["Pressed", "active"],
	] as const;

	/** The same items with a label that takes three lines in a rail. */
	const RAIL_NAV = LONG_WORD_NAV.map((item) =>
		item.id === "checks" ? { ...item, label: "Checks before the winter season" } : item,
	);
</script>

<script lang="ts">
	/** Each story keeps its own page, so a click on a link moves the current item. */
	const pages = $state<Record<string, URL>>({});
	const pageOf = (key: string, start: string) => pages[key] ?? fieldUrl(start);
	/** A distinct landmark name per nav, so a story with several passes the landmark-unique rule. */
	const labelOf = (key: string) => {
		const words = key.replace(/-/g, " ");
		return words.charAt(0).toUpperCase() + words.slice(1);
	};
	const follow = (key: string) => (e: MouseEvent) => {
		const a = (e.target as Element).closest("a[href]");
		const href = a?.getAttribute("href");
		if (!href || a?.hasAttribute("target")) return;
		pages[key] = fieldUrl(href);
	};
</script>

{#snippet sidebar(key: string, start: string, items = FIELD_NAV, width = "w-64")}
	<div class="{width} max-w-full rounded-xl bg-(--au-surface) p-3">
		<SideNav {items} aria-label={labelOf(key)} url={pageOf(key, start)} onclick={follow(key)} />
	</div>
{/snippet}

{#snippet railFrame(key: string, start: string, railLabels: "always" | "touch" | "never" = "always")}
	<div class="h-[30rem] max-h-full rounded-xl bg-(--au-surface)">
		<SideNav items={FIELD_NAV} aria-label={labelOf(key)} layout="rail" {railLabels} url={pageOf(key, start)} onclick={follow(key)} />
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="flex min-h-[32rem] max-w-full rounded-xl bg-(--au-surface) {args.layout === 'rail' ? '' : 'w-64 p-3'}">
			<SideNav {...args} url={pageOf("playground", "/jobs/open")} onclick={follow("playground")} />
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				{@render sidebar("overview", "/jobs/open", FIELD_NAV_SECTIONS)}
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}{@render sidebar("anatomy", "/jobs/open", FIELD_NAV_SECTIONS)}{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-8">
			<!-- Interaction states of one link, forced so they can be compared side by side. -->
			<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-6">
				{#each FORCED as [label, force] (label)}
					<figure class="m-0 flex flex-col gap-1.5">
						<div class="side-nav-forced rounded-xl bg-(--au-surface) p-3" data-force-state={force}>
							<SideNav aria-label={label} items={FIELD_NAV.slice(3, 4)} url={fieldUrl("/")} />
						</div>
						<figcaption class="text-meta text-ink-500">{label}</figcaption>
					</figure>
				{/each}
			</div>
			<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-6">
				<figure class="m-0 flex flex-col gap-1.5">
					{@render sidebar("current", "/jobs/open")}
					<figcaption class="text-meta text-ink-500">Current child, its group held open</figcaption>
				</figure>
				<figure class="m-0 flex flex-col gap-1.5">
					{@render sidebar("represents", "/sites/12")}
					<figcaption class="text-meta text-ink-500">Current through represents (/sites/12 is Customers)</figcaption>
				</figure>
				<figure class="m-0 flex flex-col gap-1.5">
					{@render sidebar("sections", "/reports/month", FIELD_NAV_SECTIONS)}
					<figcaption class="text-meta text-ink-500">Sections, children that never collapse, footer items</figcaption>
				</figure>
				<figure class="m-0 flex flex-col gap-1.5">
					{@render sidebar("edges", "/approvals", FIELD_NAV_EDGES)}
					<figcaption class="text-meta text-ink-500">Badges in every tone, a capped count, a long label</figcaption>
				</figure>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" tags={["!dev"]}
	play={async ({ canvasElement, userEvent }) => {
		const root = canvasElement as HTMLElement;
		const toggle = root.querySelector<HTMLButtonElement>('[data-layout="expanded"] [data-slot="side-nav-toggle"]');
		await expect(toggle).toBeTruthy();
		toggle!.focus();
		const was = toggle!.getAttribute("aria-expanded");
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(toggle!.getAttribute("aria-expanded")).not.toBe(was));
		await userEvent.keyboard(" ");
		await waitFor(() => expect(toggle!.getAttribute("aria-expanded")).toBe(was));
		const trigger = root.querySelector<HTMLButtonElement>('[data-layout="rail"] [data-slot="side-nav-toggle"]');
		await expect(trigger).toBeTruthy();
		trigger!.focus();
		await userEvent.keyboard("{ArrowRight}");
		const flyout = document.getElementById(trigger!.getAttribute("aria-controls")!)!;
		await waitFor(() => expect(flyout.hidden).toBe(false));
		await waitFor(() => expect(flyout.contains(document.activeElement)).toBe(true));
		const first = document.activeElement;
		await userEvent.keyboard("{ArrowDown}");
		await expect(document.activeElement).not.toBe(first);
		await userEvent.keyboard("{End}");
		await userEvent.keyboard("{Home}");
		await expect(document.activeElement).toBe(first);
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(flyout.hidden).toBe(true));
		await expect(document.activeElement).toBe(trigger);
	}}
>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{@render sidebar("keyboard", "/")}
			{@render railFrame("keyboard-rail", "/")}
		</div>
	{/snippet}
</Story>

<Story name="Rail" exportName="Rail" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each ["always", "never"] as const as labels (labels)}
				<figure class="m-0 flex flex-col gap-1.5">
					{@render railFrame(`rail-${labels}`, "/invoices", labels)}
					<figcaption class="text-meta text-ink-500"><code>railLabels="{labels}"</code></figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Rail flyout" exportName="RailFlyout" tags={["!dev"]}
	play={async ({ canvasElement, userEvent }) => {
		const trigger = (canvasElement as HTMLElement).querySelector<HTMLButtonElement>('[data-slot="side-nav-toggle"]');
		trigger!.focus();
		await userEvent.keyboard("{ArrowRight}");
	}}
>
	{#snippet template()}
		<!-- Jobs holds the current page: its rail item wears the pill, its flyout title links to /jobs. -->
		{@render railFrame("flyout", "/jobs/scheduled")}
	{/snippet}
</Story>

<Story name="Rail nested" exportName="RailNested" tags={["!dev"]}>
	{#snippet template()}
		<!-- A flyout whose middle child is a closed group: its links are inert until the group opens. -->
		<div class="h-[30rem] max-h-full rounded-xl bg-(--au-surface)">
			<SideNav
				aria-label={labelOf("rail-nested")}
				layout="rail"
				url={pageOf("rail-nested", "/")}
				onclick={follow("rail-nested")}
				items={[
					{ id: "home", label: "Home", href: "/", match: "exact" },
					{
						id: "work",
						label: "Work",
						children: [
							{ id: "work-open", label: "Open", href: "/work/open" },
							{
								id: "work-archive",
								label: "Archive",
								children: [
									{ id: "work-2024", label: "2024", href: "/work/2024" },
									{ id: "work-2023", label: "2023", href: "/work/2023" },
								],
							},
							{ id: "work-done", label: "Done", href: "/work/done" },
						],
					},
					{ id: "other", label: "Other", children: [{ id: "other-a", label: "A", href: "/other/a" }] },
				]}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Drawer" exportName="Drawer" tags={["!dev"]}>
	{#snippet template()}
		<!-- The expanded list inside a panel: no flyouts, the same rows. -->
		<div class="w-80 max-w-full rounded-xl bg-(--au-surface-overlay) p-3 shadow-(--au-elev-3)" data-aurora-plane="overlay">
			<SideNav items={FIELD_NAV_SECTIONS} layout="drawer" url={pageOf("drawer", "/schedule")} onclick={follow("drawer")} />
		</div>
	{/snippet}
</Story>

<Story name="Local nav" exportName="LocalNav" tags={["!dev"]}>
	{#snippet template()}
		<!-- A rail beside a page whose own SideNav names no layout: it stays expanded. Its mark is `ink`, as a PageShell
		     sets it by itself: one place in the window wears the brand's tint. -->
		<div class="flex h-[30rem] max-w-full gap-4 rounded-xl bg-(--au-surface)">
			<SideNav items={FIELD_NAV} layout="rail" url={fieldUrl("/settings/team")} aria-label="Main" />
			<div class="w-56 p-3" data-testid="local-nav">
				<SideNav
					aria-label="Settings"
					navMark="ink"
					url={fieldUrl("/settings/team")}
					items={[
						{ id: "profile", label: "Profile", href: "/settings/profile" },
						{ id: "team", label: "Team", href: "/settings/team" },
						{ id: "billing", label: "Billing", href: "/settings/billing" },
					]}
				/>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Nav marks" exportName="NavMarks" tags={["!dev"]}>
	{#snippet template()}
		<!-- Each mark on a top-level row, on a child and in the rail: the row's box is the same with every one. -->
		<div class="flex flex-col gap-8">
			{#each NAV_MARKS as mark (mark)}
				<figure class="m-0 flex flex-col gap-1.5">
					<div class="flex flex-wrap items-start gap-6">
						{#each MARKED as [place, start] (place)}
							<div class="w-64 max-w-full rounded-xl bg-(--au-surface-raised) p-3">
								<SideNav items={FIELD_NAV} navMark={mark} aria-label={labelOf(`${mark}-${place}`)} url={pageOf(`${mark}-${place}`, start)} onclick={follow(`${mark}-${place}`)} />
							</div>
						{/each}
						<div class="rounded-xl bg-(--au-surface-raised)">
							<SideNav items={FIELD_NAV} layout="rail" navMark={mark} aria-label={labelOf(`${mark}-rail`)} url={pageOf(`${mark}-rail`, "/invoices")} onclick={follow(`${mark}-rail`)} />
						</div>
					</div>
					<figcaption class="text-meta text-ink-500"><code>navMark="{mark}"</code></figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Sub-item height" exportName="SubitemHeight" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each SUBITEM_HEIGHTS as height (height)}
				<figure class="m-0 flex w-64 max-w-full flex-col gap-1.5">
					<div class="rounded-xl bg-(--au-surface-raised) p-3">
						<SideNav items={FIELD_NAV} subitemHeight={height} aria-label={labelOf(`sub-items-${height}`)} url={pageOf(`sub-${height}`, "/jobs/open")} onclick={follow(`sub-${height}`)} />
					</div>
					<figcaption class="text-meta text-ink-500"><code>subitemHeight="{height}"</code></figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- A label that fits its row stands on one line, current or not; in the rail a word breaks where its soft hyphens say. -->
<Story name="Long labels" exportName="LongLabels" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each ["/subscriptions/rates", "/subscriptions/contracts"] as start (start)}
				<figure class="m-0 flex w-60 max-w-full flex-col gap-1.5">
					<div class="rounded-xl bg-(--au-surface-raised) p-3" data-panel={start}>
						<SideNav items={LONG_WORD_NAV} labelRoom="fit" aria-label={labelOf(`long-${start}`)} url={pageOf(`long-${start}`, start)} onclick={follow(`long-${start}`)} />
					</div>
					<figcaption class="text-meta text-ink-500"><code>labelRoom="fit"</code>, 240 px, current: <code>{start}</code></figcaption>
				</figure>
			{/each}
			<figure class="m-0 flex w-60 max-w-full flex-col gap-1.5">
				<div class="rounded-xl bg-(--au-surface-raised) p-3" data-panel="steady">
					<SideNav items={LONG_WORD_NAV} aria-label={labelOf("long-steady")} url={pageOf("long-steady", "/subscriptions/rates")} onclick={follow("long-steady")} />
				</div>
				<figcaption class="text-meta text-ink-500"><code>labelRoom="steady"</code>, the default: the bolder form's lines are always there</figcaption>
			</figure>
			{#each ["count", "dot"] as const as badge (badge)}
				<figure class="m-0 flex flex-col gap-1.5">
					<div class="w-fit rounded-xl bg-(--au-surface-raised)" data-rail-badge={badge}>
						<SideNav items={RAIL_NAV} layout="rail" railBadge={badge} aria-label={labelOf(`rail-${badge}`)} url={pageOf(`rail-${badge}`, "/checks")} onclick={follow(`rail-${badge}`)} />
					</div>
					<figcaption class="text-meta text-ink-500"><code>railBadge="{badge}"</code></figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A few top-level items, the rest grouped: the current page is found at a glance."
			badWhy="Every page at the top level: the list outgrows the screen and nothing reads as a group."
		>
			{#snippet good()}{@render sidebar("do", "/jobs/open", FIELD_NAV.slice(0, 4))}{/snippet}
			{#snippet bad()}
				<div class="w-64 max-w-full rounded-xl bg-(--au-surface) p-3">
					<SideNav
						aria-label="Flat list"
						url={fieldUrl("/jobs/open")}
						items={[...FIELD_NAV.slice(0, 1), ...(FIELD_NAV[1].children ?? []), ...FIELD_NAV.slice(2, 4)]}
					/>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<!-- Mirrored: the toggle at the inline end, children indented from the right, the flyout opens to the left with ArrowLeft. -->
		<div dir="rtl" class="flex flex-wrap items-start gap-6">
			{@render sidebar("rtl", "/jobs/open")}
			{@render railFrame("rtl-rail", "/jobs/open")}
		</div>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		<div data-fit-part="narrow" class="w-[320px] max-w-full" style="container-type: inline-size">
			{@render sidebar("narrow", "/invoices", FIELD_NAV_EDGES, "w-full")}
		</div>
	{/snippet}
</Story>

<Story name="Zoom" exportName="Zoom" tags={["!dev"]}>
	{#snippet template()}
		<!-- Text at 200 % in a 320 px column (WCAG 1.4.4, 1.4.10): labels wrap, never truncate. -->
		<div class="w-[320px] max-w-full" style="font-size: 200%">
			{@render sidebar("zoom", "/jobs/open", FIELD_NAV, "w-full")}
		</div>
	{/snippet}
</Story>

<style>
	/* The forced states of the States story: the same hooks the component reads, on demand. */
	.side-nav-forced[data-force-state~="hover"] :global([data-slot="side-nav-link"]) {
		background: var(--au-app-shell-nav-hover-fill, var(--au-state-hover));
	}
	.side-nav-forced[data-force-state~="active"] :global([data-slot="side-nav-link"]) {
		background: var(--au-app-shell-nav-press-fill, var(--au-state-press));
	}
	.side-nav-forced[data-force-state~="focus-visible"] :global([data-slot="side-nav-link"]) {
		outline: 2px solid var(--au-app-shell-nav-focus-ring, var(--au-focus-ring));
		outline-offset: -2px;
	}
</style>
