<!--
	DocSheet — a paper-white document preview panel (a shared primitive).

	Shows, near-verbatim, what a PDF will say (Zuwendungsbestätigung / GoBD /
	Jahresabschluss exports). Document density, not app chrome. WYSIWYG: the
	sheet is *physical paper* and deliberately does NOT invert in dark mode —
	like the Beleg photo (kit ext doc-sheet.css). It therefore pins
	a fixed light palette (--dp-*) and color-scheme:light rather than the theme
	tokens, so body text inherits dark ink on white paper in BOTH modes.

	Callers compose the body inside the default snippet. For on-paper secondary
	text use the exposed vars, e.g. `style="color: var(--dp-faint)"`; do NOT use
	theme text tokens (text-ink-*) inside — those invert and would vanish.
-->
<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import type { Snippet } from 'svelte';

	export interface DocSheetProps {
		/** Small uppercase kicker above the title. */
		eyebrow?: string;
		/** The document's title line. */
		title?: string;
		/** A line under the title. */
		subtitle?: string;
		class?: string;
		'data-testid'?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	let {
		eyebrow,
		title,
		subtitle,
		class: className,
		'data-testid': testId = 'doc-sheet',
		children
	}: DocSheetProps = $props();
</script>

<div
	class={cn('doc-sheet rounded-surface shadow-card', className)}
	data-testid={testId}
	data-slot="doc-sheet"
	data-paper="fixed-light"
>
	{#if eyebrow}<span class="doc-eyebrow">{eyebrow}</span>{/if}
	{#if title}<p class="doc-title">{title}</p>{/if}
	{#if subtitle}<p class="doc-subtitle">{subtitle}</p>{/if}
	{@render children?.()}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* Physical paper: the kit's --paper-* family, which is pinned light in BOTH
		   themes, so the sheet never inverts in dark. These eight literals used to
		   live here as a documented palette exception — until the invoice doc-sheet
		   needed the same tones, reached for Tailwind's `neutral-*` instead and
		   landed on 2.58:1. One paper, one ladder; the --dp-* names stay as
		   the sheet's local vocabulary so callers keep working.
		   Body text inherits --dp-ink via `color`. */
		.doc-sheet {
			--dp-paper: var(--paper);
			--dp-ink: var(--paper-ink-900);
			--dp-ink2: var(--paper-ink-700);
			--dp-faint: var(--paper-ink-500);
			--dp-line: var(--paper-rule-soft);
			--dp-line2: var(--paper-rule);
			--dp-accent: var(--paper-accent);
			--dp-accent-tint: var(--paper-accent-tint);
			color-scheme: light;
			background: var(--dp-paper);
			color: var(--dp-ink);
			border: 1px solid var(--dp-line2);
			padding: 30px 34px 26px;
			font-variant-numeric: tabular-nums;
			/* A pathological ultra-long token (e.g. a spaceless spender name or IBAN)
			   must wrap onto the paper, never overflow the sheet. */
			overflow-wrap: break-word;
		}
		.doc-eyebrow {
			display: block;
			font-size: 10px;
			font-weight: 700;
			letter-spacing: 0.1em;
			text-transform: uppercase;
			color: var(--dp-faint);
			margin-bottom: 10px;
		}
		.doc-title {
			font-size: 15px;
			font-weight: 800;
			line-height: 1.4;
			letter-spacing: -0.005em;
			color: var(--dp-ink);
			margin: 0;
		}
		.doc-subtitle {
			font-size: 11.5px;
			line-height: 1.5;
			color: var(--dp-faint);
			margin-top: 5px;
		}
	}
</style>
