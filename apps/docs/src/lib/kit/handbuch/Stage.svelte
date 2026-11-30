<script lang="ts">
	import type { Snippet } from "svelte";
	import type { KitParameters } from "../kit-parameters";
	import { onMount } from "svelte";
	import { UPDATE_GLOBALS } from "storybook/internal/core-events";
	import { addons } from "storybook/preview-api";
	import {
		AXE_REQUEST,
		AXE_RESULT,
		frameUrl,
		isBareFrame,
		measureFrame,
		measureSpecimen,
		runAxeHere,
		type AxeFinding,
		type FrameMeasurement,
		type KitTheme,
	} from "./frame";
	import GripVertical from "@lucide/svelte/icons/grip-vertical";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import ChevronUp from "@lucide/svelte/icons/chevron-up";
	import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
	import StageFrame from "./StageFrame.svelte";
	import ScrollRegion from "./ScrollRegion.svelte";
	import { STRINGS } from "./strings";

	interface Props {
		/** The story's own id, from `context.id`. The frames re-render THIS story. */
		storyId: string;
		/** The component's kit contract, from `context.parameters.kit`. */
		kit: KitParameters;
		/** The specimen. Rendered bare inside each frame, with chrome outside. */
		specimen: Snippet;
	}

	let { storyId, kit, specimen }: Props = $props();

	// Inside a frame the Stage is not a stage at all — it is the specimen. The
	// flag comes from the frame URL, so the recursion stops after one level.
	const bare = isBareFrame();

	type Mode = "Light" | "Dark" | "Both";
	type Width = 390 | 768 | 0; // 0 = "free", the draggable width

	/**
	 * The Stage does NOT keep its own theme. It opens on whatever the toolbar
	 * currently says and writes back to the same global when the reader switches,
	 * so there is one choice on the page rather than two that can disagree.
	 *
	 * The initial read is the DOM, not the channel: `addon-themes` puts the class
	 * on <html> and that is the truth at mount, before any channel event has been
	 * delivered. Opening on a hard-coded "Light" left a white frame sitting in a
	 * dark page — caught in a screenshot, which is the only place it shows.
	 *
	 * "Both" is the one Stage-only mode: it renders both and ignores the global.
	 */
	const themeNow = (): "Light" | "Dark" =>
		typeof document !== "undefined" &&
		document.documentElement.classList.contains("dark")
			? "Dark"
			: "Light";

	let mode = $state<Mode>(themeNow());
	/** The page's own theme, kept live: what the inline specimen is rendered in. */
	let pageTheme = $state<"Light" | "Dark">(themeNow());
	let width = $state<Width>(0);
	/**
	 * The reader dragged or keyed the width handle: a width of their own needs a
	 * frame of that width, because a media query reads the viewport.
	 */
	let resized = $state(false);
	let overlay = $state<"none" | "anatomy" | "keyboard" | "focus">("none");
	/**
	 * A frame is a whole second preview (its own `iframe.html`, bundle and
	 * providers), and a docs page carries one Stage per component. So the Stage
	 * opens on the specimen rendered inline, at the column's width in the page's
	 * own theme, which is what the page already is; a frame mounts only when the
	 * reader asks for what a frame alone can give: a viewport width of 390 or
	 * 768 (or a dragged one), Light next to Dark, or an overlay that reads the
	 * frame's DOM.
	 */
	const framed = $derived(
		width !== 0 ||
			mode === "Both" ||
			overlay !== "none" ||
			resized ||
			// A theme that is not the page's: an inline specimen can only be the
			// page's own theme, so the other one needs a frame (a Dark click on a
			// Light page rendered Light with a "Dark" caption, gate 1 round 4).
			mode !== pageTheme,
	);
	const FREE_MIN = 280;
	const FREE_MAX = 1600;
	/**
	 * The free frame opens as wide as the Stage allows, up to 1024: a fixed
	 * 720 left 200 to 400px of empty stage beside the handle at 1440 and 1728.
	 * On a phone it is the column's own width (the effect below).
	 */
	const FREE_DEFAULT_MAX = 1024;
	let freeWidth = $state(720);

	/**
	 * The readout names the part the way the Anatomy legend does: the slot
	 * (`button`), not the CSS selector (`[data-slot="button"]`).
	 */
	const partName = (subject: string) =>
		/^\[data-(?:slot|testid)="([^"]+)"\]$/.exec(subject)?.[1] ??
		// A bare tag ("div") says nothing: the composite specimen as a whole.
		(/^[a-z][a-z0-9-]*$/.test(subject) ? T.specimen : subject);
	let regionWidth = $state(0);
	/** Below this Stage width the toolbar keeps one row and folds the rest behind "More". */
	const NARROW_BELOW = 640;
	// Unmeasured (0) counts as narrow and the toolbar stays invisible until the
	// width is known, so a laptop or a phone never paints the other's layout first.
	const narrow = $derived(regionWidth < NARROW_BELOW);
	/** From this Stage width all three groups and the isolated view fit one row. */
	const ONE_ROW_FROM = 960;
	const oneRow = $derived(regionWidth >= ONE_ROW_FROM);
	let moreOpen = $state(false);
	const moreId = $props.id();
	let sized = false;

	let measurement = $state<FrameMeasurement | null>(null);
	let findings = $state<AxeFinding[] | null>(null);
	let axeRunning = $state(false);

	function setMode(next: Mode) {
		mode = next;
		// "Both" has no global equivalent, so it stays local; the other two drive
		// the toolbar through Storybook's channel, the one the toolbar itself
		// emits on. A raw postMessage to the parent reached nothing: the manager
		// only listens on its channel. Until the page follows, `framed` shows the
		// chosen theme in a frame, so the click is never a caption alone.
		if (next === "Light" || next === "Dark") {
			try {
				addons.getChannel().emit(UPDATE_GLOBALS, { globals: { theme: next } });
			} catch {
				// No channel: the frame above carries the choice on its own.
			}
		}
	}

	const themes = $derived<[KitTheme, ...KitTheme[]]>(
		mode === "Both" ? ["Light", "Dark"] : [mode],
	);
	const frameWidth = $derived(width === 0 ? freeWidth : width);

	/** The first frame is the one the footer reports on. */
	let firstFrame = $state<Window | null>(null);

	function onFrameReady(doc: Document, index: number) {
		if (index !== 0) return;
		firstFrame = doc.defaultView;
		measurement = measureFrame(doc);
		// An overlay is still arriving when the frame reports ready (Dialog read
		// „520 × 56 px“ for a 171px surface): measure again once a transition
		// or animation inside the frame has settled.
		const settle = () => (measurement = measureFrame(doc));
		doc.addEventListener("transitionend", settle, true);
		doc.addEventListener("animationend", settle, true);
	}

	/**
	 * Axe runs on request only (the readout's button): it is 571 kB of
	 * `axe-core` that a reader who never asks should not download. Inline it
	 * scans the specimen here; in a frame the frame scans itself and posts up.
	 */
	/** Bumped when the document under test changes; a late inline result is dropped. */
	let runId = 0;
	function check() {
		if (framed) {
			if (!firstFrame) return;
			axeRunning = true;
			firstFrame.postMessage({ type: AXE_REQUEST }, "*");
			return;
		}
		if (!inlineRoot) return;
		axeRunning = true;
		const mine = ++runId;
		void runAxeHere(inlineRoot).then(
			(result) => {
				if (mine !== runId) return;
				findings = result;
				axeRunning = false;
			},
			() => mine === runId && (axeRunning = false),
		);
	}

	/**
	 * The inline specimen mounts one task after the Stage, not inside it. A docs
	 * page renders React's whole tree, every story and this Stage in one task of
	 * about 130 ms (Button, 1440, Chromium); the specimen is the part that can wait
	 * without a reader seeing it, because the box below keeps its place. Measured
	 * in the PR body: the longest task on load.
	 */
	let specimenReady = $state(bare);
	onMount(() => {
		if (specimenReady) return;
		const timer = setTimeout(() => (specimenReady = true), 0);
		return () => clearTimeout(timer);
	});

	/** The inline specimen's box, where its measurement is read from. */
	let inlineRoot = $state<HTMLElement | null>(null);
	let inlineWidth = $state<number | null>(null);

	$effect(() => {
		if (bare || framed || !inlineRoot) return;
		const root = inlineRoot;
		const run = () => {
			measurement = measureSpecimen(root);
			inlineWidth = Math.round(root.clientWidth);
		};
		const first = requestAnimationFrame(run);
		// Web fonts reflow the specimen once they load; an enter transition is
		// caught by the transition/animation listeners below, a resize by the
		// observer, so no timer guesses when the layout has settled.
		let live = true;
		void document.fonts.ready.then(() => live && run());
		const watch = new ResizeObserver(run);
		watch.observe(root);
		root.addEventListener("transitionend", run, true);
		root.addEventListener("animationend", run, true);
		return () => {
			cancelAnimationFrame(first);
			live = false;
			watch.disconnect();
			root.removeEventListener("transitionend", run, true);
			root.removeEventListener("animationend", run, true);
		};
	});

	// A result belongs to the document that produced it: a new one is a new run.
	$effect(() => {
		void framed;
		runId++;
		findings = null;
		axeRunning = false;
	});

	// Bare frames report their OWN axe result up; the Stage only listens.
	// Running axe across a frame boundary needs the library injected into the
	// other realm, and that injection leaves an uncaught "t is not defined"
	// behind — both measured, both written down in frame.ts.
	// A MutationObserver, not just a read at mount. The decorator that puts
	// `.dark` on <html> runs around the story, and whether it has already run
	// when this component initialises is not something to bet on — measured: the
	// read alone still opened a Light frame inside a Dark page.
	onMount(() => {
		if (bare) return;
		// The Stage follows the page, whoever changed it (toolbar or this Stage's
		// own buttons through the channel); only "Both" is its own.
		const sync = () => {
			pageTheme = themeNow();
			if (mode !== "Both") mode = pageTheme;
		};
		const observer = new MutationObserver(sync);
		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["class"],
		});
		sync();
		return () => observer.disconnect();
	});

	onMount(() => {
		if (bare) {
			const onRequest = (event: MessageEvent) => {
				if (event.data?.type !== AXE_REQUEST) return;
				void runAxeHere().then((result) => {
					window.parent.postMessage({ type: AXE_RESULT, findings: result }, "*");
				});
			};
			window.addEventListener("message", onRequest);
			return () => window.removeEventListener("message", onRequest);
		}

		const onResult = (event: MessageEvent) => {
			if (event.data?.type !== AXE_RESULT) return;
			findings = event.data.findings as AxeFinding[];
			axeRunning = false;
		};
		window.addEventListener("message", onResult);
		return () => window.removeEventListener("message", onResult);
	});

	function openIsolated() {
		// Without the bare flag: the reader gets the chrome-free STORY, which is
		// what a runner or a bug report wants to link to.
		window.open(frameUrl(storyId, themes[0], false), "_blank", "noopener");
	}

	// The free frame opens at a width that fits the column: on a 390 phone a
	// 720 frame read "Light 720 px" inside 340px and pushed the second frame
	// and the drag handle off-screen. 74 = padding (32), gap (16), handle (24)
	// and the frame wrapper's two 1px borders (2).
	$effect(() => {
		if (sized || bare || regionWidth === 0) return;
		sized = true;
		freeWidth = Math.max(FREE_MIN, Math.min(FREE_DEFAULT_MAX, regionWidth - 74));
	});

	/** The handle is a window splitter: arrows step the free width. */
	function onHandleKey(event: KeyboardEvent) {
		const step = event.shiftKey ? 64 : 16;
		const next =
			event.key === "ArrowLeft"
				? freeWidth - step
				: event.key === "ArrowRight"
					? freeWidth + step
					: event.key === "Home"
						? FREE_MIN
						: event.key === "End"
							? FREE_MAX
							: null;
		if (next === null) return;
		event.preventDefault();
		if (width !== 0) width = 0;
		resized = true;
		freeWidth = Math.max(FREE_MIN, Math.min(FREE_MAX, next));
	}

	let dragging = $state(false);
	function startDrag(event: PointerEvent) {
		if (width !== 0) width = 0;
		resized = true;
		dragging = true;
		const startX = event.clientX;
		const startWidth = freeWidth;
		const move = (e: PointerEvent) => {
			freeWidth = Math.max(FREE_MIN, Math.min(FREE_MAX, startWidth + (e.clientX - startX) * 2));
		};
		const up = () => {
			dragging = false;
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
		};
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", up);
	}

	const T = STRINGS.stage;
	const overlayLabel: Record<typeof overlay, string> = T.overlays;
