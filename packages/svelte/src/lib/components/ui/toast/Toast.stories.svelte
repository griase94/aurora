<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Toaster, ToastSpecimen, toastFacts, undoToast, UNDO_DURATION } from "./index.js";
	import { Button } from "../button/index.js";
	import { toast } from "svelte-sonner";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { Toaster, undoToast } from "@aurora/svelte/sonner";';

	const kit: KitParameters = {
		slug: "toaster",
		importLine: IMPORT_LINE,
		usage: "undoToast",
		status: "gap",
		purpose: "The short message after an action — and, where it matters, eight seconds to take it back.",
		lineage: "kit-modified",
		source: "packages/svelte/src/lib/components/ui/sonner/sonner.svelte",
		anatomy: [],
		keymap: [],
		canon: [
			{ size: "toast", classes: "from svelte-sonner; the face (TOAST_FACE) sets its colours from the core Tone", guard: "undo-snack.test.ts" },
			{ size: "action", classes: "28 tall, control radius, 13/600, ghost; 44 hit area on a coarse pointer", guard: "apps/docs/tests/kit/status-feedback.spec.ts" }
		],
		tokens: ["--color-popover", "--color-popover-foreground", "--color-border", "--ink-500", "--ring", "--radius-control"],
		related: ["Components/Feedback/Callout", "Components/Feedback/ResultBalance", "Components/Actions/InlineConfirm"],
		guards: ["packages/svelte/src/lib/components/ui/sonner/undo-snack.test.ts"],
		knownIssues: [
			{
				date: "2026-09-15",
				what: "One caller for <Toaster> (the app layout). The wrapper's face is tested as a pure function (toastFaceStyle) and its undo action in the built Handbuch (apps/docs/tests/kit/status-feedback.spec.ts); sonner's own layout is not.",
				where: "packages/svelte/src/lib/components/ui/sonner/sonner.svelte",
			},
		],
		history: [
			{
				date: "2026-08-14",
				ruling: "undoToast is added: eight seconds of „Rückgängig“, optimistic — the caller changes at once, onUndo reverts, onExpire commits.",
			},
			{
				date: "2026-09-30",
				ruling: "An undo reports what really happened: onUndo may return the revert's outcome, and the snack then says undoneMessage on success or the server's reason on failure. Undos that toasted success regardless had told the admin „wiederhergestellt“ while nothing was.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/Sonner",
		component: Toaster,
		tags: ["status:gap"],
		parameters: { kit },
		argTypes: {},
		args: {},
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template()}
		<div class="flex flex-wrap items-center gap-2">
			<Toaster />
			<Button size="sm" onclick={() => toast.success("Beitrag gebucht")}>Success</Button>
			<Button size="sm" variant="secondary" onclick={() => toast.error("Die IBAN fehlt")}>Error</Button>
			<Button
				size="sm"
				variant="secondary"
				onclick={() =>
					undoToast("Auslage gelöscht", {
						onUndo: () => ({ ok: true }),
						undoneMessage: "Wiederhergestellt",
						description: toastFacts("AUS-2026-0031", "48,60 €"),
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
					<Button size="sm" onclick={() => toast.success("Beitrag gebucht")}>Show a toast</Button>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-3 text-[13px] text-ink-700">
			<p>
				This file draws no toast of its own. It hands <strong>svelte-sonner</strong> the face
				(each type's ground, edge, ink and icon mark from the core Tone), the motion timings,
				the five icons and the ghost undo action; position, stacking and auto-close belong
				to the library.
			</p>
			<p>
				Beside it in the same barrel sits <strong>undoToast</strong>, which is not a component
				but a function: eight seconds, one action, and <strong>onUndo</strong> and
				<strong>onExpire</strong> exclude each other and each fire at most once.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- Every type at once, live and standing still: the real Toaster in a
		     frame (ToastSpecimen). The shipped face (TOAST_FACE = tint): every
		     typed toast on its tone's tint, edge and on-tint ink; the undo
		     toast on the popover with its ghost action. The frame is a
		     toast's width plus sonner's 24px offset on each side (356 + 48),
		     so the deck sits centred in it and the caption reads under it,
		     not a screen-width away at 1440 and wider. -->
		<figure class="m-0 max-w-[25.25rem]">
			<ToastSpecimen />
			<figcaption class="mt-3 max-w-prose text-meta text-pretty text-ink-500">
				The undo toast at the bottom has no type, so no tone and no icon: its text starts at the
				padding on purpose, not behind an empty icon column. The four typed toasts above share one
				text column after their icon. The close button sits on each toast's top-left corner, a third
				of it outside, as sonner seats it: there it covers no icon, title or action at any height. On
				a narrow phone the action wraps under the text, so the text keeps the width.
			</figcaption>
		</figure>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe"]}
			rule="theme is set from the mode of AuroraContext — the one line with which this wrapper decides how it looks."
			ruleSource="sonner.svelte"
		>
			{#snippet specimen()}
				<div class="flex flex-wrap items-center gap-2">
					<Toaster />
					<Button size="sm" onclick={() => toast.success("Beitrag gebucht")}>Success</Button>
					<Button size="sm" variant="secondary" onclick={() => toast.error("Die IBAN fehlt")}>Error</Button>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="An action that should be reversible gets {UNDO_DURATION / 1000} seconds and a way back. The caller changes at once — the waiting happens only inside the undo window."
			badWhy="A message with no way out for something destructive. A toast disappears; whoever misses it gets no second chance — then the question belongs BEFORE the action."
		>
			{#snippet good()}
				<div class="flex items-center gap-2">
					<Toaster />
					<Button
						size="sm"
						variant="secondary"
						onclick={() =>
							undoToast("Auslage gelöscht", {
								onUndo: () => ({ ok: true }),
						undoneMessage: "Wiederhergestellt",
								description: toastFacts("AUS-2026-0031", "48,60 €"),
							})}
					>
						Löschen (mit Rückgängig)
					</Button>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex items-center gap-2">
					<Button size="sm" variant="secondary" onclick={() => toast.success("Auslage gelöscht")}>
						Löschen (ohne Rückweg)
					</Button>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
