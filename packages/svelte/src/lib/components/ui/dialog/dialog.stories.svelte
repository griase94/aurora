<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import type { Component } from "svelte";
	import Ban from "@lucide/svelte/icons/ban";
	import Building from "@lucide/svelte/icons/building-2";
	import CalendarDays from "@lucide/svelte/icons/calendar-days";
	import FolderKanban from "@lucide/svelte/icons/folder-kanban";
	import Hourglass from "@lucide/svelte/icons/hourglass";
	import Receipt from "@lucide/svelte/icons/receipt-euro";
	import type { Tone } from "../../../styles/tone.js";
	import * as Dialog from "./index.js";
	import { Button } from "../button/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import PartTree from "$kit/handbuch/PartTree.svelte";
	import OverlayFrame from "./OverlayFrame.svelte";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { Toaster, undoToast } from "../toast/index.js";
	import PolicyProbe from "../overlay/PolicyProbe.svelte";
	import { GRABBER, type OverlayGrabber } from "../overlay/policy.js";

	const GRABBERS: OverlayGrabber[] = ["all", "bottom-sheet", "none"];

	/** The header with a tile, case by case. */
	const LEADS: { label: string; title: string; description?: string; icon?: Component; tone?: Tone; style?: string; width?: string; short?: boolean; presentation?: "centered" | "fullscreen" }[] = [
		{ label: "No icon · the header as it is", title: "New customer", description: "The name is enough for now." },
		{ label: "icon · title and description", icon: Building, title: "New customer", description: "The name is enough for now." },
		{ label: "icon · a title alone", icon: FolderKanban, title: "New project" },
		{ label: 'tone="success" · a long description', icon: Receipt, tone: "success", title: "Record a payment", description: "The amount is booked on the day it arrived. An open invoice of the same amount is suggested, and you decide whether the two belong together." },
		{ label: 'tone="info"', icon: CalendarDays, tone: "info", title: "Plan a meeting", description: "Everyone invited gets a mail." },
		{ label: 'tone="warn"', icon: Hourglass, tone: "warn", title: "Overdue invoices", description: "Pick the ones that get a reminder." },
		{ label: 'tone="critical"', icon: Ban, tone: "critical", title: "Blocked customers", description: "Nobody here can order at the moment." },
		{ label: "20rem box · a title on several lines", icon: Building, title: "Customer with a different billing address", width: "20rem" },
		{ label: "20rem box · a long title and a description", icon: Building, title: "Customer with a different billing address", description: "Both addresses stand on the invoice.", width: "20rem" },
		{ label: "--au-overlay-head-tile · a colour of your own", icon: FolderKanban, title: "New project", description: "The same tile stands in the list of projects.", style: "--au-overlay-head-tile: var(--color-ink-900); --au-overlay-head-tile-ink: var(--card)" },
		{ label: "Centred · a title alone", icon: FolderKanban, title: "New project", presentation: "centered" },
		{ label: "Fullscreen · a title alone", icon: FolderKanban, title: "New project", width: "24rem", presentation: "fullscreen" },
		{ label: "A low window · a smaller tile", icon: Building, title: "New customer", description: "The name is enough for now.", short: true },
		{ label: "A low window · a title alone", icon: FolderKanban, title: "New project", short: true },
		{ label: "A low window, fullscreen", icon: FolderKanban, title: "New project", width: "24rem", short: true, presentation: "fullscreen" },
	];

	/** What a pull on a docked dialog does. */
	const DRAGS = [
		{ label: "dragToDismiss (default)", drag: true, text: "A pull closes it." },
		{ label: "dragToDismiss={false}", drag: false, text: "No grabber, no pull." },
		{ label: 'dragToDismiss="resist"', drag: "resist", text: "A pull gives way and springs back." },
	] as const;

	const FOOTERS = [
		{ label: "inline (default) · 24rem", width: "24rem", layout: "inline", act: "Create customer" },
		{ label: "inline · 24rem: a short act", width: "24rem", layout: "inline", act: "Send" },
		{ label: "inline · 20rem: a short act", width: "20rem", layout: "inline", act: "Send" },
		{ label: "inline · 20rem: the words do not fit side by side", width: "20rem", layout: "inline", act: "Create customer and send" },
		{ label: 'layout="stacked"', width: "24rem", layout: "stacked", act: "Create customer" },
		{ label: "equal · 20rem: two peers of one width", width: "20rem", layout: "inline", act: "Approve", peer: "Decline" },
	] as const;
	const EDGES = ["fade", "line", "both"] as const;
	/** Scrolls the region an element lies in to the middle of its contents. */
	const toTheMiddle = (node: HTMLElement) => {
		// `data-opens-at-choice` on it: the dialog does not put this Body back to its top.
		const sized = new ResizeObserver(() => {
			const region = node.closest<HTMLElement>("[data-scroll-region]");
			if (region) region.scrollTop = (region.scrollHeight - region.clientHeight) / 2;
		});
		sized.observe(node);
		return () => sized.disconnect();
	};

	// Every part of the family, in nesting order. A part nothing names directly
	// is still exported: Portal and Overlay come along as soon as Content renders.
	const PARTS = [
		{ name: "Dialog.Root", depth: 0, role: "holds the open state, bindable; renders no element" },
		{ name: "Dialog.Trigger", depth: 1, role: "the button that opens it; focus returns to it on close" },
		{ name: "Dialog.Portal", depth: 1, role: "rendered by Content, into the overlay portal in effect" },
		{ name: "Dialog.Overlay", depth: 2, states: ["open", "closed"], role: "the scrim, rendered by Content; transparent when nested" },
		{ name: "Dialog.Content", depth: 2, states: ["open", "closed"], role: "the surface: focus trap, dismissal, presentation, motion" },
		{ name: "Dialog.Header", depth: 3, role: "stack for title and description; pinned over a Body" },
		{ name: "Dialog.Title", depth: 4, role: "names the dialog; heading level 2 by default" },
		{ name: "Dialog.Description", depth: 4, role: "describes it, above all what cannot be undone" },
		{ name: "Dialog.Body", depth: 3, role: "the one scroll region of a long dialog" },
		{ name: "Dialog.Footer", depth: 3, role: "Cancel first, the act last; sticks to the bottom edge" },
		{ name: "Dialog.Close", depth: 3, role: "closes from inside; data-dialog-cancel reports cancel" },
	];

	const kit: KitParameters = {
		importLine: 'import * as Dialog from "@aurora/svelte/dialog";',
		status: "stable",
		purpose: "The surface that really halts the page: a focus trap, one scrim, dismissal with a reason, and on a phone a sheet docked to the thumb.",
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
			{ keys: "Esc", effect: "Dismisses the dialog (reason escape). Only the top layer of a nested stack closes. Refused while pending or not dismissible.", provenBy: "Keyboard" },
			{ keys: "Tab / Shift+Tab", effect: "Cycles inside the dialog; the page behind is out of reach.", provenBy: "Keyboard" },
			{ keys: "Enter / Space on the X", effect: "Dismisses the dialog (reason close-button); while pending the X stays focusable and refuses.", provenBy: "Keyboard" },
			{ keys: "Back (the system Back gesture or button)", effect: "Dismisses the dialog (reason back) where the browser has a CloseWatcher, and in every browser when historyEntry is set.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "sm", classes: "max-w 25rem, centred", guard: "dialog.test.ts" },
			{ size: "md (default)", classes: "max-w 32.5rem, centred; padding 1.5rem", guard: "dialog.test.ts" },
			{ size: "lg", classes: "max-w 40rem, for a table or a list", guard: "dialog.test.ts" },
			{ size: "docked (box under 40rem)", classes: "bottom edge, top corners only, padding 1.25rem, sticky footer, safe-area padding", guard: "overlay-canon.test.ts" },
			{ size: "placement top", classes: "every width: 1rem clear of the sides, hung from 12vh, hugs its content; for a command palette", guard: "dialog.test.ts" },
		],
		tokens: ["--popover", "--popover-foreground", "--au-scrim", "--elev-4", "--overlay-radius", "--overlay-radius-docked", "--ease-spring", "--dur-overlay", "--dialog-pad"],
		related: ["Foundations/Overlay", "Foundations/Overlay motion", "Components/Overlays/ConfirmDialog", "Components/Overlays/Sheet"],
		guards: ["tests/unit/overlay-canon.test.ts", "packages/svelte/src/lib/components/ui/dialog/dialog.test.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-12-15",
				ruling:
					"Dialog speaks the overlay foundation: Aurora-typed parts, a Trigger and a Body, presentation stamped as data-presentation, dismissal with a reason, Back, nesting by tree, a refusing pending state, and an OverlayScope that docks by its own width.",
			},
			{
				date: "2026-10-26",
				ruling:
					"size sm/md/lg, 24 px padding, --elev-4 instead of a ring, the overlay corner knob; below sm the dialog docks to the bottom edge with a sticky footer, the act last; one spring, the overshoot gone.",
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

	const SURFACE = '[data-slot="dialog-content"]';

	/** The open dialog surfaces, bottom first; bits-ui portals them to the body, outside `canvasElement`. */
	function surfaces(): HTMLElement[] {
		return [...document.querySelectorAll<HTMLElement>(SURFACE)];
	}

	/** Wait until `count` surfaces are open, the top one holds focus, and return them. */
	async function opened(count = 1): Promise<HTMLElement[]> {
		return waitFor(
			() => {
				const all = surfaces();
				if (all.length !== count) throw new Error(`Expected ${count} open dialog(s), found ${all.length}`);
				if (!all.at(-1)!.contains(document.activeElement)) throw new Error("Focus has not landed in the top dialog");
				return all;
			},
			{ timeout: 3000 },
		);
	}

	/** Wait until exactly `count` surfaces remain. */
	async function remaining(count: number): Promise<void> {
		await waitFor(
			() => {
				if (surfaces().length !== count) throw new Error(`Expected ${count} open dialog(s)`);
			},
			{ timeout: 3000 },
		);
	}
</script>

<script lang="ts">
	// One piece of state per story. Dialog.Root binds `open`, so a shared flag
	// would let two specimens on the same docs page open each other.
	let anatomyOpen = $state(true);
	let overviewOpen = $state(true);
	let widthsOpen = $state(true);
	let rtlOpen = $state(true);
	let longOpen = $state(true);
	let presentationsOpen = $state(true);
	let kioskOpen = $state(true);
	let shortOpen = $state(true);
	let dragOpen = $state(false);
	let dragDismissals = $state<string[]>([]);
	let statesDefault = $state(false);
	let statesPending = $state(false);
	let statesPendingBusy = $state(false);
	let statesMustAnswer = $state(false);
	let toastOpen = $state(false);
	let undone = $state(0);
	let nestedParent = $state(false);
	let nestedChild = $state(false);
	let nestedDismissals = $state<string[]>([]);

	/** A save that takes two seconds: the dialog refuses to leave meanwhile. */
	function save(): void {
		statesPendingBusy = true;
		setTimeout(() => {
			statesPendingBusy = false;
			statesPending = false;
		}, 2000);
	}

	const SHORT_FIELDS = ["Display name", "Billing email", "Phone"];
	const ROWS = Array.from({ length: 40 }, (_, i) => `Invoice INV-2026-${String(1001 + i).padStart(4, "0")}`);

	const FIELDS = ["Display name", "Street", "House number", "Postcode", "City", "Country", "Billing email", "Phone", "Notes for the team"];
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template()}
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}<Button {...props}>Create customer</Button>{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Header>
					<Dialog.Title>Create customer</Dialog.Title>
					<Dialog.Description>
						A name is enough for now. Address and billing details can follow later.
					</Dialog.Description>
				</Dialog.Header>
				<FieldGroup label="Name" for="dialog-playground-name">
					{#snippet children({ describedBy })}
						<Input id="dialog-playground-name" class="w-full" autocomplete="organization" aria-describedby={describedBy} />
					{/snippet}
				</FieldGroup>
				<Dialog.Footer>
					<Dialog.Close data-dialog-cancel>
						{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Cancel</Button>{/snippet}
					</Dialog.Close>
					<Dialog.Close>
						{#snippet child({ props })}<Button {...props} size="cta">Create customer</Button>{/snippet}
					</Dialog.Close>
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
				<OverlayFrame page fit height="12rem">
					{#snippet children(to)}
						<Dialog.Root bind:open={overviewOpen}>
							<Dialog.Content portal={to}>
								<Dialog.Header>
									<Dialog.Title>Create customer</Dialog.Title>
									<Dialog.Description>A name is enough for now.</Dialog.Description>
								</Dialog.Header>
								<Dialog.Footer>
									<Button variant="ghost" size="cta">Cancel</Button>
									<Button size="cta">Create customer</Button>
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
				<div class="px-[clamp(0.5rem,6vw,2.5rem)]">
					<OverlayFrame page fit height="22rem">
						{#snippet children(to)}
							<Dialog.Root bind:open={anatomyOpen}>
								<Dialog.Content portal={to}>
									<Dialog.Header>
										<Dialog.Title>Decline expense</Dialog.Title>
										<Dialog.Description>The submitter receives a note with your reason.</Dialog.Description>
									</Dialog.Header>
									<Dialog.Footer>
										<Button variant="ghost" size="cta">Cancel</Button>
										<Button variant="critical" size="cta">Decline expense</Button>
									</Dialog.Footer>
								</Dialog.Content>
							</Dialog.Root>
						{/snippet}
					</OverlayFrame>
				</div>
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
			contract, as when/then rows with an evidence column: every claim
			points at the part or prop that makes it true.
		-->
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
					<td class="py-2 pr-4">Portal and scrim come with it; callers never write them</td>
					<td class="py-2 text-ink-500"><code>Dialog.Content</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">The box (viewport or OverlayScope) is narrower than 40rem</td>
					<td class="py-2 pr-4">It docks to the bottom edge: full width, top corners, safe-area padding, rises on the spring. Wider, it is centred.</td>
					<td class="py-2 text-ink-500"><code>presentation="auto"</code>, <code>data-presentation</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">The body is taller than the screen</td>
					<td class="py-2 pr-4">Only <code>Dialog.Body</code> scrolls; header, X and footer stay pinned, and the body fades towards them while it continues there (<code>scrollEdge</code>: or a hairline)</td>
					<td class="py-2 text-ink-500"><code>Dialog.Body</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">The dialog is open</td>
					<td class="py-2 pr-4">Focus is trapped, the page behind is hidden from assistive technology, a toast stays pressable, focus returns to the trigger on close</td>
					<td class="py-2 text-ink-500"><code>Keyboard</code>, <code>overlay-contract</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">Esc, the scrim, the X, Cancel or Back dismisses</td>
					<td class="py-2 pr-4"><code>onDismiss</code> reports the first reason once per open cycle: <code>escape</code>, <code>outside</code>, <code>close-button</code>, <code>cancel</code>, <code>back</code></td>
					<td class="py-2 text-ink-500"><code>onDismiss</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4"><code>pending</code> is set</td>
					<td class="py-2 pr-4">Every dismissal refuses: the surface shakes once, the refusal is announced once, the X stays focusable with <code>aria-disabled</code></td>
					<td class="py-2 text-ink-500"><code>pending</code>, <code>data-refused</code></td>
				</tr>
				<tr class="border-b border-hairline">
					<td class="py-2 pr-4">A dialog is rendered inside another's Content</td>
					<td class="py-2 pr-4">One scrim shows; the parent steps back (<code>data-nested-open</code>); Esc closes the top layer only</td>
					<td class="py-2 text-ink-500"><code>Nested</code></td>
				</tr>
				<tr>
					<td class="py-2 pr-4">The footer holds Cancel and the act</td>
					<td class="py-2 pr-4">Docked: side by side, filling the row (<code>layout="stacked"</code>: a line each). From 40rem: one row, end-aligned. When the labels do not fit, the act wraps under Cancel</td>
					<td class="py-2 text-ink-500"><code>Dialog.Footer</code></td>
				</tr>
			</tbody>
		</table>
	{/snippet}
</Story>

<!-- States: the default open dialog, a request in flight (pending) and a dialog
     that must be answered (not dismissible, an alert). Each opens a real
     modal from its own button. -->
<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			<figure class="m-0 flex flex-col items-start gap-1">
				<Dialog.Root bind:open={statesDefault}>
					<Button variant="secondary" onclick={() => (statesDefault = true)}>Rename category…</Button>
					<Dialog.Content>
						<form class="grid gap-4" onsubmit={(e) => { e.preventDefault(); statesDefault = false; }}>
							<Dialog.Header>
								<Dialog.Title>Rename category</Dialog.Title>
								<Dialog.Description>The new name applies to every booking at once.</Dialog.Description>
							</Dialog.Header>
							<FieldGroup label="Name" for="dialog-states-name">
								{#snippet children({ describedBy })}
									<Input id="dialog-states-name" class="w-full" value="Seeds and seedlings" aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
							<Dialog.Footer>
								<Button variant="ghost" size="cta" onclick={() => (statesDefault = false)}>Cancel</Button>
								<Button type="submit" size="cta">Rename</Button>
							</Dialog.Footer>
						</form>
					</Dialog.Content>
				</Dialog.Root>
				<figcaption class="text-ink-500 text-xs">Open, dismissible</figcaption>
			</figure>

			<figure class="m-0 flex flex-col items-start gap-1">
				<Dialog.Root bind:open={statesPending}>
					<Button variant="secondary" onclick={() => (statesPending = true)}>Save changes…</Button>
					<Dialog.Content pending={statesPendingBusy}>
						<Dialog.Header>
							<Dialog.Title>Save changes</Dialog.Title>
							<Dialog.Description>Press Save, then try Esc, the scrim or the X: while the request runs, the dialog refuses.</Dialog.Description>
						</Dialog.Header>
						<Dialog.Footer>
							<Dialog.Close data-dialog-cancel>
								{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Cancel</Button>{/snippet}
							</Dialog.Close>
							<Button size="cta" disabled={statesPendingBusy} onclick={save}>{statesPendingBusy ? "Saving…" : "Save"}</Button>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
				<figcaption class="text-ink-500 text-xs">Pending: a request in flight</figcaption>
			</figure>

			<figure class="m-0 flex flex-col items-start gap-1">
				<Dialog.Root alert bind:open={statesMustAnswer}>
					<Button variant="secondary" onclick={() => (statesMustAnswer = true)}>Session expired…</Button>
					<Dialog.Content dismissible={false} initialFocus="auto">
						<Dialog.Header>
							<Dialog.Title>Session expired</Dialog.Title>
							<Dialog.Description>You were signed out after 30 minutes without activity. Sign in again to keep your changes.</Dialog.Description>
						</Dialog.Header>
						<Dialog.Footer>
							<Button size="cta" onclick={() => (statesMustAnswer = false)}>Sign in again</Button>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
				<figcaption class="text-ink-500 text-xs">Not dismissible: it must be answered</figcaption>
			</figure>
		</div>
		<p class="text-meta mt-3 max-w-[60ch] text-ink-500">Asking before an act that cannot be undone? That is ConfirmDialog, with its consequence sentence and, for irreversible bulk acts, the typed phrase.</p>
	{/snippet}
</Story>

<!-- The states of the chapter as stills: in flight, a refused form, a dialog
     that must be answered, a nested pair and long German words. -->
<Story name="Open states" exportName="OpenStates">
	{#snippet template()}
		<div class="grid max-w-5xl grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
			<OverlayFrame page fit height="24rem" label="pending · the X and Cancel wait with the act">
				{#snippet children(to)}
					<Dialog.Root open>
						<Dialog.Content portal={to} pending>
							<Dialog.Header>
								<Dialog.Title>Rename category</Dialog.Title>
								<Dialog.Description>The new name applies to every booking at once.</Dialog.Description>
							</Dialog.Header>
							<FieldGroup label="Name" for="dialog-open-pending">
								{#snippet children({ describedBy })}
									<Input id="dialog-open-pending" class="w-full" value="Seeds and seedlings" aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
							<Dialog.Footer>
								<Button variant="ghost" size="cta" disabled>Cancel</Button>
								<Button size="cta" pending>Rename</Button>
							</Dialog.Footer>
						</Dialog.Content>
					</Dialog.Root>
				{/snippet}
			</OverlayFrame>
			<OverlayFrame page fit height="24rem" label="An error in its form · the reason stands under the field">
				{#snippet children(to)}
					<Dialog.Root open>
						<Dialog.Content portal={to}>
							<Dialog.Header>
								<Dialog.Title>Rename category</Dialog.Title>
								<Dialog.Description>The new name applies to every booking at once.</Dialog.Description>
							</Dialog.Header>
							<FieldGroup label="Name" for="dialog-open-error" error="“Garden” exists already. Choose another name.">
								{#snippet children({ describedBy, invalid })}
									<Input id="dialog-open-error" class="w-full" value="Garden" aria-describedby={describedBy} aria-invalid={invalid} />
								{/snippet}
							</FieldGroup>
							<Dialog.Footer>
								<Button variant="ghost" size="cta">Cancel</Button>
								<Button size="cta">Rename</Button>
							</Dialog.Footer>
						</Dialog.Content>
					</Dialog.Root>
				{/snippet}
			</OverlayFrame>
			<OverlayFrame page fit height="24rem" label={"dismissible={false} · no X, it must be answered"}>
				{#snippet children(to)}
					<Dialog.Root alert open>
						<Dialog.Content portal={to} dismissible={false}>
							<Dialog.Header>
								<Dialog.Title>Session expired</Dialog.Title>
								<Dialog.Description>You were signed out after 30 minutes without activity. Sign in again to keep your changes.</Dialog.Description>
							</Dialog.Header>
							<Dialog.Footer>
								<Button size="cta">Sign in again</Button>
							</Dialog.Footer>
						</Dialog.Content>
					</Dialog.Root>
				{/snippet}
			</OverlayFrame>
			<OverlayFrame page fit height="24rem" label="A nested pair · one scrim, the parent stepped back">
				{#snippet children(to)}
					<Dialog.Root open>
						<Dialog.Content portal={to}>
							<Dialog.Header>
								<Dialog.Title>Edit customer</Dialog.Title>
								<Dialog.Description>Kranich Café · customer since 2024</Dialog.Description>
							</Dialog.Header>
							<FieldGroup label="Name" for="dialog-open-nested">
								{#snippet children({ describedBy })}
									<Input id="dialog-open-nested" class="w-full" value="Kranich Café" aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
							<Dialog.Root alert open>
								<Dialog.Footer>
									<Button variant="ghost" size="cta">Cancel</Button>
									<Button size="cta">Save</Button>
								</Dialog.Footer>
								<Dialog.Content portal={to} size="sm">
									<Dialog.Header>
										<Dialog.Title>Discard changes?</Dialog.Title>
										<Dialog.Description>Your edits to Kranich Café are lost.</Dialog.Description>
									</Dialog.Header>
									<Dialog.Footer>
										<Button variant="ghost" size="cta">Keep editing</Button>
										<Button variant="critical" size="cta">Discard changes</Button>
									</Dialog.Footer>
								</Dialog.Content>
							</Dialog.Root>
						</Dialog.Content>
					</Dialog.Root>
				{/snippet}
			</OverlayFrame>
			<div lang="de">
				<OverlayFrame page fit height="24rem" label="A long title and long labels">
					{#snippet children(to)}
						<Dialog.Root open>
							<Dialog.Content portal={to}>
								<Dialog.Header>
									<Dialog.Title>Zahlungserinnerung an alle Mitglieder senden</Dialog.Title>
									<Dialog.Description>Drei Mitglieder haben den Beitrag für 2026 noch nicht überwiesen.</Dialog.Description>
								</Dialog.Header>
								<Dialog.Footer>
									<Button variant="ghost" size="cta">Später noch einmal erinnern</Button>
									<Button size="cta">Zahlungserinnerung an alle Mitglieder senden</Button>
								</Dialog.Footer>
							</Dialog.Content>
						</Dialog.Root>
					{/snippet}
				</OverlayFrame>
			</div>
		</div>
	{/snippet}
</Story>

<!-- An icon in a tile beside the title: what kind of thing the dialog is
     about. One line runs through the tile, the title and the X. -->
<Story name="Icon tile" exportName="IconTile">
	{#snippet template()}
		<div class="grid max-w-5xl grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
			{#each LEADS as row (row.label)}
				<div style:width="min(100%, {row.width ?? '100%'})">
					<!-- A fullscreen dialog is as tall as its frame, so the frame cannot fit it. -->
					<OverlayFrame page fit={!row.short && row.presentation !== "fullscreen"} short={row.short} height={row.short ? "14rem" : "15rem"} label={row.label}>
						{#snippet children(to)}
							<Dialog.Root open>
								<Dialog.Content portal={to} presentation={row.presentation}>
									<Dialog.Header icon={row.icon} tone={row.tone} style={row.style}>
										<Dialog.Title>{row.title}</Dialog.Title>
										{#if row.description}<Dialog.Description>{row.description}</Dialog.Description>{/if}
									</Dialog.Header>
									<Dialog.Footer>
										<Button variant="ghost" size="cta">Cancel</Button>
										<Button size="cta">Save</Button>
									</Dialog.Footer>
								</Dialog.Content>
							</Dialog.Root>
						{/snippet}
					</OverlayFrame>
				</div>
			{/each}
			<div dir="rtl">
				<OverlayFrame page fit height="15rem" label="dir=rtl · the tile at the start, the X at the end">
					{#snippet children(to)}
						<Dialog.Root open>
							<Dialog.Content portal={to}>
								<Dialog.Header icon={Building}>
									<Dialog.Title>إنشاء عميل</Dialog.Title>
									<Dialog.Description>يكفي الاسم الآن.</Dialog.Description>
								</Dialog.Header>
								<Dialog.Footer>
									<Button variant="ghost" size="cta">إلغاء</Button>
									<Button size="cta">إنشاء عميل</Button>
								</Dialog.Footer>
							</Dialog.Content>
						</Dialog.Root>
					{/snippet}
				</OverlayFrame>
			</div>
			<OverlayFrame page fit height="15rem" label="leading · a part of your own in the tile's place">
				{#snippet children(to)}
					<Dialog.Root open>
						<Dialog.Content portal={to}>
							<Dialog.Header>
								{#snippet leading()}<span class="grid size-8 place-items-center rounded-full bg-secondary text-meta font-semibold text-ink-900" aria-hidden="true">MK</span>{/snippet}
								<Dialog.Title>Mara Klein</Dialog.Title>
							</Dialog.Header>
							<Dialog.Footer>
								<Button variant="ghost" size="cta">Cancel</Button>
								<Button size="cta">Save</Button>
							</Dialog.Footer>
						</Dialog.Content>
					</Dialog.Root>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent, step }) => {
		// bits-ui portals the content to document.body, OUTSIDE canvasElement, so
		// the dialog is looked up on the document rather than through `canvas`.
		const trigger = canvas.getByRole("button", { name: "Create customer" });

		await step("Opening moves focus inside and traps it", async () => {
			await userEvent.click(trigger);
			const [surface] = await opened();
			for (let i = 0; i < 6; i++) {
				await userEvent.tab();
				await expect(surface.contains(document.activeElement)).toBe(true);
			}
			for (let i = 0; i < 3; i++) {
				await userEvent.tab({ shift: true });
				await expect(surface.contains(document.activeElement)).toBe(true);
			}
		});

		await step("Esc closes it and focus returns to the trigger", async () => {
			await userEvent.keyboard("{Escape}");
			await remaining(0);
			await waitFor(() => expect(document.activeElement).toBe(trigger));
		});

		await step("An alert dialog starts on Cancel", async () => {
			const alertTrigger = canvas.getByRole("button", { name: "Discard draft…" });
			// The closed dialog hands the page its pointer back a moment after it
			// leaves; a click before that lands on `pointer-events: none`.
			await waitFor(() => expect(getComputedStyle(alertTrigger).pointerEvents).not.toBe("none"));
			await userEvent.click(alertTrigger);
			const [surface] = await opened();
			await expect(surface.getAttribute("role")).toBe("alertdialog");
			await waitFor(() => expect(document.activeElement?.hasAttribute("data-dialog-cancel")).toBe(true));
			await userEvent.keyboard("{Escape}");
			await remaining(0);
			await waitFor(() => expect(document.activeElement).toBe(alertTrigger));
		});
	}}
>
	{#snippet template()}
		<div class="flex flex-wrap gap-3">
			<Dialog.Root>
				<Dialog.Trigger>
					{#snippet child({ props })}<Button {...props}>Create customer</Button>{/snippet}
				</Dialog.Trigger>
				<Dialog.Content>
					<Dialog.Header>
						<Dialog.Title>Create customer</Dialog.Title>
						<Dialog.Description>A name is enough for now.</Dialog.Description>
					</Dialog.Header>
					<Input aria-label="Name" />
					<Dialog.Footer>
						<Dialog.Close data-dialog-cancel>
							{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Cancel</Button>{/snippet}
						</Dialog.Close>
						<Dialog.Close>
							{#snippet child({ props })}<Button {...props} size="cta">Create customer</Button>{/snippet}
						</Dialog.Close>
					</Dialog.Footer>
				</Dialog.Content>
			</Dialog.Root>
			<Dialog.Root alert>
				<Dialog.Trigger>
					{#snippet child({ props })}<Button {...props} variant="secondary">Discard draft…</Button>{/snippet}
				</Dialog.Trigger>
				<Dialog.Content>
					<Dialog.Header>
						<Dialog.Title>Discard draft</Dialog.Title>
						<Dialog.Description>The draft invoice INV-2026-0042 is deleted and cannot be restored.</Dialog.Description>
					</Dialog.Header>
					<Dialog.Footer>
						<Dialog.Close data-dialog-cancel>
							{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Keep draft</Button>{/snippet}
						</Dialog.Close>
						<Dialog.Close>
							{#snippet child({ props })}<Button {...props} variant="critical" size="cta">Discard draft</Button>{/snippet}
						</Dialog.Close>
					</Dialog.Footer>
				</Dialog.Content>
			</Dialog.Root>
		</div>
	{/snippet}
</Story>

<!-- The three widths, each in its own frame (shown at the frame's own width only
     from 40rem; below it every size docks full width). -->
<Story name="Widths" exportName="Widths">
	{#snippet template()}
		<div class="flex max-w-5xl flex-col gap-6">
			<p class="text-meta text-ink-500 sm:hidden">The widths apply from 40rem. Below it every size docks full width, so the three frames below look alike on purpose.</p>
			{#each [["sm", "sm · 25rem · a short task, one or two fields"], ["md", "md · 32.5rem · the default"], ["lg", "lg · 40rem · a table or a list"]] as [size, label] (size)}
				<OverlayFrame page fit height="22rem" {label}>
					{#snippet children(to)}
						<Dialog.Root bind:open={widthsOpen}>
							<Dialog.Content size={size as "sm" | "md" | "lg"} portal={to}>
								<Dialog.Header>
									<Dialog.Title>Create customer</Dialog.Title>
									<Dialog.Description>A name is enough for now. Address and billing details can follow later.</Dialog.Description>
								</Dialog.Header>
								<FieldGroup label="Name" for="dialog-widths-name-{size}">
									{#snippet children({ describedBy })}
										<Input id="dialog-widths-name-{size}" class="w-full" autocomplete="organization" aria-describedby={describedBy} />
									{/snippet}
								</FieldGroup>
								<Dialog.Footer>
									<Button variant="ghost" size="cta">Cancel</Button>
									<Button size="cta">Create customer</Button>
								</Dialog.Footer>
							</Dialog.Content>
						</Dialog.Root>
					{/snippet}
				</OverlayFrame>
			{/each}
			<!-- placement="top": the command palette's dialog. It never docks, so
			     it looks the same in a phone's frame. -->
			<OverlayFrame page fit height="22rem" label='placement="top" · lg · a command palette, hung from 12vh'>
				{#snippet children(to)}
					<Dialog.Root bind:open={widthsOpen}>
						<Dialog.Content size="lg" placement="top" showCloseButton={false} portal={to}>
							<Dialog.Title class="sr-only">Search</Dialog.Title>
							<Input aria-label="Search" placeholder="Search components, tokens, terms" />
						</Dialog.Content>
					</Dialog.Root>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<!-- Right to left: the X moves to the inline end (the left corner), the title
     keeps clear of it, the footer reads from the right. -->
<Story name="RTL" exportName="RTL">
	{#snippet template()}
		<div dir="rtl" class="flex max-w-5xl flex-col gap-6">
			<OverlayFrame page fit height="18rem" label="dir=rtl · the X sits in the inline-end corner">
				{#snippet children(to)}
					<Dialog.Root bind:open={rtlOpen}>
						<Dialog.Content portal={to}>
							<Dialog.Header>
								<Dialog.Title>إنشاء عميل</Dialog.Title>
								<Dialog.Description>يكفي الاسم الآن، ويمكن إضافة العنوان وبيانات الفوترة لاحقًا.</Dialog.Description>
							</Dialog.Header>
							<Dialog.Footer>
								<Button variant="ghost" size="cta">إلغاء</Button>
								<Button size="cta">إنشاء عميل</Button>
							</Dialog.Footer>
						</Dialog.Content>
					</Dialog.Root>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<!-- Nested by tree: the confirm is rendered INSIDE the parent's Content, so it
     shares one scrim and the parent steps back. Real modals, closed at load. -->
<Story
	name="Nested"
	exportName="Nested"
	play={async ({ canvas, userEvent, step }) => {
		const trigger = canvas.getByRole("button", { name: "Edit customer" });

		await step("The parent opens", async () => {
			await userEvent.click(trigger);
			await opened(1);
		});

		await step("The confirm opens inside it: one visible scrim, the parent steps back", async () => {
			await userEvent.click(document.querySelector<HTMLElement>('[data-slot="dialog-footer"] [data-nested-trigger]')!);
			const [parent, child] = await opened(2);
			await waitFor(() => expect(parent.hasAttribute("data-nested-open")).toBe(true));
			await expect(child.hasAttribute("data-nested-open")).toBe(false);
			const visible = [...document.querySelectorAll<HTMLElement>('[data-slot="dialog-overlay"]')].filter((scrim) => {
				const bg = getComputedStyle(scrim).backgroundColor;
				return bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent";
			});
			await expect(visible.length).toBe(1);
		});

		await step("Esc closes the top layer only", async () => {
			await userEvent.keyboard("{Escape}");
			await remaining(1);
			await waitFor(() => expect(surfaces()[0]!.hasAttribute("data-nested-open")).toBe(false));
			await userEvent.keyboard("{Escape}");
			await remaining(0);
			await waitFor(() => expect(document.activeElement).toBe(trigger));
		});
	}}
>
	{#snippet template()}
		<Dialog.Root bind:open={nestedParent}>
			<Dialog.Trigger>
				{#snippet child({ props })}<Button {...props}>Edit customer</Button>{/snippet}
			</Dialog.Trigger>
			<Dialog.Content onDismiss={({ reason }) => (nestedDismissals = [...nestedDismissals, reason])}>
				<Dialog.Header>
					<Dialog.Title>Edit customer</Dialog.Title>
					<Dialog.Description>Kranich Café · customer since 2024</Dialog.Description>
				</Dialog.Header>
				<FieldGroup label="Name" for="dialog-nested-name">
					{#snippet children({ describedBy })}
						<Input id="dialog-nested-name" class="w-full" value="Kranich Café" aria-describedby={describedBy} />
					{/snippet}
				</FieldGroup>
				<!-- The confirm sits inside the parent's Content: that is what nests it. -->
				<Dialog.Root alert bind:open={nestedChild}>
					<Dialog.Footer>
						<Dialog.Trigger data-nested-trigger class="me-auto">
							{#snippet child({ props })}<Button {...props} variant="critical-subtle" size="cta">Delete customer…</Button>{/snippet}
						</Dialog.Trigger>
						<Dialog.Close data-dialog-cancel>
							{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Cancel</Button>{/snippet}
						</Dialog.Close>
						<Dialog.Close>
							{#snippet child({ props })}<Button {...props} size="cta">Save</Button>{/snippet}
						</Dialog.Close>
					</Dialog.Footer>
					<Dialog.Content size="sm">
						<Dialog.Header>
							<Dialog.Title>Delete Kranich Café?</Dialog.Title>
							<Dialog.Description>The customer and its 14 bookings are removed for good.</Dialog.Description>
						</Dialog.Header>
						<Dialog.Footer>
							<Dialog.Close data-dialog-cancel>
								{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Keep customer</Button>{/snippet}
							</Dialog.Close>
							<Button
								variant="critical"
								size="cta"
								onclick={() => {
									nestedChild = false;
									nestedParent = false;
								}}>Delete customer</Button
							>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
			</Dialog.Content>
		</Dialog.Root>
		<p class="text-meta mt-3 text-ink-500" aria-live="polite">Dismissals of the parent so far: {nestedDismissals.length ? nestedDismissals.join(", ") : "none"}</p>
	{/snippet}
</Story>

<!-- A long form: Dialog.Body scrolls, the header with the X and the footer
     stay pinned. -->
<Story name="Long form" exportName="LongForm">
	{#snippet template()}
		<!-- Never taller than the window, so a short window shows short mode. -->
		<OverlayFrame page short height="min(32rem, calc(100dvh - 4rem))" label="Dialog.Body scrolls; header, X and footer stay in place">
			{#snippet children(to)}
				<Dialog.Root bind:open={longOpen}>
					<Dialog.Content portal={to} size="lg" class="max-h-[calc(100%-2rem)] data-short:max-h-[calc(100%-1rem)]">
						<Dialog.Header>
							<Dialog.Title>Customer details</Dialog.Title>
							<Dialog.Description>Everything below scrolls; this header does not.</Dialog.Description>
						</Dialog.Header>
						<Dialog.Body>
							{#each FIELDS as label, i (label)}
								<FieldGroup {label} for="dialog-long-{i}">
									{#snippet children({ describedBy })}
										<Input id="dialog-long-{i}" class="w-full" aria-describedby={describedBy} />
									{/snippet}
								</FieldGroup>
							{/each}
						</Dialog.Body>
						<Dialog.Footer>
							<Button variant="ghost" size="cta">Cancel</Button>
							<Button size="cta">Save customer</Button>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
			{/snippet}
		</OverlayFrame>
	{/snippet}
</Story>

<!-- Short viewport: a box under 30rem tall (400 % zoom, a phone in landscape).
     Nothing pinned but the X, a compact header, the footer one row at the end. -->
<Story name="Short viewport" exportName="ShortViewport">
	{#snippet template()}
		<div class="flex max-w-5xl flex-col gap-6">
			<p class="text-meta text-ink-500">Every frame is 16rem tall: under 30rem the dialog stamps <code>data-short</code> and the whole surface scrolls as one.</p>
			{#each [
				{ label: "22rem x 16rem box: docked, short", width: "22rem", presentation: "auto" },
				{ label: "44rem x 16rem box: centred, short", width: "44rem", presentation: "auto" },
				{ label: "21rem x 16rem box: fullscreen, short", width: "21rem", presentation: "fullscreen" },
			] as row (row.label)}
				<div style:width="min(100%, {row.width})">
					<OverlayFrame page short height="16rem" label={row.label}>
						{#snippet children(to)}
							<Dialog.Root bind:open={shortOpen}>
								<Dialog.Content
									portal={to}
									presentation={row.presentation as "auto" | "fullscreen"}
									class={row.presentation === "auto" ? "max-h-[calc(100%-1rem)]" : undefined}
								>
									<Dialog.Header>
										<Dialog.Title>Edit customer</Dialog.Title>
										<Dialog.Description>The description stays, however short the window.</Dialog.Description>
									</Dialog.Header>
									<Dialog.Body>
										{#each SHORT_FIELDS as label, i (label)}
											<FieldGroup {label} for="dialog-short-{row.width}-{i}">
												{#snippet children({ describedBy })}
													<Input id="dialog-short-{row.width}-{i}" class="w-full" aria-describedby={describedBy} />
												{/snippet}
											</FieldGroup>
										{/each}
									</Dialog.Body>
									<Dialog.Footer>
										<Button variant="ghost" size="cta">Cancel</Button>
										<Button size="cta">Save</Button>
									</Dialog.Footer>
								</Dialog.Content>
							</Dialog.Root>
						{/snippet}
					</OverlayFrame>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Drag to dismiss: a docked dialog wears a grabber; pull it down 96 px (or
     flick) to close. Docked here at every width, so a mouse can try it. The
     arg compares the grabber policy's three options. -->
<Story
	name="Drag"
	exportName="Drag"
	args={{ grabber: GRABBER }}
	argTypes={{
		grabber: {
			control: "radio",
			options: GRABBERS,
			description: "Which bottom surfaces wear a grabber and take a drag to dismiss (the overlay policy).",
		},
	}}
>
	{#snippet template(args)}
		{@const grabber = (args["grabber"] as OverlayGrabber | undefined) ?? GRABBER}
		<!-- The policy is read once per component: a new value mounts a new probe. -->
		{#key grabber}
			<PolicyProbe policy={{ grabber }}>
				<div class="flex max-w-xl flex-col gap-3">
					<Dialog.Root bind:open={dragOpen}>
						<Dialog.Trigger>
							{#snippet child({ props })}<Button {...props}>Filter invoices</Button>{/snippet}
						</Dialog.Trigger>
						<Dialog.Content presentation="docked" onDismiss={({ reason }) => (dragDismissals = [...dragDismissals, reason])}>
							<Dialog.Header>
								<Dialog.Title>Filter invoices</Dialog.Title>
								<Dialog.Description>Pull the grabber down to close, or press Esc.</Dialog.Description>
							</Dialog.Header>
							<FieldGroup label="Customer" for="dialog-drag-customer">
								{#snippet children({ describedBy })}
									<Input id="dialog-drag-customer" class="w-full" aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
							<Dialog.Footer>
								<Dialog.Close data-dialog-cancel>
									{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Cancel</Button>{/snippet}
								</Dialog.Close>
								<Dialog.Close>
									{#snippet child({ props })}<Button {...props} size="cta">Apply</Button>{/snippet}
								</Dialog.Close>
							</Dialog.Footer>
						</Dialog.Content>
					</Dialog.Root>
					<p class="text-meta m-0 text-ink-500" aria-live="polite" data-drag-dismissals={dragDismissals.join(" ")}>Dismissals so far: {dragDismissals.length ? dragDismissals.join(", ") : "none"}</p>
					<!-- A long page under the scrim, so the drag runs over real content. -->
					<ul class="m-0 flex list-none flex-col gap-2 p-0" data-drag-page>
						{#each ROWS as row (row)}
							<li class="flex items-center justify-between rounded-control bg-card px-4 py-3 shadow-elev-1">
								<span class="text-body text-ink-900">{row}</span>
								<span class="text-meta text-ink-500 tabular-nums">Draft</span>
							</li>
						{/each}
					</ul>
				</div>
			</PolicyProbe>
		{/key}
	{/snippet}
</Story>

<!-- What a docked dialog shows when a pull may not close it: the default,
     nothing, or a grabber that gives way and springs back. Real dialogs, so a
     mouse can pull them. -->
<Story name="Drag choices" exportName="DragChoices">
	{#snippet template()}
		<div class="flex flex-wrap gap-3">
			{#each DRAGS as row (row.label)}
				<Dialog.Root>
					<Dialog.Trigger>
						{#snippet child({ props })}<Button {...props} variant="secondary">{row.label}</Button>{/snippet}
					</Dialog.Trigger>
					<Dialog.Content presentation="docked" dragToDismiss={row.drag}>
						<Dialog.Header>
							<Dialog.Title>New customer</Dialog.Title>
							<Dialog.Description>{row.text}</Dialog.Description>
						</Dialog.Header>
						<FieldGroup label="Name" for="dialog-drag-{String(row.drag)}">
							{#snippet children({ describedBy })}
								<Input id="dialog-drag-{String(row.drag)}" class="w-full" aria-describedby={describedBy} />
							{/snippet}
						</FieldGroup>
						<Dialog.Footer>
							<Dialog.Close data-dialog-cancel>
								{#snippet child({ props })}<Button {...props} variant="ghost" size="cta">Cancel</Button>{/snippet}
							</Dialog.Close>
							<Dialog.Close>
								{#snippet child({ props })}<Button {...props} size="cta">Create customer</Button>{/snippet}
							</Dialog.Close>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
			{/each}
		</div>
		<div class="mt-6 grid max-w-5xl grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-3">
			{#each DRAGS as row (row.label)}
				<OverlayFrame page fit height="18rem" label={row.label}>
					{#snippet children(to)}
						<Dialog.Root open>
							<Dialog.Content presentation="docked" dragToDismiss={row.drag} portal={to}>
								<Dialog.Header>
									<Dialog.Title>New customer</Dialog.Title>
									<Dialog.Description>{row.text}</Dialog.Description>
								</Dialog.Header>
								<Dialog.Footer>
									<Button variant="ghost" size="cta">Cancel</Button>
									<Button size="cta">Create customer</Button>
								</Dialog.Footer>
							</Dialog.Content>
						</Dialog.Root>
					{/snippet}
				</OverlayFrame>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Two actions on a phone: a row, the row that breaks, a line each, and two peers. -->
<Story name="Phone footer" exportName="PhoneFooter" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each FOOTERS as row (row.label)}
				<div style:width="min(100%, {row.width})">
					<OverlayFrame page fit height="16rem" label={row.label}>
						{#snippet children(to)}
							<Dialog.Root open>
								<Dialog.Content presentation="docked" portal={to}>
									<Dialog.Header>
										<Dialog.Title>New customer</Dialog.Title>
										<Dialog.Description>A name is enough for now.</Dialog.Description>
									</Dialog.Header>
									<Dialog.Footer layout={row.layout} equal={"peer" in row}>
										<Button variant={"peer" in row ? "secondary" : "ghost"} size="cta">{"peer" in row ? row.peer : "Cancel"}</Button>
										<Button size="cta">{row.act}</Button>
									</Dialog.Footer>
								</Dialog.Content>
							</Dialog.Root>
						{/snippet}
					</OverlayFrame>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- What says that a long dialog goes on; each stands in the middle of its fields. -->
<Story name="Scroll edges" exportName="ScrollEdges" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each EDGES as scrollEdge (scrollEdge)}
				<div style:width="min(100%, 22rem)">
					<OverlayFrame page height="32rem" label='scrollEdge="{scrollEdge}"'>
						{#snippet children(to)}
							<Dialog.Root open>
								<Dialog.Content presentation="docked" {scrollEdge} portal={to} class="max-h-[calc(100%-3rem)]">
									<Dialog.Header><Dialog.Title>Customer details</Dialog.Title></Dialog.Header>
									<Dialog.Body>
										<div class="form-rows @container flex flex-col" data-opens-at-choice {@attach toTheMiddle}>
											{#each FIELDS as label, i (label)}
												<FieldGroup {label} for="dialog-edge-{scrollEdge}-{i}">
													{#snippet children({ describedBy })}
														<Input id="dialog-edge-{scrollEdge}-{i}" class="w-full" aria-describedby={describedBy} />
													{/snippet}
												</FieldGroup>
											{/each}
										</div>
									</Dialog.Body>
									<Dialog.Footer>
										<Button variant="ghost" size="cta">Cancel</Button>
										<Button size="cta">Save details</Button>
									</Dialog.Footer>
								</Dialog.Content>
							</Dialog.Root>
						{/snippet}
					</OverlayFrame>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- The four presentations in frames of a given width: auto follows the box. -->
<Story name="Presentations" exportName="Presentations">
	{#snippet template()}
		<div class="flex max-w-5xl flex-col gap-6">
			<p class="text-meta text-ink-500">A frame is a box of its own: <code>presentation="auto"</code> docks in the 22rem frame and centres in the 44rem one, whatever the window.</p>
			{#each [
				{ label: 'presentation="auto" · 22rem box: docked', width: "22rem", presentation: "auto" },
				{ label: 'presentation="auto" · 44rem box: centred', width: "44rem", presentation: "auto" },
				{ label: 'presentation="centered" · 22rem box: centred even when narrow', width: "22rem", presentation: "centered" },
				{ label: 'presentation="docked" · 44rem box: docked even when wide', width: "44rem", presentation: "docked" },
			] as row (row.label)}
				<div style:width="min(100%, {row.width})">
					<OverlayFrame page fit height="20rem" label={row.label}>
						{#snippet children(to)}
							<Dialog.Root bind:open={presentationsOpen}>
								<Dialog.Content portal={to} presentation={row.presentation as "auto" | "centered" | "docked"}>
									<Dialog.Header>
										<Dialog.Title>Create customer</Dialog.Title>
										<Dialog.Description>A name is enough for now.</Dialog.Description>
									</Dialog.Header>
									<Dialog.Footer>
										<Button variant="ghost" size="cta">Cancel</Button>
										<Button size="cta">Create customer</Button>
									</Dialog.Footer>
								</Dialog.Content>
							</Dialog.Root>
						{/snippet}
					</OverlayFrame>
				</div>
			{/each}
			<!-- fullscreen fills the box, so it cannot size the frame (fit): fixed
			     height, tall enough that the header does not compact. -->
			<div style:width="min(100%, 22rem)">
				<OverlayFrame page height="36rem" label='presentation="fullscreen" · 22rem box: fills it (a long phone form)'>
					{#snippet children(to)}
						<Dialog.Root bind:open={presentationsOpen}>
							<Dialog.Content portal={to} presentation="fullscreen">
								<Dialog.Header>
									<Dialog.Title>Customer details</Dialog.Title>
									<Dialog.Description>A long form that deserves the whole screen.</Dialog.Description>
								</Dialog.Header>
								<Dialog.Body>
									{#each FIELDS as label, i (label)}
										<FieldGroup {label} for="dialog-fullscreen-{i}">
											{#snippet children({ describedBy })}
												<Input id="dialog-fullscreen-{i}" class="w-full" aria-describedby={describedBy} />
											{/snippet}
										</FieldGroup>
									{/each}
								</Dialog.Body>
								<Dialog.Footer>
									<Button variant="ghost" size="cta">Cancel</Button>
									<Button size="cta">Save customer</Button>
								</Dialog.Footer>
							</Dialog.Content>
						</Dialog.Root>
					{/snippet}
				</OverlayFrame>
			</div>
		</div>
	{/snippet}
</Story>

<!-- Kiosk density: a shared touch screen never docks to an edge and the scrim
     does not blur. The same 22rem box that docks a comfortable dialog. -->
<Story name="Kiosk" exportName="Kiosk">
	{#snippet template()}
		<div class="flex max-w-5xl flex-wrap items-start gap-6">
			{#each [["comfortable", "density=comfortable · 22rem box: docked"], ["kiosk", "density=kiosk · 22rem box: centred, no blur"]] as [density, label] (density)}
				<div style:width="min(100%, 22rem)">
					<OverlayFrame page fit height="22rem" {label}>
						{#snippet children(to)}
							<Dialog.Root bind:open={kioskOpen}>
								<Dialog.Content portal={to} density={density as "comfortable" | "kiosk"}>
									<Dialog.Header>
										<Dialog.Title>Collect your order</Dialog.Title>
										<Dialog.Description>Hold your code under the reader.</Dialog.Description>
									</Dialog.Header>
									<Dialog.Footer>
										<Button variant="ghost" size="cta">Cancel</Button>
										<Button size="cta">Scan code</Button>
									</Dialog.Footer>
								</Dialog.Content>
							</Dialog.Root>
						{/snippet}
					</OverlayFrame>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- A toast is pressable over a modal: the toaster takes presses again while a
     modal's scroll lock is on, and the dialog stays open. Real modal. -->
<Story name="Toast over a dialog" exportName="OverToast" tags={["!dev"]}>
	{#snippet template()}
		<Toaster />
		<Dialog.Root bind:open={toastOpen}>
			<Dialog.Trigger>
				{#snippet child({ props })}<Button {...props} variant="secondary">Open dialog</Button>{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Header>
					<Dialog.Title>Draft invoice</Dialog.Title>
					<Dialog.Description>Saving the draft raises a toast with Undo. Pressing it does not close this dialog.</Dialog.Description>
				</Dialog.Header>
				<FieldGroup label="Customer" for="dialog-toast-customer">
					{#snippet children({ describedBy })}
						<Input id="dialog-toast-customer" class="w-full" value="Wiesengrund nursery" aria-describedby={describedBy} />
					{/snippet}
				</FieldGroup>
				<p class="text-body m-0 text-ink-700" data-undone={undone}>Undone {undone} {undone === 1 ? "time" : "times"}</p>
				<Dialog.Footer>
					<Button
						variant="secondary"
						size="cta"
						onclick={() => undoToast("Draft saved", { onUndo: () => void (undone += 1) })}>Save draft</Button
					>
					<Dialog.Close>
						{#snippet child({ props })}<Button {...props} size="cta">Done</Button>{/snippet}
					</Dialog.Close>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-8">
			<DoDont
				goodWhy="Name the act: the footer repeats the verb with its object, so nobody has to guess what the button does."
				badWhy="OK says nothing about what happens. In a column of dialogs it is also the same word for every consequence."
			>
				{#snippet good()}
					<div class="flex flex-wrap gap-2"><Button variant="ghost">Cancel</Button><Button>Create customer</Button></div>
				{/snippet}
				{#snippet bad()}
					<div class="flex flex-wrap gap-2"><Button variant="secondary">No</Button><Button>OK</Button></div>
				{/snippet}
			</DoDont>

			<DoDont
				goodWhy="Let it dock on phones: the act lands under the thumb and the page behind stays one gesture away."
				badWhy="A forced centred card on a 320 px screen leaves 1rem of scrim on each side and a footer the thumb has to stretch for."
			>
				{#snippet good()}
					<code class="text-xs">&lt;Dialog.Content&gt;</code>
				{/snippet}
				{#snippet bad()}
					<code class="text-xs">&lt;Dialog.Content presentation="centered"&gt;</code>
				{/snippet}
			</DoDont>

			<DoDont
				goodWhy="Use Dialog.Body for long content: it is the one scroll region, and the header, the X and the footer stay where the reader expects them."
				badWhy="A max-h override on the Content scrolls everything together; on a phone the X and the act scroll out of reach."
			>
				{#snippet good()}
					<code class="text-xs">&lt;Dialog.Body&gt;…&lt;/Dialog.Body&gt;</code>
				{/snippet}
				{#snippet bad()}
					<code class="text-xs">&lt;Dialog.Content class="max-h-[60vh] overflow-y-auto"&gt;</code>
				{/snippet}
			</DoDont>

			<DoDont
				goodWhy="Render the confirm inside the dialog's Content: the stack nests by tree, so one scrim shows, the parent steps back and Esc closes one layer at a time."
				badWhy="A confirm rendered beside the first dialog, after its closing tag, is a second modal over the first: two scrims, no step back, and a development warning."
			>
				{#snippet good()}
					<pre class="m-0 w-max text-xs"><code>&lt;Dialog.Root&gt;
  &lt;Dialog.Content&gt;
    …
    &lt;Dialog.Root&gt;&lt;!-- the confirm --&gt;&lt;/Dialog.Root&gt;
  &lt;/Dialog.Content&gt;
&lt;/Dialog.Root&gt;</code></pre>
				{/snippet}
				{#snippet bad()}
					<pre class="m-0 w-max text-xs"><code>&lt;Dialog.Root&gt;…&lt;/Dialog.Root&gt;
&lt;Dialog.Root&gt;&lt;!-- the confirm --&gt;&lt;/Dialog.Root&gt;</code></pre>
				{/snippet}
			</DoDont>
		</div>
	{/snippet}
</Story>
