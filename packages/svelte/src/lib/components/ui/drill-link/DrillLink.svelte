<script lang="ts" module>
	import { DEV } from 'esm-env';
	import { tv, type VariantProps } from 'tailwind-variants';
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import { HYPHENATE } from '../_shared/hyphenate.js';

	/**
	 * "A chevron host is active": hovered (or pinned with `data-hovered`, the
	 * stories' still hook) or keyboard-focused. The same host grammar
	 * ChevronSlide reads, with both hooks: the `data-chevron-host` attribute
	 * and the legacy `cs-host` class. A row that is marked either way darkens
	 * a decorative DrillLink's label and chevron in step with the nudge.
	 * Spelled out as a literal so Tailwind's scanner sees the whole variant.
	 */
	const HOST_ACTIVE_CHEVRON =
		'[:is([data-chevron-host],.cs-host):is(:hover,[data-hovered],:focus-visible)_&]:text-current';
	const HOST_ACTIVE_ROOT =
		'[:is([data-chevron-host],.cs-host):is(:hover,[data-hovered],:focus-visible)_&]:text-ink-900';

	/**
	 * DrillLink: the kit's ONE "label plus chevron" primitive. A card's
	 * drill-in ("Alle Ausgaben"), a section's "more", a row's quiet way out
	 * ("Ansehen"), a back link ("Zurück zur Liste"). QuietAction becomes a
	 * preset of it (tone ink plus a `label` string) at integration; there is
	 * no second implementation.
	 *
	 * Anatomy: label · ChevronSlide. The chevron is the kit's ChevronSlide,
	 * so the nudge, its RTL mirror, its reduced-motion path and the disclosure
	 * turn are ChevronSlide's, not a copy. The root is a chevron host
	 * (`data-chevron-host`, plus the legacy `cs-host` class): hovering or
	 * focusing it slides the chevron 2px the way it points. `back` puts the
	 * chevron first and turns it round, so a back link nudges towards where it
	 * goes.
	 *
	 * The element follows the props: `href` renders an <a>, `onclick` a
	 * <button type="button">, neither a decorative <span> for use INSIDE a host
	 * that is itself the link (a whole row); the row, as a chevron host, then
	 * moves the chevron.
	 *
	 * `tone` is how loud it is AT REST, and the three tones differ at rest (a
	 * difference that exists only on hover is invisible on touch). Hover and
	 * keyboard focus have ONE cue, the chevron's nudge (colour or nudge, never both): the label keeps its colour, the chevron slides.
	 * A press, at every pointer, adds one ink step to the label: a tap never hovers.
	 *   accent  the brand's link colour
	 *   ink     ink-700 (the calm default in dense lists)
	 *   quiet   ink-500 (a back link, a tertiary "more")
	 * Inside a host row the label and chevron darken with the row, which is
	 * the row's own hover (its ground changes), not a second cue of the link.
	 * In the Aurora theme's Nacht, ink and quiet sit closer
	 * (ink-700 vs ink-500: 1.38:1 against 2.21:1 in Tag, OKLab ΔL 0.09 against
	 * 0.19; the neutral and demo brands keep their Tag distance). That is the
	 * ramp's own bound,
	 * not an oversight: the step below ink-500 in Nacht is ink-300, which the
	 * theme keeps for decoration (APCA Lc 43), and ink-500 is the text floor it
	 * lifted to Lc 60 on purpose. So quiet is a strong distinction in Tag and a
	 * soft one in Nacht; a theme that wants more sets --link-quiet in its Nacht
	 * block (the lab measures a 50/50 ink-500/ink-300 candidate: 6.75:1, Lc 51).
	 * Colours read --link-accent / --link-ink / --link-quiet with the Aurora
	 * roles as fallbacks. The fallbacks resolve AT THE ELEMENT, so a Nacht card
	 * inside a Tag page, or a brand preview on a subtree, is right by
	 * construction; a theme overrides the tokens on any ancestor.
	 *
	 * Type: the `text-action` role (13 / 600 / 20, surfaces-chrome.css) on the
	 * label. The visible box stays text-sized so the link sits on a text
	 * baseline; a ::before extends an interactive DrillLink's hit area to
	 * 44 × 44px (WCAG 2.5.5). Focus: the kit `focus-ring` outline, whose
	 * transparent gap shows the real ground on a card, a well or a row.
	 */
	export const drillLink = tv({
		slots: {
			root: [
				// Baseline-aligned on the label, so a back link (chevron first)
				// sits on its line exactly like a forward one; the label wraps at
				// 200 % text instead of running out of its row (WCAG 1.4.10).
				'cs-host group/dl relative inline-flex items-baseline gap-1 rounded-inner no-underline',
				// Air for the focus ring, cancelled by the negative margin so the
				// label keeps its place on the line.
				'-mx-1 -my-0.5 px-1 py-0.5',
				// Never wider than its column plus that air: a long word breaks at a
				// syllable, where the page says its language, and anywhere as the last
				// resort. `break-word`, not `anywhere`: in a table or a row the link
				// keeps its longest part as its least width.
				'max-w-[calc(100%+0.5rem)]',
				// On the root, so a caller's `hyphens-manual` wins (an email address as the label).
				HYPHENATE,
				// Colours are not motion: they fade under reduced motion too.
				'transition-colors duration-(--dur-fast) ease-out',
				// The press below answers a tap, so the platform's grey flash is off.
				'[-webkit-tap-highlight-color:transparent]',
				'focus-visible:focus-ring'
			],
			// The label and, on a forward link, its chevron run in one line of text,
			// so the chevron follows the last word of a label that wraps.
			body: 'text-action min-w-0 text-balance [overflow-wrap:break-word]',
			label: 'underline-offset-3 decoration-1',
			// The label's end padding is its place (4px and its own 14px), and padding
			// never parts from the last word; pulled into it, the chevron adds no
			// width, so no line breaks before it. The lift centres it on the text.
			tail: '-ms-3.5 inline-flex align-[calc(0.365em-0.4375rem)]',
			lead: 'inline-flex h-(--action-leading,1.25rem) shrink-0 items-center self-start rotate-180',
			// The merge with ChevronSlide's own list: under reduced motion the colour still fades.
			chevron: 'size-3.5 transition-colors duration-(--dur-fast) motion-reduce:transition-colors'
		},
		variants: {
			tone: {
				accent: {
					root: [
						'text-[var(--link-accent,var(--primary-text))]',
						'active:text-[color-mix(in_oklch,var(--link-accent,var(--primary-text))_75%,var(--ink-900))]'
					]
				},
				ink: {
					root: ['text-[var(--link-ink,var(--ink-700))]', 'active:text-ink-900', HOST_ACTIVE_ROOT],
					// The chevron is a descendant of the root, which is itself a host,
					// so this one hook covers the root's own hover/focus AND a host row's.
					chevron: ['text-ink-500', HOST_ACTIVE_CHEVRON]
				},
				quiet: {
					root: [
						'text-[var(--link-quiet,var(--ink-500))]',
						'active:text-[var(--link-ink,var(--ink-700))]',
						HOST_ACTIVE_ROOT
					]
				}
			},
			/**
			 * Below a 520px container the label becomes screen-reader-only and
			 * the chevron stands alone. Needs an ancestor with `@container`.
			 */
			fold: {
				// The chevron alone still makes a target 24 by 24px (WCAG 2.5.8).
				true: {
					root: '@max-[520px]:-me-1 @max-[520px]:max-w-[calc(100%+0.5rem)] @max-[520px]:min-h-6 @max-[520px]:min-w-6 @max-[520px]:justify-center',
					label: '@max-[520px]:sr-only',
					tail: '@max-[520px]:ms-0'
				},
				false: {}
			},
			/**
			 * A real <a>/<button> gets the kit hit area (44px, only where a coarse
			 * pointer exists, so stacked links under a mouse never overlap); a
			 * decorative span gets none.
			 */
			interactive: {
				true: { root: 'cursor-pointer hit-area' },
				false: {}
			}
		},
		defaultVariants: { tone: 'accent', fold: false, interactive: true }
	});

	export type DrillLinkTone = NonNullable<VariantProps<typeof drillLink>['tone']>;

	interface DrillLinkCommon {
		/** The link's ink: `accent` (default) or `ink`. */
		tone?: DrillLinkTone;
		/** Fold the label to screen-reader-only in a container under 520px. */
		fold?: boolean;
		/** The label. It is the whole accessible name; the chevron is aria-hidden. */
		children: Snippet;
		class?: string;
	}

	/** A forward link may carry disclosure state; a back link discloses nothing. */
	type DrillLinkDirection =
		| {
				/** A back link: the chevron leads and points to the inline start. */
				back: true;
				open?: never;
		  }
		| {
				back?: false;
				/** Disclosure: turns the chevron down and stops its nudge; the button form also sets aria-expanded. */
				open?: boolean;
		  };

	type AnchorForm = { href: string; onclick?: undefined } & Omit<
		HTMLAnchorAttributes,
		'href' | 'onclick' | 'class' | 'children'
	>;
	type ButtonForm = { href?: undefined; onclick: (e: MouseEvent) => void } & Omit<
		HTMLButtonAttributes,
		'onclick' | 'class' | 'children' | 'type'
	>;
	type StaticForm = { href?: undefined; onclick?: undefined } & Omit<
		HTMLAttributes<HTMLSpanElement>,
		'onclick' | 'class' | 'children'
	>;

	export type DrillLinkProps = DrillLinkCommon &
		DrillLinkDirection &
		(AnchorForm | ButtonForm | StaticForm);
