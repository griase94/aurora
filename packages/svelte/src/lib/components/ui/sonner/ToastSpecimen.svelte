<!-- @kit-internal: a specimen for the docs pages, not a kit component (Atlas's register skips it). -->
<!--
	ToastSpecimen — every toast type, live, standing still (specimen
	pages). The real Toaster inside a frame: the frame's transform
	makes it the containing block of sonner's `position: fixed`, so the
	toasts sit in the frame instead of the viewport corner, and they never
	time out (duration Infinity), so a capture always finds them.

	svelte-sonner has one global toast list that every mounted Toaster draws.
	While a specimen is on the page, every OTHER Toaster is hidden, so the
	specimen's toasts (and any a button elsewhere on the page fires) appear
	once, here, instead of once per Toaster.

	One specimen per page: two would each draw both sets.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { cn } from '../../../utils.js';
	import Toaster, { TOAST_FACE, TOAST_GAP, type ToastFace } from './sonner.svelte';
	import { toastFacts } from './toast-defaults.js';

	let {
		face = TOAST_FACE,
		position = 'bottom-right',
		class: className
	}: {
		face?: ToastFace;
		/** Where the stack sits in the frame: the app's corner, or centred
		 *  where the frame is a specimen of its own (Atlas's tile). */
		position?: 'bottom-right' | 'bottom-center';
		class?: string;
	} = $props();

	const SPECIMEN_MOBILE_OFFSET = { bottom: '16px', left: '24px', right: '24px' };

	/*
	 * The frame grows to its toasts. They are position: fixed inside it (the
	 * transform makes the frame their containing block), so they add no
	 * height of their own; a fixed frame height fits one font's line breaks
	 * and clips another's (32rem clipped the top toast at 320, and 36rem
	 * still did on the Linux runner's metrics). So the frame measures the
	 * stack (offsetHeight ignores sonner's scale), adds the gaps, the bottom
	 * offset and the same room above, and takes that as its min-height.
	 */
	const ROOM = 24 + 8; // the offset, plus the close button's 8px overhang
	let frame = $state<HTMLDivElement | null>(null);
	let fit = $state<number | null>(null);
	function measure() {
		if (!frame) return;
		const toasts = [...frame.querySelectorAll<HTMLElement>('[data-sonner-toast]')];
		if (toasts.length === 0) return;
		const stack = toasts.reduce((sum, t) => sum + t.offsetHeight, 0) + TOAST_GAP * (toasts.length - 1);
		fit = Math.ceil(stack + 2 * ROOM);
	}
	$effect(() => {
		if (!frame) return;
		const resize = new ResizeObserver(measure);
		const watch = () => {
			frame?.querySelectorAll('[data-sonner-toast]').forEach((t) => resize.observe(t));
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

	const IDS = ['spec-success', 'spec-info', 'spec-warning', 'spec-error', 'spec-undo'] as const;

	const KEEP = { duration: Number.POSITIVE_INFINITY };
	const SHOW: (() => void)[] = [
		() => toast.success('Beitrag gebucht', { ...KEEP, id: IDS[0], description: toastFacts('Lea Hofer', '69,00 €') }),
		() =>
			toast.info('Der Export läuft', {
				...KEEP,
				id: IDS[1],
				description: 'Du kriegst eine Mail, sobald er fertig ist.'
			}),
		() =>
			toast.warning('Beleg fehlt noch', {
				...KEEP,
				id: IDS[2],
				description: 'Ohne Beleg kann die Auslage nicht erstattet werden.'
			}),
		() =>
			toast.error('Die IBAN fehlt', {
				...KEEP,
				id: IDS[3],
				description: 'Trag sie beim Mitglied ein, dann klappt die Erstattung.'
			}),
		() =>
			toast('Auslage gelöscht', {
				...KEEP,
				id: IDS[4],
				description: toastFacts('AUS-2026-0031', '48,60 €'),
				action: { label: 'Rückgängig', onClick: () => {} }
			})
	];

	const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

	// One toast per frame, as they arrive in the app. svelte-sonner 1.1.1
	// stores a toast's height from getBoundingClientRect() on mount, which
	// includes the deck's scale: five toasts mounted in one tick were
	// measured at 100, 95, 90, 85 and 80 % of their height, and the gaps
	// shrank up the stack (14, 9, 5, 2px). Each toast mounted on its own
	// frame mounts at the front, at full scale, so every gap is the 14px
	// sonner stacks with (TOAST_GAP). The fonts load first, so a two-line
	// description is measured in its own face.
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
	style:min-height={fit ? `${fit}px` : undefined}
	class={cn(
		'relative isolate h-[32rem] w-full overflow-hidden rounded-surface border border-hairline bg-background [transform:translateZ(0)]',
		className
	)}
>
	<!-- Where the descriptions wrap to more lines (a phone), the frame grows
	     past 32rem to the stack (`fit`). The phone inset is 24px a side, not sonner's 16, so the close button
	     that straddles each toast's top-left corner keeps clear of the frame
	     edge (it is drawn 8px outside the toast). -->
	<Toaster
		{face}
		expand
		visibleToasts={5}
		{position}
		mobileOffset={SPECIMEN_MOBILE_OFFSET}
		data-specimen=""
	/>
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		:global(body:has([data-toast-specimen]) [data-sonner-toaster]:not([data-specimen])) {
			display: none;
		}
	}
</style>
