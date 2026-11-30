<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import * as Dialog from "./index.js";
	import { Button } from "../button/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import PartTree from "$kit/handbuch/PartTree.svelte";
	import OverlayFrame from "./OverlayFrame.svelte";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { FRAMED } from "../overlay-motion/framed.js";

	// Part usage measured on 2026-09-29 by grepping
	// `<Dialog.Part` outside the family's own folder and outside stories; the
	// numbers are call sites, not files. A zero means "exported, but consumed only inside the
	// family": dialog-content.svelte renders Portal and Overlay itself. They are
	// composition internals, not deletion candidates, and the page says which.
	const PARTS = [
		{ name: "Dialog.Root", depth: 0, role: "holds the open state, bindable — 10 call sites" },
		{ name: "Dialog.Portal", depth: 1, role: "rendered by Content — 0 direct callers" },
		{ name: "Dialog.Overlay", depth: 2, states: ["open", "closed"], role: "the scrim, rendered by Content — 0 direct callers" },
		{ name: "Dialog.Content", depth: 2, states: ["open", "closed"], role: "focus trap, Esc, motion — 10 call sites" },
		{ name: "Dialog.Header", depth: 3, role: "stack for title and description — 6 call sites" },
		{ name: "Dialog.Title", depth: 4, role: "names the dialog — 10 call sites" },
		{ name: "Dialog.Description", depth: 4, role: "describes it — 10 call sites" },
		{ name: "Dialog.Footer", depth: 3, role: "action row: Abbrechen then the act, right-aligned; equal widths only for two peer acts — 5 call sites" },
		{ name: "Dialog.Close", depth: 3, role: "closes from inside — 11 call sites in 6 files" },
	];

	const kit: KitParameters = {
		importLine: 'import * as Dialog from "@aurora/svelte/dialog";',
		status: "stable",
		purpose: "The surface that really halts the page: a focus trap, Esc, the one scrim, and on a phone a sheet docked to the thumb.",
		lineage: "bits-ui",
		source: "packages/svelte/src/lib/components/ui/dialog/dialog-content.svelte",
		anatomy: [
			{ n: 1, label: "Scrim", selector: '[data-slot="dialog-overlay"]' },
			{ n: 2, label: "Surface", selector: '[data-slot="dialog-content"]' },
			{ n: 3, label: "Header", selector: '[data-slot="dialog-header"]' },
			{ n: 4, label: "Footer", selector: '[data-slot="dialog-footer"]' },
			{ n: 5, label: "Close", selector: '[data-overlay-close="dialog"]' },
		],
		keymap: [
			{ keys: "Esc", effect: "Closes the dialog. Comes from bits-ui.", provenBy: "Keyboard" },
			{ keys: "Tab / Shift+Tab", effect: "Cycles INSIDE the dialog — the focus trap is the reason this family exists.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "sm", classes: "sm:max-w-[25rem] (400 px)", guard: "dialog.test.ts" },
			{ size: "md (default)", classes: "sm:max-w-[32.5rem] (520 px), p-6 from sm, p-5 docked", guard: "dialog.test.ts" },
			{ size: "lg", classes: "sm:max-w-[40rem] (640 px), for a table or a list", guard: "dialog.test.ts" },
			{ size: "below sm", classes: "inset-x-0 bottom-0, top corners only, max-h calc(100dvh - 3rem), sticky footer", guard: "overlay-canon.test.ts" },
			{ size: "placement top", classes: "every width: mx-auto, w calc(100% - 2rem), top max(1rem, 12vh), hugs its content; for a command palette", guard: "dialog.test.ts" },
		],
		tokens: ["--popover", "--popover-foreground", "--overlay-scrim", "--elev-4", "--overlay-radius", "--overlay-radius-docked", "--ease-spring", "--dur-overlay"],
		related: ["Patterns/Confirm", "Components/Overlays/ConfirmDialog", "Components/Overlays/Sheet"],
		guards: ["tests/unit/overlay-canon.test.ts", "packages/svelte/src/lib/components/ui/dialog/dialog.test.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-10-26",
				ruling:
					"size sm/md/lg, 24 px padding (= --card-pad), --elev-4 instead of a ring, the overlay corner knob; below sm the dialog docks to the bottom edge with a sticky footer, the act last; one spring, the overshoot gone; the 44 px close became a 32 px CloseButton with a touch hit area, centred on the title line.",
				ref: "dialog-content.svelte, dialog-footer.svelte",
			},
			{
				date: "2026-09-08",
				ruling: "Contract tests: our wrapper must not switch off bits-ui's aria-labelledby, Escape-closes or focus return, and every Dialog.Content caller must also render a Dialog.Title.",
			},
			{
				date: "2026-09-08",
				ruling: "Eleven dead overlay parts go; what stayed, stayed with a reason.",
			},
			{
				date: "2026-08-14",
				ruling: "One scrim, one motion, one close button for every overlay family.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Overlays/Dialog",
		component: Dialog.Root,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			open: { control: "boolean" },
			// bits-ui's own typings describe these for the popover; say what
			// they mean on a dialog.
			onOpenChange: {
				description:
					"Called with the new open state whenever the dialog opens or closes: the trigger, Esc, the scrim, the X or a footer button.",
			},
			onOpenChangeComplete: {
				description: "Called with the open state once the dialog's open or close motion has finished.",
			},
		},
		args: { open: false },
	});