</script>

<script lang="ts">
	import { ChevronSlide } from '../chevron-slide/index.js';

	let {
		href,
		onclick,
		tone = 'accent',
		fold = false,
		back = false,
		open,
		children,
		class: className,
		...rest
	}: DrillLinkProps = $props();

	const tag = $derived(href !== undefined ? 'a' : onclick ? 'button' : 'span');
	const s = $derived(drillLink({ tone, fold, interactive: tag !== 'span' }));
	/**
	 * The glyph's box has 4px of air after the arrow. A forward link gives it back beside its own air, so the
	 * arrow itself ends on the edge the link is set on. On the root, not in the line: there it would
	 * count as room for words and break the label. The width allows for the margins on both sides, or a
	 * link in a box as wide as its words would break.
	 */
	const end = $derived(back ? undefined : '-me-2 max-w-[calc(100%+0.75rem)]');

	// The types refuse `back` with `open`; untyped callers get told.
	$effect(() => {
		if (DEV && back && open !== undefined)
			console.warn('DrillLink: `open` is ignored on a back link; a back link discloses nothing.');
	});
</script>

{#snippet chevron()}
	<!-- `back` turns the WRAPPER round, so ChevronSlide's nudge (and its RTL
	     mirror) turns with it and a back link slides towards where it goes. It
	     stands on the first line of a label that wraps. -->
	<span class={back ? s.lead() : s.tail()} data-slot="drill-link-chevron"><ChevronSlide open={!back && (open ?? false)} class={s.chevron()} /></span>
{/snippet}

<!-- eslint-disable svelte/no-navigation-without-resolve -- caller-supplied href: the caller resolves its route, a primitive cannot -->
<svelte:element
	this={tag}
	href={tag === 'a' ? href : undefined}
	type={tag === 'button' ? 'button' : undefined}
	onclick={tag === 'button' ? onclick : undefined}
	aria-expanded={tag === 'button' && !back && open !== undefined ? open : undefined}
	data-slot="drill-link"
	data-chevron-host=""
	data-tone={tone}
	data-back={back ? '' : undefined}
	class={s.root({ class: [end, className] })}
	{...rest}
>
	{#if back}{@render chevron()}{/if}
	<span class={s.body()}><span class={s.label({ class: back ? undefined : 'pe-4.5' })} data-slot="drill-link-label">{@render children()}</span>{#if !back}{@render chevron()}{/if}</span>
</svelte:element>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
