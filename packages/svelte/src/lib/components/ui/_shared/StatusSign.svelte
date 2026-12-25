<!--
	StatusSign — the mark of a status tone at the size of a chip (12 or 14px),
	where a circle around a sign fills in and every tone looks like one ring.

	`data-aurora-marks`, on any element around it, picks how it is drawn:
	 - `plain` (the default): the check and the cross stand alone, the chip is
	   their frame; the i keeps its ring and the warning its triangle, so
	   every tone has an outline of its own.
	 - `outline`: Lucide's circled check, i, triangle and octagon.
	 - `solid`: the same shapes filled, the sign cut out in the chip's ground.

	One drawing serves all three: the axis's two knobs show, scale and colour
	its parts, so a choice on the root needs no script. `open` is OpenRing in each.
-->
<script lang="ts">
	interface Props {
		tone: 'info' | 'success' | 'warn' | 'critical';
		/** The shape stays under `plain` too: for a critical thing that is no refusal, which the cross would say. */
		framed?: boolean;
	}
	let { tone, framed = false }: Props = $props();

	const CIRCLE = 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z';
	/** Lucide's circle, triangle and octagon. */
	const FRAME = {
		info: CIRCLE,
		success: CIRCLE,
		warn: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z',
		critical:
			'M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2Z'
	};
	const SIGN = {
		info: 'M12 16v-4M12 8h.01',
		success: 'm9 12 2 2 4-4',
		warn: 'M12 9v4M12 17h.01',
		critical: 'M12 8v4M12 16h.01'
	};
	/** The two signs no other tone has: large without a frame, small and cut out in a filled one. */
	const BARE = { success: 'M20.5 6.5 9.5 17.5 4 12', critical: 'M18.5 5.5 5.5 18.5M5.5 5.5l13 13' };
	const bare = $derived(!framed && (tone === 'success' || tone === 'critical') ? BARE[tone] : null);
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	data-glyph="status-sign"
	data-tone={tone}
	class={bare ? 'status-sign bare' : 'status-sign'}
>
	<path data-part="frame" d={FRAME[tone]} /><path data-part="sign" d={SIGN[tone]} />{#if bare}<path data-part="bare" d={bare} />{/if}
</svg>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.status-sign {
			--_fill: var(--au-marks-fill, 0);
			/* A filled mark always has its shape: the sign is cut out of it. */
			--_frame: max(var(--au-marks-frame, 0), var(--_fill));
			/* The line's colour, and the chip's ground where the sign is cut out of a filled shape. */
			--_cut: color-mix(in srgb, var(--tone-tint, var(--card)) calc(var(--_fill) * 100%), currentColor);
		}
		[data-part='frame'] {
			fill: currentColor;
			fill-opacity: var(--_fill);
		}
		[data-part='sign'] {
			stroke: var(--_cut);
			/* No bolder: at 3 the dot of the i and its stem close up at 12px. */
			stroke-width: calc(2px + var(--_fill) * 0.4px);
		}
		.bare [data-part='frame'] {
			opacity: var(--_frame);
		}
		.bare [data-part='sign'] {
			opacity: calc(var(--_frame) - var(--_fill));
		}
		[data-part='bare'] {
			stroke: var(--_cut);
			stroke-width: calc(2.8px + var(--_fill) * 2.4px);
			opacity: calc(1 - var(--_frame) + var(--_fill));
			transform-origin: 12px 12px;
			scale: calc(1 - var(--_fill) * 0.42);
		}
		@media (forced-colors: active) {
			.status-sign {
				--_cut: color-mix(in srgb, Canvas calc(var(--_fill) * 100%), currentColor);
			}
		}
	}
</style>