</script>

{#if bare}
	<!-- Inside a frame: the specimen and nothing else. The `data-force-state`
	     hook stays available so a States row can drive this same frame. The
	     axe listener above is what makes this frame able to measure itself. -->
	{@render specimen()}
{:else}
	<!-- data-kit-bare: the Stage draws its own frame, so its Canvas draws no
	     card around it (preview.css); card in card in frame was three boxes. -->
	<section
		class="not-prose border-hairline bg-card overflow-hidden rounded-xl border"
		data-kit-block="stage"
		data-kit-bare
		bind:clientWidth={regionWidth}
	>
		<!-- Toolbar: three labelled groups, Theme | Width | Inspect, and the
		     isolated view at the end. A wide Stage holds them in one
		     row; a laptop column puts Inspect on a second row of its own; a
		     narrow Stage (a phone) keeps one row, Theme and "More", which opens
		     Width, Inspect and the isolated view as a second row in place. -->
		<div class="border-hairline border-b" class:invisible={regionWidth === 0}>
			<div class="flex flex-nowrap items-center gap-x-3 px-3 py-2">
				<!-- The pressed theme wears the same quiet fill as the pressed width.
				     It used to be bg-primary-text + white, 2.56:1 in Dark (a text tone
				     used as a fill); a pink fill instead would read as the page's CTA,
				     which kit-adoption-guard I12 rejects for a hand-built chain. -->
				{@render group(T.themeLegend, themeButtons)}
				{#if !narrow}
					{@render divider()}
					{@render group(T.widthLegend, widthButtons)}
					{#if oneRow}
						{@render divider()}
						{@render group(T.overlayLabel, inspectButtons)}
					{/if}
					<div class="ml-auto flex items-center">
						{@render isolatedButton()}
					</div>
				{:else}
					<button
						type="button"
						class="text-ink-700 hover:bg-secondary ml-auto inline-flex min-h-11 items-center gap-1 rounded-md px-2.5 text-sm font-medium pointer-fine:min-h-9 {moreOpen
							? 'bg-secondary text-ink-900'
							: ''}"
						aria-expanded={moreOpen}
						aria-controls={moreId}
						onclick={() => (moreOpen = !moreOpen)}
						>{T.more}{#if moreOpen}<ChevronUp class="size-4" aria-hidden="true" />{:else}<ChevronDown
								class="size-4"
								aria-hidden="true"
							/>{/if}</button
					>
				{/if}
			</div>
			{#if !narrow && !oneRow}
				<div class="border-hairline flex items-center border-t px-3 py-2">
					{@render group(T.overlayLabel, inspectButtons)}
				</div>
			{/if}
			{#if narrow && moreOpen}
				<div id={moreId} class="border-hairline flex flex-col gap-3 border-t px-3 pt-2 pb-3">
					{@render group(T.widthLegend, widthButtons, true)}
					{@render group(T.overlayLabel, inspectButtons, true)}
					<div>{@render isolatedButton()}</div>
				</div>
			{/if}
		</div>

		<!-- Frames. A 390 frame does not fit a 390 phone with the page's own
		     gutter, so the frames scroll inside their region, never the page. -->
		<ScrollRegion label={STRINGS.scroll.frames} class="bg-secondary/40" specimen>
			<!-- Framed: as wide as the frames need (the region scrolls). Inline: the
			     column's own width, so the specimen wraps the way a free-width frame
			     did and nothing sits past the phone's edge. -->
			<div class="flex {framed ? 'w-max min-w-full flex-wrap' : 'w-full flex-nowrap'} items-start gap-4 p-4">
				{#if framed}
					{#each themes as theme, i (theme)}
						<StageFrame
							src={frameUrl(storyId, theme)}
							width={frameWidth}
							label={STRINGS.themes[theme]}
							{overlay}
							anatomy={kit.anatomy ?? []}
							onready={(doc) => onFrameReady(doc, i)}
						/>
					{/each}
				{:else}
					<!-- The default: the specimen itself, in the page's theme, as wide as
					     the column. No second preview is booted for it. `contain: layout`
					     makes this box the containing block of a position:fixed
					     specimen (the Form's mobile footer bar): inline, it is the
					     equivalent of a frame's viewport. -->
					<figure class="m-0 flex w-full min-w-0 flex-1 flex-col gap-1">
						<figcaption class="text-ink-500 flex items-center gap-2 text-xs">
							<span>{STRINGS.themes[mode === "Dark" ? "Dark" : "Light"]}</span>
							<span class="tabular-nums" title={T.pageWidthTitle}>{inlineWidth ?? "…"} px</span>
						</figcaption>
						<div
							bind:this={inlineRoot}
							data-kit-stage-inline
							class="border-hairline bg-card relative min-w-0 overflow-hidden rounded-lg border p-4"
							style="contain: layout"
							style:min-height={specimenReady ? null : "5.5rem"}
						>
							{#if specimenReady}{@render specimen()}{/if}
						</div>
					</figure>
				{/if}

				{#if width === 0}
					<!-- A window splitter (WAI-ARIA separator): drag it, or focus it
					     and use the arrow keys (Shift for bigger steps). 24px drawn,
					     44px to hit through the ::before. -ml-3 seats it 4px off the
					     frame it resizes: at the row's 16px gap it floated free of
					     the frame on a wide stage (3440). A FOCUSABLE separator is a
					     widget in WAI-ARIA 1.2; Svelte's list of interactive roles
					     does not know that case. -->
					<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
					<div
						role="separator"
						aria-orientation="vertical"
						aria-label={T.dragWidth}
						aria-valuenow={freeWidth}
						aria-valuemin={FREE_MIN}
						aria-valuemax={FREE_MAX}
						aria-valuetext="{freeWidth} px"
						tabindex="0"
						class="border-hairline text-ink-500 hover:bg-secondary focus-visible:focus-ring relative -ml-3 flex min-h-11 w-6 shrink-0 cursor-ew-resize touch-none items-center justify-center self-stretch rounded-md border before:absolute before:inset-y-0 before:-inset-x-2.5"
						class:bg-secondary={dragging}
						onpointerdown={startDrag}
						onkeydown={onHandleKey}
					>
						<GripVertical class="size-4" aria-hidden="true" />
					</div>
				{/if}
			</div>
		</ScrollRegion>

		<!-- Readout -->
		<div
			class="border-hairline text-ink-700 flex flex-wrap items-center gap-x-6 gap-y-1 border-t px-3 py-2 text-xs"
		>
			{#if measurement}
				<span class="tabular-nums"
					>{#if partName(measurement.subject) === T.specimen}{T.specimen}{:else}<code class="text-ink-900"
							>{partName(measurement.subject)}</code
						>{/if}
					{T.box(measurement.width, measurement.height, measurement.instances)}</span
				>
				{#if measurement.hit !== null}
					<span class="tabular-nums"
						>{T.hitArea(
							measurement.hitSubject === measurement.subject ? "" : partName(measurement.hitSubject ?? ""),
							Math.round(measurement.hit),
						)}
						{#if measurement.hit >= 44}<span class="text-severity-success-text">{T.hitPass}</span
							>{:else}<span class="text-severity-warn-text">{T.hitFail}</span>{/if}
					</span>
				{:else}
					<span>{T.nothingToPress}</span>
				{/if}
				<span class="tabular-nums">{T.radius(measurement.radius.replace(/(\d)px/g, "$1 px"))}</span>
			{:else}
				<span>{T.measuring}</span>
			{/if}

			<span class="ml-auto flex items-center gap-2" title={framed ? undefined : T.axeInlineScope}>
				{#if axeRunning}
					<span>{T.axeRunning}</span>
				{:else if findings === null}
					<span>{T.axeNotRun}</span>
				{:else if findings.length === 0}
					<span class="text-severity-success-text">{T.axeClean}</span>
				{:else}
					<span class="text-severity-critical-text"
						>{T.axeFindings(findings.map((f) => `${f.id} (${f.nodes})`).join(", "))}</span
					>
				{/if}
				<button
					type="button"
					class="border-hairline hover:bg-secondary focus-visible:ring-ring min-h-11 rounded-md border px-3 whitespace-nowrap focus-visible:ring-2 focus-visible:outline-hidden pointer-fine:min-h-8"
					onclick={check}>{findings === null ? T.runAxe : T.recheck}</button
				>
			</span>
		</div>
	</section>
{/if}

<!-- A labelled group of toggles. `stacked` puts the label above the buttons
     (the narrow Stage's "More" row), else beside them. -->
{#snippet group(label: string, buttons: Snippet, stacked = false)}
	<fieldset class="flex min-w-0 gap-1 {stacked ? 'flex-col items-start' : 'items-center'}">
		<legend class="sr-only">{label}</legend>
		<span class="text-ink-500 text-xs font-medium {stacked ? '' : 'pr-1'}" aria-hidden="true">{label}</span>
		<span class="flex flex-wrap items-center gap-1">{@render buttons()}</span>
	</fieldset>
{/snippet}

{#snippet divider()}
	<span class="bg-hairline h-5 w-px shrink-0" aria-hidden="true"></span>
{/snippet}

{#snippet themeButtons()}
	{#each ["Light", "Dark", "Both"] as const as m (m)}
		<button
			type="button"
			class="min-h-11 rounded-md px-2.5 text-sm font-medium pointer-fine:min-h-9 {mode === m
				? 'bg-secondary text-ink-900'
				: 'text-ink-700 hover:bg-secondary'}"
			aria-pressed={mode === m}
			onclick={() => setMode(m)}>{STRINGS.themes[m]}</button
		>
	{/each}
{/snippet}

{#snippet widthButtons()}
	{#each [{ v: 390 as Width, l: "390" }, { v: 768 as Width, l: "768" }, { v: 0 as Width, l: T.widthFree }] as w (w.l)}
		<button
			type="button"
			class="min-h-11 rounded-md px-2.5 text-sm font-medium tabular-nums pointer-fine:min-h-9 {width === w.v
				? 'bg-secondary text-ink-900'
				: 'text-ink-700 hover:bg-secondary'}"
			aria-pressed={width === w.v}
			onclick={() => {
				width = w.v;
				if (w.v === 0) resized = false;
			}}>{w.l}</button
		>
	{/each}
{/snippet}

<!-- Same segmented control as theme and width: a native <select> was the one
     browser-default control in the frame. -->
{#snippet inspectButtons()}
	{#each Object.entries(overlayLabel) as [value, label] (value)}
		<button
			type="button"
			class="min-h-11 rounded-md px-2.5 text-sm font-medium pointer-fine:min-h-9 {overlay === value
				? 'bg-secondary text-ink-900'
				: 'text-ink-700 hover:bg-secondary'}"
			aria-pressed={overlay === value}
			onclick={() => (overlay = value as typeof overlay)}>{label}</button
		>
	{/each}
{/snippet}

{#snippet isolatedButton()}
	<button
		type="button"
		class="text-ink-700 hover:bg-secondary inline-flex min-h-11 items-center gap-1 rounded-md px-2.5 text-sm font-medium pointer-fine:min-h-9"
		onclick={openIsolated}
		>{T.openIsolated}<ArrowUpRight class="size-4" aria-hidden="true" /></button
	>
{/snippet}
