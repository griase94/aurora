<!--
	DocSheet: a preview of what will stand on paper (a receipt, a report, a
	letter), close to word for word. Document density, not interface.

	The sheet is physical paper: it stays white in the Dark theme, pins
	`color-scheme: light` and carries its own palette (--dp-*), so text inside
	is dark ink in both themes. For secondary text in the body use those
	variables (`color: var(--dp-faint)`), never the theme's text tokens: they
	turn light in Dark and vanish on the paper.
-->
<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import { cn, type HeadingLevel, type WithElementRef } from "../../../utils.js";

	export type DocSheetProps = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "title" | "children">
	> & {
		/** A short line above the title: what kind of document this is. */
		eyebrow?: string;
		/** The document's title line. */
		title?: string;
		/** The heading level of the title, to fit the page's outline. Without it the title is a paragraph. */
		headingLevel?: HeadingLevel;
		/** A line under the title. */
		subtitle?: string;
		/** The document's text. */
		children?: Snippet;
	};
</script>

<script lang="ts">
	let {
		ref = $bindable(null),
		eyebrow,
		title,
		headingLevel,
		subtitle,
		class: className,
		children,
		...rest
	}: DocSheetProps = $props();
</script>

<div
	bind:this={ref}
	class={cn("doc-sheet rounded-surface shadow-card-edge", className)}
	data-testid="doc-sheet"
	{...rest}
	data-slot="doc-sheet"
	data-paper="fixed-light"
>
	{#if eyebrow}<span class="doc-eyebrow">{eyebrow}</span>{/if}
	{#if title}
		<svelte:element this={headingLevel ? `h${headingLevel}` : "p"} class="doc-title">{title}</svelte:element>
	{/if}
	{#if subtitle}<p class="doc-subtitle">{subtitle}</p>{/if}
	{@render children?.()}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* The --paper-* family is pinned light in both themes. The --dp-* names
		   are the sheet's vocabulary for its callers. */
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
			/* 34px at the sides on a wide sheet, 20px on a phone. */
			padding: 1.875rem clamp(1.25rem, 6%, 2.125rem) 1.625rem;
			font-variant-numeric: tabular-nums;
			/* A pathological ultra-long token (a name without spaces, an IBAN)
			   must wrap onto the paper, never overflow the sheet. */
			overflow-wrap: break-word;
		}
		.doc-eyebrow {
			display: block;
			font-size: 0.75rem;
			font-weight: 600;
			line-height: 1.4;
			color: var(--dp-faint);
			margin-bottom: 0.375rem;
		}
		.doc-title {
			font-size: 0.9375rem;
			font-weight: 800;
			line-height: 1.4;
			letter-spacing: -0.005em;
			color: var(--dp-ink);
			margin: 0;
		}
		.doc-subtitle {
			font-size: 0.75rem;
			line-height: 1.5;
			color: var(--dp-faint);
			margin-top: 0.3125rem;
		}
		@media (forced-colors: active) {
			.doc-sheet {
				border: 1px solid CanvasText;
			}
		}
	}
</style>