</script>

<script lang="ts">
	// One piece of state per story. Dialog.Root binds `open`, so a shared flag
	// would let two specimens on the same docs page open each other.
	let playgroundOpen = $state(false);
	let statesOpen = $state(false);
	let keyboardOpen = $state(false);
	let anatomyOpen = $state(true);
	let sizesOpen = $state(true);
	let stageOpen = $state(true);
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template()}
		<Dialog.Root bind:open={playgroundOpen}>
			<Button onclick={() => (playgroundOpen = true)}>Kund:in anlegen</Button>
			<Dialog.Content>
				<Dialog.Header>
					<Dialog.Title>Kund:in anlegen</Dialog.Title>
					<Dialog.Description>
						Name und Anschrift reichen fürs Erste – die Rechnungsdaten kommen später dazu.
					</Dialog.Description>
				</Dialog.Header>
				<Dialog.Footer>
					<Button variant="ghost" size="cta" onclick={() => (playgroundOpen = false)}>Abbrechen</Button>
					<Button size="cta" onclick={() => (playgroundOpen = false)}>Kund:in anlegen</Button>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<!-- Framed and fitted, so the whole dialog shows at every width. -->
				<OverlayFrame fit height="12rem">
					{#snippet children(to)}
				<Dialog.Root bind:open={stageOpen}>
					<Dialog.Content portalProps={{ to }} {...FRAMED}>
						<Dialog.Header>
							<Dialog.Title>Kund:in anlegen</Dialog.Title>
							<Dialog.Description>Name und Anschrift reichen fürs Erste.</Dialog.Description>
						</Dialog.Header>
						<Dialog.Footer>
							<Button variant="ghost" size="cta">Abbrechen</Button>
							<Button size="cta">Kund:in anlegen</Button>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
					{/snippet}
				</OverlayFrame>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<!-- Framed: the dialog opens inside its own frame, so the docs page is never
     covered, trapped or scroll-locked by it. -->
<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<!-- Room for the pins, from the viewport, so 200 % text does not double it. -->
				<div class="px-[clamp(0.5rem,6vw,2.5rem)]"><OverlayFrame fit height="22rem">
					{#snippet children(to)}
				<Dialog.Root bind:open={anatomyOpen}>
					<Dialog.Content portalProps={{ to }} {...FRAMED}>
						<Dialog.Header>
							<Dialog.Title>Auslage ablehnen</Dialog.Title>
							<Dialog.Description>Julia bekommt eine Mail mit deiner Begründung.</Dialog.Description>
						</Dialog.Header>
						<Dialog.Footer>
							<Button variant="ghost" size="cta">Abbrechen</Button>
							<Button variant="critical" size="cta">Auslage ablehnen</Button>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
					{/snippet}
				</OverlayFrame></div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Part tree" exportName="PartTree" tags={["!dev"]}>
	{#snippet template()}<PartTree parts={PARTS} />{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!--
			A composite has no variant x size matrix. What it has is a frozen
			contract, and the honest chapter 04 is that contract as when/then rows
			with an evidence column — every claim pointing at the line that makes
			it true.
		-->
		<!-- Text, not a specimen: it follows the story's theme instead of a
		     Light and a Dark half, and below sm each row stacks (when, then,
		     evidence) so a phone reads sentences, not two-word columns. -->
		<table class="text-body w-full max-w-5xl text-left max-sm:block max-sm:[&_tbody]:block max-sm:[&_td]:p-0 max-sm:[&_thead]:sr-only max-sm:[&_tr]:grid max-sm:[&_tr]:gap-1 max-sm:[&_tr]:py-3 max-sm:[&_td:first-child]:font-semibold max-sm:[&_td:first-child]:text-ink-900">
			<thead class="text-ink-500">
				<tr class="border-b border-hairline">
					<th class="py-2 pr-4 font-semibold">When</th>
					<th class="py-2 pr-4 font-semibold">then</th>
					<th class="py-2 font-semibold">Evidence</th>
				</tr>
			</thead>
			<tbody class="align-top">
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">Content renders</td>
					<td class="py-2 pr-4">Portal and Overlay come with it; callers never write them</td>
					<td class="py-2 text-ink-500"><code>Dialog.Content</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">The viewport is narrower than sm (40rem)</td>
					<td class="py-2 pr-4">It docks to the bottom edge as a sheet: full width, top corners, safe-area padding, rises on the spring</td>
					<td class="py-2 text-ink-500"><code>overlayMotion(&#123; travel: "dock" &#125;)</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">The body is taller than the screen</td>
					<td class="py-2 pr-4">The body scrolls inside; the footer sticks to the bottom edge and draws its hairline only while content continues under it</td>
					<td class="py-2 text-ink-500"><code>Dialog.Footer, scrollEdge</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">A child is wider than the surface</td>
					<td class="py-2 pr-4">It shrinks instead of painting through the rounded edge</td>
					<td class="py-2 text-ink-500"><code>grid-cols-[minmax(0,1fr)]</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">The footer holds Abbrechen and the act</td>
					<td class="py-2 pr-4">Phone: stacked, the act last, nearest the thumb. From sm: one row, right-aligned; when the labels do not fit, the act wraps onto its own line above</td>
					<td class="py-2 text-ink-500"><code>Dialog.Footer</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">The footer holds two peer acts and no Abbrechen, and carries <code>equal</code></td>
					<td class="py-2 pr-4">Both buttons equally wide: unequal widths would read as a recommendation. Abbrechen plus one act, every confirm included, never takes <code>equal</code></td>
					<td class="py-2 text-ink-500"><code>Dialog.Footer equal</code></td>
				</tr>
				<tr>
					<td class="py-2 pr-4">showCloseButton stays at its default</td>
					<td class="py-2 pr-4">A 32 px CloseButton (44 px to the touch) sits in the corner, centred on the title's first line</td>
					<td class="py-2 text-ink-500"><code>CLOSE_PLACEMENT</code></td>
				</tr>
			</tbody>
		</table>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe"]}
			rule="Dialog: the overlay spring in (380ms), 150ms out on --ease-exit. Leaving is faster than arriving."
			ruleSource="ui/overlay-motion/index.ts"
		>
			{#snippet specimen()}
				<!-- A task dialog, not a confirm: a confirm is ConfirmDialog (the
				     typed Festschreibung lives there and in Patterns/Confirm). -->
				<Dialog.Root bind:open={statesOpen}>
					<Button variant="secondary" onclick={() => (statesOpen = true)}>Kund:in anlegen…</Button>
					<Dialog.Content>
						<form class="grid gap-4" onsubmit={(e) => { e.preventDefault(); statesOpen = false; }}>
							<Dialog.Header>
								<Dialog.Title>Kund:in anlegen</Dialog.Title>
								<Dialog.Description>Der Name reicht fürs Erste, Anschrift und Rechnungsdaten kommen später dazu.</Dialog.Description>
							</Dialog.Header>
							<FieldGroup label="Name" for="dialog-states-name">
								{#snippet children({ describedBy })}
									<Input id="dialog-states-name" class="w-full sm:w-[min(100%,20rem)]" autocomplete="organization" aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
							<Dialog.Footer>
								<Button variant="ghost" size="cta" onclick={() => (statesOpen = false)}>Abbrechen</Button>
								<Button type="submit" size="cta">Kund:in anlegen</Button>
							</Dialog.Footer>
						</form>
					</Dialog.Content>
				</Dialog.Root>
			{/snippet}
		</StatesRow>
		<p class="text-meta mt-3 text-ink-500">Asking before an act that cannot be undone? That is ConfirmDialog, with its consequence sentence and, for DSGVO and irreversible bulk acts, the typed phrase.</p>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	// bits-ui portals the content to document.body, OUTSIDE canvasElement, so
	// the dialog is looked up on the document rather than through `canvas`.
	// Two helpers rather than one with a boolean flag: a single function that
	// returns an element OR a boolean cannot be narrowed at the callsite, which
	// is exactly what svelte-check caught here.
	const SELECTOR = '[data-slot="dialog-content"]';

	function sleep(ms: number): Promise<void> {
		return new Promise((r) => setTimeout(r, ms));
	}

	async function waitForSurface(): Promise<HTMLElement> {
		for (let i = 0; i < 60; i++) {
			const el = document.querySelector<HTMLElement>(SELECTOR);
			if (el) return el;
			await sleep(25);
		}
		throw new Error("Dialog did not open within 1.5s");
	}

	async function waitUntilGone(): Promise<void> {
		for (let i = 0; i < 60; i++) {
			if (!document.querySelector(SELECTOR)) return;
			await sleep(25);
		}
		throw new Error("Escape must close the dialog");
	}

	await userEvent.click(canvas.getByRole("button", { name: "Kund:in anlegen" }));
	const surface = await waitForSurface();

	// The focus trap IS the reason this family exists: three hand-rolled
	// `fixed inset-0` confirms let Tab walk into the page behind them.
	await userEvent.tab();
	if (!surface.contains(document.activeElement)) {
		throw new Error("Tab must stay inside the dialog — the focus trap is the point");
	}

	await userEvent.keyboard("{Escape}");
	await waitUntilGone();
}}>
	{#snippet template()}
		<Dialog.Root bind:open={keyboardOpen}>
			<Button onclick={() => (keyboardOpen = true)}>Kund:in anlegen</Button>
			<Dialog.Content>
				<Dialog.Header>
					<Dialog.Title>Kund:in anlegen</Dialog.Title>
					<Dialog.Description>Name und Anschrift reichen fürs Erste.</Dialog.Description>
				</Dialog.Header>
				<Dialog.Footer>
					<Button variant="ghost" size="cta" onclick={() => (keyboardOpen = false)}>Abbrechen</Button>
					<Button size="cta" onclick={() => (keyboardOpen = false)}>Kund:in anlegen</Button>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	{/snippet}
</Story>

<!-- The three widths, each in its own frame (shown at the frame's own width only
     from sm; below sm every size docks full width). -->
<Story name="Widths" exportName="Widths">
	{#snippet template()}
		<div class="flex max-w-5xl flex-col gap-6">
			<p class="text-meta text-ink-500 sm:hidden">The widths apply from sm (40rem). On a phone every size docks full width, so the three frames below look alike on purpose.</p>
			{#each [["sm", "sm · 400 px · a short task, one or two fields"], ["md", "md · 520 px · the default"], ["lg", "lg · 640 px · a table or a list"]] as [size, label] (size)}
				<OverlayFrame fit height="22rem" {label}>
					{#snippet children(to)}
						<Dialog.Root bind:open={sizesOpen}>
							<Dialog.Content size={size as "sm" | "md" | "lg"} portalProps={{ to }} {...FRAMED}>
								<Dialog.Header>
									<Dialog.Title>Kund:in anlegen</Dialog.Title>
									<Dialog.Description>Der Name reicht fürs Erste, Anschrift und Rechnungsdaten kommen später dazu.</Dialog.Description>
								</Dialog.Header>
								<FieldGroup label="Name" for="dialog-widths-name-{size}">
									{#snippet children({ describedBy })}
										<Input id="dialog-widths-name-{size}" class="w-full sm:w-[min(100%,20rem)]" autocomplete="organization" aria-describedby={describedBy} />
									{/snippet}
								</FieldGroup>
								<Dialog.Footer>
									<Button variant="ghost" size="cta">Abbrechen</Button>
									<Button size="cta">Kund:in anlegen</Button>
								</Dialog.Footer>
							</Dialog.Content>
						</Dialog.Root>
					{/snippet}
				</OverlayFrame>
			{/each}
			<!-- placement="top": the command palette's dialog. It never docks, so
			     it looks the same in a phone's frame. -->
			<OverlayFrame fit height="22rem" label='placement="top" · lg · a command palette, hung from 12vh'>
				{#snippet children(to)}
					<Dialog.Root bind:open={sizesOpen}>
						<Dialog.Content size="lg" placement="top" showCloseButton={false} portalProps={{ to }} {...FRAMED}>
							<Dialog.Title class="sr-only">Suchen</Dialog.Title>
							<Input aria-label="Suchen" placeholder="Komponenten, Tokens, Begriffe suchen" />
						</Dialog.Content>
					</Dialog.Root>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A dialog halts the page, and that is right when nothing else should really go on: create, edit, confirm for good."
			badWhy="A list of actions in a dialog. That is a DropdownMenu — it needs no scrim, no focus trap and no Esc, and it costs the reader two clicks more than necessary."
		>
			{#snippet good()}
				<p class="text-xs text-ink-500">
					„Kund:in anlegen“ · „Auslage ablehnen“ · „Buchungsjahr festschreiben“ — each a
					decision that may halt the page.
				</p>
			{/snippet}
			{#snippet bad()}
				<p class="text-xs text-ink-500">
					„Bearbeiten · Duplizieren · Löschen“ as a dialog. Three ways out of one row are a
					menu, not a surface.
				</p>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
