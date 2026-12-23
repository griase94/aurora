<script lang="ts">
	/**
	 * SmartStill — one frozen moment of a smart field, for specimen
	 * pages (never app code). Wrap ONE field: the still makes it act
	 * focused, types `type` (or pastes `paste`) through the real engine, then
	 * leaves it (`leave`) or runs a step of its own (`then`: click a chip,
	 * press a key). `frozen` (default) stops the typing pause and the motion,
	 * so the ring, the ghost and a refused glyph mid-pop hold still; `frozen`
	 * off lets the field reach its rest (a problem at rest, the bloom).
	 *
	 * Several stills on one page each look focused at once: the shell's focus
	 * outline is painted by `data-force-state`, the field's own behaviour by
	 * the still's context.
	 */
	import { onMount, tick, type Snippet } from 'svelte';
	import { setSmartStill, typeInto, type SmartStillState } from './still.js';

	interface Props {
		/** Typed character by character at the end of the value. */
		type?: string;
		/** Pasted as one edit (after `type`, when both are given). */
		paste?: string;
		/** Leave the field after typing: a problem on leave, a settled value. */
		leave?: boolean;
		/** Hold the timing and the motion (default). */
		frozen?: boolean;
		/** Act focused before typing (default). Off: the value arrives like a prefill would not, typed but unfocused. */
		focused?: boolean;
		/** A step of its own once the typing is done (click a chip, press Enter). */
		then?: (root: HTMLElement) => void | Promise<void>;
		/** Which smart input inside to type into (PostcodeCity has two). */
		target?: string;
		/** Awaited before typing (a lazy table the field needs to judge keys, the IBAN registry). */
		ready?: () => Promise<unknown>;
		children: Snippet;
		class?: string;
	}

	let {
		type,
		paste,
		leave = false,
		frozen = true,
		focused = true,
		then,
		target = '[data-slot="smart-input"]',
		ready,
		children,
		class: className
	}: Props = $props();

	// svelte-ignore state_referenced_locally
	const still = $state<SmartStillState>({ focused: false, frozen });
	setSmartStill(still);

	let root = $state<HTMLElement>();
	let done = $state(false);
	let settled = $state(false);

	/**
	 * The next frame, or 50 ms: a frame off screen or display: none runs no
	 * animation frames, and a still there never typed.
	 */
	const nextFrame = () =>
		new Promise<void>((resolve) => {
			let done = false;
			const finish = () => {
				if (done) return;
				done = true;
				resolve();
			};
			requestAnimationFrame(finish);
			setTimeout(finish, 50);
		});

	onMount(() => {
		let gone = false;
		(async () => {
			// The field attaches its engine on mount; one tick and a frame later
			// it listens.
			await tick();
			// Gone already: no frame to ask for, and in a test no window either.
			if (gone) return;
			await nextFrame();
			if (ready) {
				await ready();
				await tick();
				if (gone) return;
				await nextFrame();
			}
			if (gone || !root) return;
			const input = root.querySelector<HTMLInputElement>(target);
			// Nothing to drive: the still is what it renders (and says so).
			if (!input) {
				done = settled = true;
				return;
			}
			still.focused = focused;
			await tick();
			if (type) {
				for (const ch of Array.from(type)) {
					typeInto(input, ch);
					await tick();
				}
			}
			if (paste) {
				typeInto(input, paste, 'paste');
				await tick();
			}
			if (leave) {
				still.focused = false;
				await tick();
			}
			if (then && !gone) await then(root);
			done = true;
			// Settled: the line's crossfade (out 110 ms, in 140 ms) and a live
			// still's rest are over. Captures and checks wait on this.
			await new Promise((r) => setTimeout(r, still.frozen ? 0 : 450));
			// The line picks its long or short sentence by measuring in an
			// animation frame (FieldLine): two frames later that choice is on
			// screen. Settled before it, a capture caught the long sentence on
			// one load and the short on the next (a capture caught it).
			await tick();
			if (gone) return;
			await nextFrame();
			if (gone) return;
			await nextFrame();
			await tick();
			if (!gone) settled = true;
		})();
		return () => {
			gone = true;
		};
	});
</script>

<div
	bind:this={root}
	class={className}
	data-smart-still={still.frozen ? 'frozen' : 'live'}
	data-still-done={done || undefined}
	data-still-settled={settled || undefined}
	data-force-state={still.focused ? 'focus-visible' : undefined}
>
	{@render children()}
</div>
