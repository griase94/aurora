<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect } from "storybook/test";
	import { Toaster, toast, toastFacts, undoToast } from "./index.js";
	import type { ToastFace, ToastOptions, ToasterAnchor, ToasterPosition, ToastTone } from "./index.js";
	import ToastLifetimesDemo, { LIFETIME_CHOICES, type LifetimesDemoProps } from "./ToastLifetimes.demo.svelte";
	import ToastSpecimen from "./ToastSpecimen.svelte";
	import { Button } from "../button/index.js";
	import * as DropdownMenu from "../dropdown-menu/index.js";
	import * as Dialog from "../dialog/index.js";
	import * as Sheet from "../sheet/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { PageShell } from "../page-shell/index.js";
	import { AppShell } from "../app-shell/index.js";
	import type { NavItem } from "@aurora/svelte/nav";
	import UsersIcon from "@lucide/svelte/icons/users";
	import ReceiptIcon from "@lucide/svelte/icons/receipt-euro";
	import SettingsIcon from "@lucide/svelte/icons/settings";
	import { StickyActionBar } from "../sticky-action-bar/index.js";
	import FormFooter from "../FormFooter.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { Toaster, toast, undoToast } from "@aurora/svelte/toast";';

	const kit: KitParameters = {
		slug: "toaster",
		importLine: IMPORT_LINE,
		usage: "undoToast",
		status: "gap",
		purpose: "The short message after an action and, where it matters, a few seconds to take it back.",
		lineage: "kit-modified",
		source: "packages/svelte/src/lib/components/ui/toast/Toaster.svelte",
		anatomy: [],
		keymap: [],
		canon: [
			{ size: "toast", classes: "radius-surface, 16 px padding, elev-3; the face (panel | tint | quiet) sets its colours from the core Tone", guard: "toast-face.test.ts" },
			{ size: "panel", classes: "--au-toast-panel-size (48 px, 24 px glyph), the text 14 px after it; --au-toast-icon-align (center | start)", guard: "toaster.test.ts" },
			{ size: "icon in tint and quiet", classes: "--au-toast-icon-size (28 px tile, 18 px glyph), --au-toast-icon-align (center | start)", guard: "toaster.test.ts" },
			{ size: "action", classes: "28 tall, control radius, 600, on a wash of the ink (panel) or none (tint, quiet); 44 hit area on a coarse pointer", guard: "apps/docs/tests/kit/status-feedback.spec.ts" },
		],
		tokens: ["--elev-3", "--au-surface-overlay", "--au-ink-1", "--ink-700", "--ring", "--radius-control", "--radius-surface", "--neutral-tint", "--neutral-tile"],
		related: ["Components/Feedback/Callout", "Components/Feedback/ResultBalance", "Components/Overlays/Dialog"],
		guards: [
			"packages/svelte/src/lib/components/ui/toast/toast.test.ts",
			"packages/svelte/src/lib/components/ui/toast/undo-toast.test.ts",
			"packages/svelte/src/lib/components/ui/toast/toaster.test.ts",
			"packages/svelte/src/lib/components/ui/_shared/aurora-context-fields.test.ts",
		],
		knownIssues: [],
		history: [
			{
				date: "2026-08-14",
				ruling: "undoToast is added: eight seconds of Undo, optimistic: the caller changes at once, onUndo reverts, onExpire commits.",
			},
			{
				date: "2026-09-30",
				ruling: "An undo reports what really happened: onUndo may return the revert's outcome, and the toast says so.",
			},
			{
				date: "2026-12-15",
				ruling: "The toast facade: imports move to @aurora/svelte/toast, svelte-sonner is hidden, critical toasts and toasts with an action stay until closed, the close X sits inset at the inline end.",
			},
		],
	};

	const NAV: NavItem[] = [
		{ id: "members", label: "Members", href: "#members", match: "exact", icon: UsersIcon },
		{ id: "invoices", label: "Invoices", href: "#invoices", icon: ReceiptIcon },
		{ id: "settings", label: "Settings", href: "#settings", icon: SettingsIcon },
	];

	type PageWidth = "form" | "list" | "wide" | "full";

	const FACES: ToastFace[] = ["panel", "tint", "quiet"];
	/** Made-up values for the form behind a toast. */
	const MEMBER = [["Name", "Robin Example"], ["Street", "Sample Street 12"], ["Town", "Exampleton"], ["Email", "robin@example.org"], ["Phone", "0151 0000000"], ["Joined", "3 May 2024"]] as const;
	const TONES: ToastTone[] = ["neutral", "info", "success", "warn", "critical"];
	const CAPTION: Record<ToastFace, string> = {
		panel:
			"Every toast on the raised surface. A panel of the tone holds its glyph; the title is in the surface's ink, the description in the tone's. A neutral toast without an icon has no panel. An action without room beside the text drops under it.",
		tint: "Neutral on the raised surface; every other toast on its tone's tint, all its text in the tone's ink, the icon on the tone's tile.",
		quiet: "Every toast on the raised surface, all its text neutral. Only the icon's tile carries the tone.",
	};
	const toneChoice = { control: "select", options: LIFETIME_CHOICES, table: { category: "Lifetime per tone" } } as const;

	const { Story } = defineMeta({
		title: "Components/Feedback/Toast",
		component: Toaster,
		tags: ["status:gap"],
		parameters: { kit },
		argTypes: {
			face: { control: "inline-radio", options: FACES },
			panelSize: { control: "select", options: ["48px", "40px", "56px"], if: { arg: "face", eq: "panel" } },
			iconSize: { control: "select", options: ["28px", "32px", "24px", "16px"], if: { arg: "face", neq: "panel" } },
			iconAlign: { control: "inline-radio", options: ["center", "start"] },
		},
		args: {},
	});
