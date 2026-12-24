<!-- @kit-internal: a specimen for the docs pages, not a kit component (Atlas's register skips it). -->
<!--
	ToastSpecimen: every toast face, live, standing still (specimen pages).
	The real Toaster inside a frame: the frame's transform makes it the
	containing block of sonner's `position: fixed`, so the toasts sit in the
	frame instead of the viewport corner, and they never time out, so a
	capture always finds them.

	svelte-sonner has one global toast list that every mounted Toaster draws.
	While a specimen is on the page, every OTHER Toaster is hidden, so the
	specimen's toasts appear once, here. One specimen per page.
-->
<script module lang="ts">
	// How many specimens are mounted: a page that swaps one for the next holds both for a moment.
	let mounted = 0;
</script>

<script lang="ts">
	import { onMount } from "svelte";
	import { cn } from "../../../utils.js";
	import { TOAST_FACE, type ToastFace } from "./face.js";
	import Toaster, { TOAST_GAP, type ToasterPosition } from "./Toaster.svelte";
	import { toast, toastFacts } from "./toast.js";

	let {
		face = TOAST_FACE,
		position = "bottom-end",
		dir = "ltr",
		iconSize,
		iconAlign,
		panelSize,
		class: className,
	}: {
		face?: ToastFace;
		/** Where the stack sits in the frame. */
		position?: ToasterPosition;
		/** The frame's writing direction. */
		dir?: "ltr" | "rtl";
		/** `--au-toast-icon-size`, to compare variants. */
		iconSize?: string;
		/** `--au-toast-icon-align`, to compare variants. */
		iconAlign?: "center" | "start";
		/** `--au-toast-panel-size`, to compare variants. */
		panelSize?: string;
		class?: string;
	} = $props();

	/*
	 * The frame grows to its toasts. They are position: fixed inside it, so
	 * they add no height of their own: the frame measures the stack, adds the
	 * gaps and the offset above and below, and takes that as its min-height.
	 */
	const ROOM = 24;
	let frame = $state<HTMLDivElement | null>(null);
	let fit = $state<number | null>(null);
	function measure() {
		if (!frame) return;
		const toasts = [...frame.querySelectorAll<HTMLElement>("[data-sonner-toast]")];
		if (toasts.length === 0) return;
		const stack = toasts.reduce((sum, t) => sum + t.offsetHeight, 0) + TOAST_GAP * (toasts.length - 1);
		fit = Math.ceil(stack + 2 * ROOM);
	}
	$effect(() => {
		if (!frame) return;
		const resize = new ResizeObserver(measure);
		const watch = () => {
			frame?.querySelectorAll("[data-sonner-toast]").forEach((t) => resize.observe(t));
			measure();
		};
		const mutations = new MutationObserver(watch);
		mutations.observe(frame, { childList: true, subtree: true });
		watch();
		return () => {
			resize.disconnect();
			mutations.disconnect();
		};
	});

	const IDS = ["spec-neutral", "spec-info", "spec-success", "spec-warn", "spec-critical", "spec-action", "spec-line"] as const;
	const KEEP = { duration: Number.POSITIVE_INFINITY };
	const SHOW: (() => void)[] = [
		() => toast("Draft saved", { ...KEEP, id: IDS[0], description: "Only you can see it until you publish." }),
		() => toast.info("The export is running", { ...KEEP, id: IDS[1], description: "You get an email when it is ready." }),
		() => toast.success("Payment booked", { ...KEEP, id: IDS[2], description: toastFacts("INV-0042", "69.00") }),
		() => toast.warn("Receipt missing", { ...KEEP, id: IDS[3], description: "Without a receipt the expense cannot be paid out." }),
		() => toast.critical("The IBAN is missing", {
				id: IDS[4],
				description: "Add it to the member, then the payout works.",
				action: { label: "Open member", onAction: () => {} },
			}),
		() =>
			toast("Expense deleted", {
				id: IDS[5],
				description: toastFacts("EXP-0031", "48.60"),
				action: { label: "Undo", onAction: () => {} },
			}),
		// One line: the title, the action and the close X share it.
		() => toast.success("Lia Bruun removed", { id: IDS[6], action: { label: "Undo", onAction: () => {} } }),
	];

	const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

	// The page is marked by hand, not asked with `body:has(...)`: once a live
	// Toaster met such a rule, every insert anywhere restyled the whole page.
	onMount(() => {
		mounted += 1;
		document.documentElement.setAttribute("data-toast-specimen-on", "");
		return () => {
			mounted -= 1;
			if (mounted === 0) document.documentElement.removeAttribute("data-toast-specimen-on");
		};
	});

	// One toast per frame, as they arrive in the app: svelte-sonner stores a
	// toast's height on mount including the deck's scale, so toasts mounted
	// in one tick would be measured short. The fonts load first.
	onMount(() => {
		let live = true;
		void (async () => {
			await Promise.allSettled([...document.fonts].map((f) => f.load()));
			await document.fonts.ready;
			for (const show of SHOW) {
				if (!live) return;
				show();
				await nextFrame();
			}
		})();
		return () => {
			live = false;
			IDS.forEach((id) => toast.dismiss(id));
		};
	});
</script>

<div
	bind:this={frame}
	data-toast-specimen
	data-face={face}
	{dir}
	style:min-height={fit ? `${fit}px` : undefined}
	style:--au-toast-icon-size={iconSize}
	style:--au-toast-icon-align={iconAlign}
	style:--au-toast-panel-size={panelSize}
	class={cn(
		"relative isolate h-[36rem] w-full overflow-hidden rounded-surface border border-hairline bg-background [transform:translateZ(0)]",
		className,
	)}
>
	<Toaster {face} {position} specimen />
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		:global([data-toast-specimen-on] [data-slot="toaster"]:not([data-specimen]) [data-sonner-toaster]) {
			display: none;
		}
	}
</style>