</script>

<script lang="ts">
	let overOpen = $state(false);
	let downloads = $state(0);
	let saved = $state(0);

	/** The Playground's toast, as its controls set it. */
	function raise(args: Record<string, unknown>) {
		const { tone, lifetime, lifetimeMs, withAction } = args as {
			tone: ToastTone;
			lifetime: "default" | "off" | "short" | "long" | "custom";
			lifetimeMs: number;
			withAction: boolean;
		};
		const options: ToastOptions = {
			description: "Raised with the lifetime set in the controls.",
			...(lifetime === "default" ? {} : { duration: lifetime === "custom" ? lifetimeMs : lifetime }),
			...(withAction ? { action: { label: "Open", onAction: () => {} } } : {}),
		};
		if (tone === "neutral") toast("Entry updated", options);
		else toast[tone]("Entry updated", options);
	}

	// A background export finishes while the dialog is open: its toast must
	// stay pressable over the modal, and pressing it leaves the dialog open.
	function startExport() {
		setTimeout(() => {
			toast.success("Export ready", {
				description: "members-2026.csv",
				action: { label: "Download", onAction: () => void (downloads += 1) },
			});
		}, 300);
	}
</script>

<Story
	name="Playground"
	exportName="Playground"
	args={{ tone: "success", lifetime: "default", lifetimeMs: 3000, withAction: false, countdown: "none", face: "panel", panelSize: "48px", iconSize: "28px", iconAlign: "center" }}
	argTypes={{
		tone: { control: "select", options: TONES },
		lifetime: { control: "inline-radio", options: ["default", "off", "short", "long", "custom"] },
		lifetimeMs: { control: { type: "number", min: 500, step: 500 }, if: { arg: "lifetime", eq: "custom" } },
		withAction: { control: "boolean" },
		countdown: { control: "inline-radio", options: ["none", "meter"], description: "How the undo toast shows its window." },
	}}
>
	{#snippet template(args)}
		<div
			class="flex flex-wrap items-center gap-2"
			style:--au-toast-panel-size={args.panelSize as string}
			style:--au-toast-icon-size={args.iconSize as string}
			style:--au-toast-icon-align={args.iconAlign as string}
		>
			<Toaster face={args.face as ToastFace} />
			<Button size="sm" onclick={() => raise(args)}>Show the toast</Button>
			<Button size="sm" variant="secondary" onclick={() => toast.success("Payment booked", { description: toastFacts("INV-0042", "69.00") })}>Success</Button>
			<Button size="sm" variant="secondary" onclick={() => toast.critical("The IBAN is missing", { description: "Add it to the member, then the payout works." })}>Critical</Button>
			<Button
				size="sm"
				variant="secondary"
				onclick={() =>
					undoToast("Expense deleted", {
						onUndo: () => ({ ok: true }),
						description: toastFacts("EXP-0031", "48.60"),
						countdown: args.countdown as "none" | "meter",
					})}
			>
				With undo
			</Button>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex items-center gap-2">
					<Toaster />
					<Button size="sm" onclick={() => toast.success("Payment booked")}>Show a toast</Button>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<!-- Every tone at once, live and standing still, in the face the control
     names, with the face's hooks as controls so variants compare live. -->
<Story name="Faces" exportName="Faces" args={{ face: "panel", panelSize: "48px", iconSize: "28px", iconAlign: "center" }}>
	{#snippet template(args)}
		<figure class="m-0 max-w-[25.25rem]">
			<ToastSpecimen
				face={args.face as ToastFace}
				panelSize={args.panelSize as string}
				iconSize={args.iconSize as string}
				iconAlign={args.iconAlign as "center" | "start"}
			/>
			<figcaption class="mt-3 max-w-prose text-meta text-pretty text-ink-500">{CAPTION[args.face as ToastFace]}</figcaption>
		</figure>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" args={{ face: "panel", panelSize: "48px", iconSize: "28px", iconAlign: "center" }}>
	{#snippet template(args)}
		<div class="max-w-[25.25rem]">
			<ToastSpecimen
				dir="rtl"
				face={args.face as ToastFace}
				panelSize={args.panelSize as string}
				iconSize={args.iconSize as string}
				iconAlign={args.iconAlign as "center" | "start"}
			/>
		</div>
	{/snippet}
</Story>

<!-- The app's lifetimes, live: the two paces, critical off or long, and a
     lifetime per tone, on a provider of the story's own. -->
<Story
	name="Lifetimes"
	exportName="Lifetimes"
	args={{ shortMs: 8000, longMs: 12000, neutral: "default", info: "default", success: "default", warn: "default", critical: "default", withAction: false }}
	argTypes={{
		shortMs: { control: { type: "range", min: 1000, max: 30000, step: 500 }, table: { category: "Named lifetimes" } },
		longMs: { control: { type: "range", min: 1000, max: 60000, step: 500 }, table: { category: "Named lifetimes" } },
		neutral: toneChoice,
		info: toneChoice,
		success: toneChoice,
		warn: toneChoice,
		critical: toneChoice,
		withAction: { control: "boolean" },
	}}
	play={async ({ canvas, userEvent, step }) => {
		const text = (tone: string) => canvas.getByRole("button", { name: `Show the ${tone} toast` }).closest("[data-lifetime-row]")?.querySelector("[data-resolved]")?.textContent;
		await step("the library's lifetimes", async () => {
			await expect(text("neutral")).toBe("8 s");
			await expect(text("warn")).toBe("12 s");
			await expect(text("critical")).toBe("Until closed");
		});
		await step("another pair, and critical long", async () => {
			await userEvent.click(canvas.getByRole("radio", { name: "Brisk, 5 / 10 s" }));
			await userEvent.click(canvas.getByRole("radio", { name: "Long" }));
			await expect(text("neutral")).toBe("5 s");
			await expect(text("critical")).toBe("10 s");
		});
		await step("back to the library's", async () => {
			await userEvent.click(canvas.getByRole("radio", { name: "Calm, 8 / 12 s" }));
			await userEvent.click(canvas.getByRole("radio", { name: "Off (stay)" }));
			await expect(text("critical")).toBe("Until closed");
		});
	}}
>
	{#snippet template(args, ctx)}
		<ToastLifetimesDemo {...args as Omit<LifetimesDemoProps, "id">} id={ctx.id} />
	{/snippet}
</Story>

<!-- A toast with an action has no timer: it stays until acted on or closed. -->
<Story name="With action" exportName="WithAction" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-center gap-2">
			<Toaster />
			<Button
				size="sm"
				onclick={() =>
					toast("Draft restored", {
						description: "From your last session.",
						action: { label: "Discard", onAction: () => {} },
					})}>With action</Button
			>
			<Button size="sm" variant="secondary" onclick={() => toast("Draft saved")}>Without action</Button>
		</div>
	{/snippet}
</Story>

<!-- A toast stays pressable over an open modal, and pressing it leaves the
     modal open. It never covers the modal's act: it stands on a docked dialog,
     beside a sheet, or above the footer of one that fills the window, where it
     lies over the form until it is closed. Real modals; the arg takes the
     other surface. -->
<Story
	name="Over a modal"
	exportName="OverModal"
	tags={["!dev"]}
	args={{ surface: "dialog" }}
	argTypes={{ surface: { control: "inline-radio", options: ["dialog", "sheet"] } }}
>
	{#snippet template(args)}
		<Toaster />
		{#if args.surface === "sheet"}
			<Sheet.Root bind:open={overOpen} onOpenChange={(o) => o && startExport()}>
				<Sheet.Trigger>
					{#snippet child({ props })}<Button {...props} variant="secondary">Edit member</Button>{/snippet}
				</Sheet.Trigger>
				<Sheet.Content>
					<Sheet.Header>
						<Sheet.Title>Edit member</Sheet.Title>
						<Sheet.Description>An export started earlier finishes while this sheet is open.</Sheet.Description>
					</Sheet.Header>
					<Sheet.Body>
						<p class="text-body m-0 text-ink-700">Downloaded {downloads} {downloads === 1 ? "time" : "times"}</p>
						{#each MEMBER as [label, value] (label)}
							<FieldGroup {label} for="over-modal-{label}">
								{#snippet children({ describedBy })}<Input id="over-modal-{label}" class="w-full" {value} aria-describedby={describedBy} />{/snippet}
							</FieldGroup>
						{/each}
					</Sheet.Body>
					<Sheet.Footer>
						<Sheet.Close>
							{#snippet child({ props })}<Button {...props} size="cta">Done</Button>{/snippet}
						</Sheet.Close>
					</Sheet.Footer>
				</Sheet.Content>
			</Sheet.Root>
		{:else}
		<Dialog.Root bind:open={overOpen} onOpenChange={(o) => o && startExport()}>
			<Dialog.Trigger>
				{#snippet child({ props })}<Button {...props} variant="secondary">Edit member</Button>{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Header>
					<Dialog.Title>Edit member</Dialog.Title>
					<Dialog.Description>An export started earlier finishes while this dialog is open.</Dialog.Description>
				</Dialog.Header>
				<p class="text-body m-0 text-ink-700" data-downloads={downloads}>Downloaded {downloads} {downloads === 1 ? "time" : "times"}</p>
				<Dialog.Footer>
					<Dialog.Close>
						{#snippet child({ props })}<Button {...props} size="cta">Done</Button>{/snippet}
					</Dialog.Close>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
		{/if}
	{/snippet}
</Story>

<!-- A bar pinned at the window's foot holds the page's act: the stack stands
     above it, with nothing set in the app. -->
<Story
	name="Pinned bar"
	exportName="PinnedBar"
	args={{ bar: "action bar" }}
	argTypes={{ bar: { control: "inline-radio", options: ["action bar", "form footer"] } }}
>
	{#snippet template(args)}
		<Toaster />
		<div class="grid min-h-[80rem] content-start justify-items-start gap-4 p-4">
			<Button variant="secondary" onclick={() => toast.critical("The invoice was not sent", { description: "The mail server did not answer." })}>Send the invoice</Button>
		</div>
		{#if args.bar === "form footer"}
			<FormFooter sticky submitLabel="Save invoice" />
		{:else}
			<StickyActionBar>{#snippet actions()}<Button>Mark as paid</Button>{/snippet}</StickyActionBar>
			<!-- The bar stands above an app's tab bar on a phone; a stand-in for it. -->
			<div class="fixed inset-x-0 bottom-0 grid h-(--tabbar-h) place-items-center border-t border-hairline bg-muted text-meta text-ink-500 md:hidden" aria-hidden="true">Tab bar of the app</div>
		{/if}
	{/snippet}
</Story>

<!-- The stack clears a stand-in shell's bottom bar with no app CSS (the shell
     publishes --au-app-shell-inset-bottom), and a bar of the app's own when it
     sets --au-toast-inset to its height. -->
<Story name="Inset" exportName="Inset">
	{#snippet template()}
		<div
			data-inset-frame
			class="relative isolate h-[28rem] w-full max-w-[30rem] overflow-hidden rounded-surface border border-hairline bg-background [transform:translateZ(0)]"
			style="--au-app-shell-inset-bottom: 56px; --au-toast-inset: calc(var(--au-app-shell-inset-bottom) + 64px);"
		>
			<Toaster specimen />
			<div data-sticky-bar class="absolute inset-x-0 bottom-14 flex h-16 items-center border-t border-hairline bg-popover px-4">
				<Button class="w-full" onclick={() => toast.success("Changes saved", { id: "inset", description: `Saved ${++saved} ${saved === 1 ? "time" : "times"}` })}>Save</Button>
			</div>
			<div data-shell-bar class="absolute inset-x-0 bottom-0 flex h-14 items-center justify-around border-t border-hairline bg-muted text-meta text-ink-500">
				<span>Home</span><span>Members</span><span>Settings</span>
			</div>
		</div>
	{/snippet}
</Story>

{#snippet membersPage(width: PageWidth)}
	<PageShell {width}>
		<div class="mb-4 flex items-center justify-between gap-4">
			<h1 class="m-0 text-title font-semibold text-ink-900">Members</h1>
			<Button>Add member</Button>
		</div>
		<ul class="m-0 list-none divide-y divide-hairline rounded-surface bg-card p-0 shadow-elev-1">
			{#each ["Ada Jensen", "Marek Holt", "Lia Bruun", "Tom Vidal", "Ines Calder"] as name (name)}
				<li class="flex items-center justify-between gap-4 px-4 py-3 text-body text-ink-900">
					{name}
					<Button
						size="sm"
						variant="secondary"
						aria-label="Remove {name}"
						onclick={() => toast(`${name} removed`, { action: { label: "Undo", onAction: () => {} } })}>Remove</Button
					>
				</li>
			{/each}
		</ul>
	</PageShell>
{/snippet}

<!-- Where the stack stands by the window's width: bottom end, and top end from
     2240px where the page leaves that corner free: beside this open sidebar a
     `list` page always, a `wide` one from about 2430px, a `full` one from about
     3150px. A `position` is that corner
     at every width. The export's name is the story's id, which a released
     upgrade note links to. -->
<Story
	name="Wide window"
	exportName="BesideThePage"
	args={{ width: "list", inMain: false }}
	argTypes={{
		position: { control: "select", options: ["bottom-end", "bottom-center", "top-end", "top-center"] },
		anchor: { control: "inline-radio", options: ["page", "window"], table: { category: "Deprecated" } },
		width: { control: "inline-radio", options: ["form", "list", "wide", "full"] },
		/** The Toaster inside a main that scrolls, instead of beside the shell. */
		inMain: { control: "boolean" },
	}}
	parameters={{ layout: "fullscreen" }}
>
	{#snippet template(args)}
		{#snippet toaster()}
			<Toaster position={args.position as ToasterPosition | undefined} anchor={args.anchor as ToasterAnchor | undefined} />
		{/snippet}
		<AppShell items={NAV} bottomItems={["members", "invoices", "settings"]} scroll={args.inMain ? "main" : "document"}>
			{#snippet account()}
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}<Button {...props} variant="ghost">Account</Button>{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end">
						<DropdownMenu.Item>Your profile</DropdownMenu.Item>
						<DropdownMenu.Item>Notifications</DropdownMenu.Item>
						<DropdownMenu.Item>Sign out</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			{/snippet}
			{@render membersPage(args.width as PageWidth)}
			{#if args.inMain}{@render toaster()}{/if}
		</AppShell>
		{#if !args.inMain}{@render toaster()}{/if}
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="An act that closes its surface and should be reversible gets an Undo toast. The caller changes at once; only the undo waits."
			badWhy="An error someone has to fix, as a toast: it is easy to miss. Show it on the page, in a Callout, until it is fixed."
		>
			{#snippet good()}
				<div class="flex items-center gap-2">
					<Toaster />
					<Button
						size="sm"
						variant="secondary"
						onclick={() =>
							undoToast("Expense deleted", {
								onUndo: () => ({ ok: true }),
								description: toastFacts("EXP-0031", "48.60"),
							})}
					>
						Delete (with Undo)
					</Button>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex items-center gap-2">
					<Button size="sm" variant="secondary" onclick={() => toast.critical("The IBAN is missing")}>Save (error as a toast)</Button>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
