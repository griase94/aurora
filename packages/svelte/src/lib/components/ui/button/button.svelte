<script lang="ts" module>
	import type { FormMessages } from '../form-messages.js';
	import { DEV } from 'esm-env';
	import { cn, type WithElementRef } from "../../../utils.js";
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from "svelte/elements";
	import { type VariantProps, tv } from "tailwind-variants";
	import "./button.css";

	// The neutral surface every filled variant locks to when it is `disabled`
	// (never a faded fill: a 50 % pink or green fails its own label). Ghost and
	// link have no fill to lock; they drop to the lowest readable ink instead.
	// Its edge is the 1px border, like every bordered variant's, so a disabled
	// act paints the same 44px box as the act beside it.
	const OFF =
		"disabled:not-aria-busy:bg-none disabled:not-aria-busy:bg-(--c-off) disabled:not-aria-busy:text-ink-500 " +
		"disabled:not-aria-busy:shadow-none disabled:not-aria-busy:border-(--c-off-edge)";

	/**
	 * The canonical variants. Every other name in `BUTTON_VARIANT_ALIASES`
	 * resolves to one of these and renders identically.
	 */
	const VARIANT = {
		// The duo: two isoluminant pinks on a double-width gradient; hover
		// slides it by --c-duo-shift instead of lightening, which cannot break the
		// white label's contrast. Every stop under the label clears 4.5:1 (guarded
		// in aurora-theme-contrast.test.ts). The glow yields to the focus ring.
		primary:
			"text-primary-foreground bg-(image:--c-duo) [background-size:200%_100%] [background-position:0%_0] shadow-(--c-elev) " +
			"hover:[background-position:var(--c-duo-shift)_0] hover:shadow-(--c-elev-hi) " +
			"active:[background-position:var(--c-duo-shift)_0] active:shadow-(--c-press) " +
			"focus-visible:shadow-none aria-busy:[background-position:0%_0] " +
			OFF,
		// Card ground behind the field edge: the quiet partner of a primary. The
		// hover is an opaque 6 % ink step on the card, never an opacity change.
		secondary:
			"bg-card text-ink-900 border-field-edge hover:bg-[color-mix(in_oklch,var(--card),var(--ink-900)_6%)] " +
			"aria-expanded:bg-[color-mix(in_oklch,var(--card),var(--ink-900)_6%)] " +
			OFF,
		// No ground until hovered: toolbar icons, Abbrechen beside a confirm.
		ghost:
			"text-ink-700 hover:bg-muted hover:text-ink-900 aria-expanded:bg-muted aria-expanded:text-ink-900 " +
			"disabled:not-aria-busy:text-ink-500",
		link: "text-primary-text underline-offset-4 hover:underline disabled:not-aria-busy:text-ink-500",
		// The commit that destroys: solid critical, white through the on-critical
		// role. A screen carries at most one of these, inside the confirm.
		critical:
			"bg-severity-critical text-severity-critical-foreground hover:bg-severity-critical-hover " + OFF,
		// The destructive action while it still sits on a page or in a row: the
		// critical tint with its on-tint ink (>= 4.5:1 in Light and Dark) behind
		// the critical edge, so it never out-shouts the primary beside it.
		"critical-subtle":
			"bg-severity-critical-tint text-severity-critical-on-tint border-severity-critical-edge " +
			"hover:bg-destructive-tint-hover " +
			OFF,
		// The act of a recoverable confirm („Alle Geräte abmelden“): the warn
		// tint with its on-tint ink (4.59:1 in Light, 7.9:1 in Dark) behind the
		// warn edge, so badge and act share one tone and red stays for what
		// cannot be undone. The ground never moves on hover: any step on it
		// takes the Light label under 4.5:1 (a 6 % ink step measured 3.99), so
		// hover draws the edge in the warn mark, two pixels strong, instead.
		"warn-subtle":
			"bg-severity-warn-tint text-severity-warn-on-tint border-severity-warn-edge " +
			"hover:border-severity-warn-accent hover:ring-1 hover:ring-inset hover:ring-severity-warn-accent " +
			OFF,
		// A confirm whose outcome is good and final („bezahlt“, „erstattet“).
		// --cta-success, not the Einnahme green: an action never borrows an
		// identity hue.
		success: "bg-cta-success text-(--positive-foreground) hover:bg-cta-success-hover " + OFF,
		// A solid fill the caller names (the tone slot): `--button-fill`
		// behind the primary foreground. Core ships no identity hue of its
		// own; an app's identity act sets the property, as the reference app's
		// booking button does with the fill of the booking type it creates. The
		// caller owns the label's 4.5:1 on its fill; a caller that sets none
		// gets the primary's --primary-strong, never a transparent ground
		// under the white label. Hover deepens through
		// brightness, so no second hue per fill is needed; gated and the glow
		// read the same property (button.css).
		fill: "bg-[color:var(--button-fill,var(--primary-strong))] text-primary-foreground hover:brightness-105 active:brightness-95 " + OFF,
	} as const;

	/**
	 * Old variant names, kept as deprecated aliases until the next major version removes them. A
	 * unit test asserts each still renders exactly its target.
	 * @deprecated use the canonical name on the right.
	 */
	export const BUTTON_VARIANT_ALIASES = {
		default: "primary",
		outline: "secondary",
		quiet: "ghost",
		danger: "critical",
		destructive: "critical-subtle",
		"danger-outline": "critical-subtle",
		safe: "success",
	} as const satisfies Record<string, keyof typeof VARIANT>;

	// md and cta wrap a label that no longer fits (200 % text, a narrow
	// column) between words, balanced; a word that alone is wider than the
	// button hyphenates (lang="de"), long compounds only (10 letters, 4 on
	// each side). The button never grows past its container (`max-w-full`),
	// so a wrapped row gives it the full line. With an icon, a wrapped label
	// lays out as one centred line flow once the button has measured it
	// (`data-wrapped`, button.css): the icon leads the first line and every
	// line centres. Until then (server render) the lines start beside the
	// icon, so it is never stranded at the far edge. sm and the icon sizes
	// stay on one line.
	//
	// `break-word`, not `anywhere`, by default: `anywhere` lowers the
	// min-content width to one glyph, and wherever the button's width COMES
	// from its min-content (a table cell, an auto grid track, a basis-0 flex
	// row) it shrank to a letter per line (CA1, DecisionBand r3).
	export const BUTTON_WRAP =
		"max-w-full whitespace-normal text-balance hyphens-auto [hyphenate-limit-chars:10_4_4] [overflow-wrap:break-word] " +
		"has-[>svg,[data-slot=button-label]>svg]:text-start";
	const WRAP = BUTTON_WRAP;
	/**
	 * For a container that decides its buttons' width: a column that stretches
	 * them (`w-full`), or a row whose buttons keep a real basis (the default
	 * `auto`, or `flex-[1_1_9rem]`) and wrap onto their own line. There a word
	 * longer than the whole line (200 % text in a narrow sheet) may break
	 * inside the button instead of running out of it. Never on a table cell,
	 * an auto grid track or a basis-0 row: there the width comes from the
	 * min-content, which `anywhere` shrinks to one glyph.
	 */
	export const BUTTON_FIT_CONTAINER = "[&_[data-button-size]]:[overflow-wrap:anywhere]";

	// Padding steps 12 / 16 / 20; every size shares the control radius from the base.
	const SIZE = {
		// Dense inline only (a row's own action, a chip-row tool): 32 visible,
		// grown to 44 under a coarse pointer by the invisible hit area.
		// The dense rows' 13px body type, so a row action fits the row it sits
		// in. Written as properties: tailwind-merge reads `text-body` as a
		// colour and would drop the variant's label colour beside it.
		// Medium weight on purpose: semibold at 13px darkens a dense row more
		// than the row's own text (sizes table, Button.mdx).
		sm: "[font-size:var(--text-body)] [line-height:var(--text-body--line-height)] h-8 gap-1.5 px-3 hit-area has-data-[icon=inline-start]:pl-2.5 has-data-[icon=inline-end]:pr-2.5",
		// THE default: 44 on a phone, 40 from md, the step every row control
		// takes, so a bare <Button> matches the field and the toolbar beside it.
		// A minimum, not a height: at 200 % text the label wraps between words
		// (WRAP) and the button grows instead of clipping it (WCAG 1.4.4).
		// `md:min-h-10` is load-bearing: without it `min-h-11` outranks it.
		// py-2: one 20px line plus padding plus the 1px border is 38, under both
		// minimums, so the minimum is the height (py-2.5 made it 42 from md).
		// `pointer-coarse:min-h-11`: a touch tablet at md keeps
		// the 44 a finger needs; only a fine pointer steps down to 40.
		md: "h-auto min-h-11 gap-2 px-4 py-2 font-semibold md:min-h-10 pointer-coarse:min-h-11 " + WRAP,
		// A form's, dialog's or page's one action: 44 at every width, the height
		// of the fields it submits. Never add an md height to it.
		cta: "h-auto min-h-11 gap-2 px-5 py-2 font-semibold " + WRAP,
		"icon-sm": "size-8 hit-area",
		// 44 on a phone, 40 from md; `h-11 w-11` (no min-h) keeps the canon test
		// reading the same 44/40 step as `md`.
		icon: "h-11 w-11 md:h-10 md:w-10 pointer-coarse:h-11 pointer-coarse:w-11 [&_svg:not([class*='size-'])]:size-5",
	} as const;

	/**
	 * Old size names, kept as deprecated aliases until the next major version. `default` is the old
	 * 32px default, which is `sm` now; a Button without a size is `md`.
	 * @deprecated use the canonical name on the right.
	 */
	export const BUTTON_SIZE_ALIASES = {
		default: "sm",
		xs: "sm",
		lg: "md",
		row: "md",
		"icon-xs": "icon-sm",
		"icon-lg": "icon",
		"icon-toolbar": "icon",
		"icon-cta": "icon",
	} as const satisfies Record<string, keyof typeof SIZE>;

	function withAliases<T extends Record<string, string>, A extends Record<string, keyof T>>(canon: T, aliases: A) {
		const out: Record<string, string> = { ...canon };
		for (const [alias, target] of Object.entries(aliases)) out[alias] = canon[target as keyof T] as string;
		return out as { [K in keyof T | keyof A]: string };
	}

	export const buttonVariants = tv({
		// Focus is the one `focus-ring` outline (2px --ring, transparent 2px gap),
		// which forced colours keep; no outline utility at rest. Press is the one
		// grammar from motion.css (`press-scale`). Busy keeps its colour and shows
		// the spinner; disabled locks per variant (OFF), never by opacity.
		base:
			"group/button inline-flex shrink-0 touch-manipulation items-center justify-center whitespace-nowrap select-none " +
			// The fill paints the border box: a solid act and a bordered one are
			// the same 44px to the eye, not 42 beside 44.
			"rounded-control border border-transparent bg-origin-border text-sm font-medium " +
			"focus-visible:focus-ring press-scale " +
			"transition-[color,background-color,background-position,border-color,box-shadow,scale] duration-(--dur-fast) ease-out " +
			"disabled:pointer-events-none aria-busy:cursor-progress " +
			"[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0 ",
		variants: {
			variant: withAliases(VARIANT, BUTTON_VARIANT_ALIASES),
			size: withAliases(SIZE, BUTTON_SIZE_ALIASES),
		},
		defaultVariants: {
			variant: "primary",
			size: "md",
		},
	});

	/** The canonical variant a name renders as (aliases resolved). */
	export function resolveButtonVariant(v: string | undefined): keyof typeof VARIANT {
		const key = v ?? "primary";
		return (BUTTON_VARIANT_ALIASES as Record<string, keyof typeof VARIANT>)[key] ?? (key as keyof typeof VARIANT);
	}
	/** The canonical size a name renders as (aliases resolved). */
	export function resolveButtonSize(s: string | undefined): keyof typeof SIZE {
		const key = s ?? "md";
		return (BUTTON_SIZE_ALIASES as Record<string, keyof typeof SIZE>)[key] ?? (key as keyof typeof SIZE);
	}
	export const BUTTON_VARIANTS = Object.keys(VARIANT) as (keyof typeof VARIANT)[];
	export const BUTTON_SIZES = Object.keys(SIZE) as (keyof typeof SIZE)[];

	export type ButtonVariant = VariantProps<typeof buttonVariants>["variant"];
	export type ButtonSize = VariantProps<typeof buttonVariants>["size"];

	/**
	 * The charge props are a union, so a misuse is a TYPE error before it is a
	 * runtime one: `charge` and `chargeFor` never together, and the moment /
	 * origin / quiet props only beside a source. The dev console.error stays as
	 * the second net for a wrong field id.
	 */
	type ChargeExtras = {
		/**
		 * The moment at charge 1. `in-place` (default) plays the app's one
		 * completion moment on the button, the same `--done-moment` knobs a
		 * `done` plays (motion.css; the full fill arriving is the whole moment); `fly` sends the field's check into the button
		 * first, then that moment (needs a source). `bloom` and `spring` are
		 * deprecated aliases of `in-place`: the charge had its own bloom and
		 * spring until they became one moment with `done`.
		 */
		chargeMoment?: "in-place" | "fly" | "bloom" | "spring";
		/** `fly`: where the check flies from (the smart field's status mark). */
		chargeFrom?: HTMLElement | null;
		/**
		 * The value became complete without the person typing it (a late
		 * browser restore, an autofill, a prefill after the first frame): show
		 * the full button without the completion moment. Feed it from the
		 * field's `SmartFieldState.quiet`.
		 */
		chargeQuiet?: boolean;
	};
	type NoCharge = {
		charge?: undefined;
		chargeFor?: undefined;
		chargeMoment?: undefined;
		chargeFrom?: undefined;
		chargeQuiet?: undefined;
	};
	type OwnCharge = ChargeExtras & {
		/**
		 * Charge: how complete the
		 * one value this button waits for is, 0..1, from a smart field's honest
		 * `progress`. The landing CTA's mechanics as a kit prop: while charging,
		 * the button wears the gated surface with an ink label (AA at every
		 * stage) and a soft wash of the tone's duo slides in (capped at 90 %,
		 * so "almost" never looks done); at 1 it becomes the variant's own
		 * fill and the app's one completion moment plays once, the same one a
		 * `done` plays (`chargeMoment`, the `--done-moment` knobs). Falling
		 * back (a complete value that is wrong) drains the wash in one
		 * --dur-base settle. Omit the prop and nothing changes.
		 *
		 * Honest use only: a form with one decisive value and this button as
		 * its obvious next step (IBAN step, sign-in email, AUS lookup). The
		 * charge is decoration, never a gate: the button stays clickable and
		 * the smart submit guard decides; announcements come from the field.
		 *
		 * Reduced motion: the wash width still follows every keystroke, with
		 * no transition; completion is a colour switch without movement.
		 */
		charge: number | undefined;
		chargeFor?: undefined;
	};
	type FieldCharge = ChargeExtras & {
		/**
		 * Experimental: the input id of a smart
		 * field that registers a charge source. The button
		 * reads that field's charge, whether its value arrived quietly and
		 * where its status sits (the `fly` origin): no hand-wiring. Use
		 * `charge` only for a progress of your own. A wrong id, or both props,
		 * is a dev-time console.error that names the fix (owner decision, 08.10).
		 * Example: an IbanField with `id="iban"` and its submit Button with
		 * `chargeFor="iban"`.
		 *
		 * Several ids charge from all of them: the button is as far as the
		 * least complete field (`chargeFor={['datum', 'betrag']}`), quiet only
		 * when every one is, and `fly` starts at the field that completed last.
		 */
		chargeFor: string | readonly string[] | undefined;
		charge?: undefined;
	};
	export type ButtonChargeProps = NoCharge | OwnCharge | FieldCharge;

	export type ButtonProps = WithElementRef<HTMLButtonAttributes> &
		WithElementRef<HTMLAnchorAttributes> & {
			/** Overrides of this instance's words (the form family). */
			messages?: Partial<FormMessages>;
			/** The button's job: `primary` (the one pink act of a view), `secondary`, `ghost`, `link`, `critical` (an act that destroys), `critical-subtle`, `warn-subtle`, `success` or `fill` (paints the colour the caller sets in `--button-fill`); older names are aliases. */
			variant?: ButtonVariant;
			/** `md` (default, 44 px tall), `sm` for a dense row, `cta` for a page's lead act, `icon` for a square glyph button and `icon-sm` for a dense one. */
			size?: ButtonSize;
			/**
			 * Submit in flight: `aria-busy` plus `aria-disabled`, a spinner, and a
			 * second press is refused. The button keeps its focus (it is never
			 * natively disabled while busy, so focus does not fall to the page) and
			 * the width it had at rest (measured once as it starts).
			 *
			 * The spinner costs nothing at rest: `loading={false}` and no prop at
			 * all render the same geometry. While busy it takes the place of the
			 * first icon when there is one, so the width stays exact; without an
			 * icon it steps in before the label, which stays visible (a busy label
			 * such as „Wird gespeichert …“ is read, not hidden), and the button
			 * never gets narrower than it was at rest.
			 */
			loading?: boolean;
			/**
			 * The commit waits for something (a selection, a missing field): it stays
			 * focusable and announced (`aria-disabled`, `data-gate`), wears the gated
			 * surface, and refuses its default action (submit, navigation). Your
			 * `onclick` still runs, so it can point at the reason; put the reason in a
			 * GateReason beside the button and link it with `aria-describedby`. On a
			 * link, Enter runs that handler too (a link without href fires no click
			 * on its own). Never
			 * use `disabled` for this: a disabled button leaves the tab order and can
			 * not say why.
			 */
			gated?: boolean;
			/**
			 * Success, confirmed in place, on the button that was pressed
			 * (no toast for it). While `done` is true the label cross-fades to a
			 * drawn check plus `doneLabel`; after 1600 ms (`BUTTON_DONE_MS`) the
			 * button sets `done` back to `false` itself, so `bind:done` is the
			 * natural way to use it (a plain `done={true}` also works: the reset
			 * is then a local override until the caller changes the prop).
			 *
			 * Same slot rule as `loading`: passing the prop AT ALL (`done={false}`
			 * included) stacks the label and the done label in one grid cell from
			 * the first paint, so the button is as wide as the WIDER of the two in
			 * every state and nothing reflows at the moment of success. A button
			 * that never confirms omits the prop and its markup is unchanged.
			 *
			 * `done` never disables: the button stays clickable and focusable.
			 * `loading` wins over `done` while both are true. The change is
			 * spoken once through the shared polite region (`$lib/a11y/announce`),
			 * outside the button: a live region inside a focused button is read
			 * unreliably, and the button's own name already becomes `doneLabel`.
			 */
			done?: boolean;
			/** The confirmation that replaces the label while `done` (default: the form family's `done`, "Saved"). */
			doneLabel?: string;
			/**
			 * How long `done` holds before the label returns, in ms (default 1600,
			 * `BUTTON_DONE_MS`). An infinite value holds until the caller sets
			 * `done` back: for a Handbuch frame or a screenshot, rarely in a screen.
			 */
			doneMs?: number;
		} & ButtonChargeProps;

	/** How long the done state holds before the label returns (ms). */
	export const BUTTON_DONE_MS = 1600;

	/**
	 * Which side of a wrapped label its icon is on, or "" when the label is
	 * on one line (or has no icon). A flex row lays a wrapped label out as one
	 * box as wide as the rest of the line, so its lines can only hug the icon
	 * or sit centred away from it; while it wraps, the button lays its content
	 * out as one centred line flow instead (button.css `[data-wrapped]`): the
	 * icon leads the first line, or trails the last, and every line centres.
	 */
	export function wrappedIconSide(el: Element): "" | "lead" | "trail" {
		const label = el.querySelector(":scope > [data-slot=button-label].contents");
		const host = label ?? el;
		let side: "" | "lead" | "trail" = "";
		let sawText = false;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a local tally, not state
		const tops = new Set<number>();
		const range = document.createRange();
		for (const n of host.childNodes) {
			if (n instanceof SVGElement) {
				if (!side) side = sawText ? "trail" : "lead";
				continue;
			}
			if (n instanceof Element && n.getAttribute("data-slot")?.startsWith("button-")) continue;
			if (!n.textContent?.trim()) continue;
			sawText = true;
			range.selectNodeContents(n);
			for (const r of range.getClientRects()) if (r.width > 0) tops.add(Math.round(r.top));
		}
		range.detach();
		return side && tops.size > 1 ? side : "";
	}

	// One observer for every md and cta button with an icon on the page.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a registry, not state
	const wrapWatchers = new Map<Element, () => void>();
	let wrapObserver: ResizeObserver | null = null;
	export function watchWrap(el: Element, onChange: () => void): () => void {
		if (typeof ResizeObserver === "undefined") return () => {};
		wrapObserver ??= new ResizeObserver((entries) => {
			for (const e of entries) wrapWatchers.get(e.target)?.();
		});
		wrapWatchers.set(el, onChange);
		wrapObserver.observe(el);
		return () => {
			wrapWatchers.delete(el);
			wrapObserver?.unobserve(el);
		};
	}
</script>

<script lang="ts">
	import { formMessages } from "../form-messages.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { IconSwap } from "../icon-swap/index.js";
	import { announce } from "../../../a11y/announce.js";
	import { onMount, untrack } from "svelte";
	import { chargeSourceIds, chargeSourceOf, type ChargeSource } from "./charge-source.js";
	import Check from "@lucide/svelte/icons/check";

	let {
		class: className,
		variant = "primary",
		size = "md",
		ref = $bindable(null),
		href = undefined,
		type = "button",
		disabled,
		loading,
		gated = false,
		done = $bindable(),
		doneLabel: doneLabelProp,
		doneMs = BUTTON_DONE_MS,
		charge: chargeProp,
		chargeFor,
		chargeMoment = "in-place",
		chargeFrom: chargeFromProp,
		chargeQuiet: chargeQuietProp = false,
		onclick,
		onkeydown,
		children,
		messages: ownMessages,
		...restProps
	}: ButtonProps = $props();
	const t = useMessages(formMessages, () => ownMessages);
	const doneLabel = $derived(doneLabelProp ?? t.done);

	const canonVariant = $derived(resolveButtonVariant(variant ?? undefined));
	const canonSize = $derived(resolveButtonSize(size ?? undefined));

	// Only the explicit prop disables natively. Busy is aria-disabled and
	// refused in handleClick, so a focused button that starts a submit keeps
	// its focus instead of dropping it to <body>. Busy wins over disabled:
	// „running“ is the true statement, and it keeps the button focusable.
	const busy = $derived(loading === true);
	const isDisabled = $derived(!!disabled && !busy);
	// The spinner is in the markup because the prop was used; at rest it has
	// no box, so `loading={false}` and no prop render the same geometry.
	const hasSpinnerSlot = $derived(loading !== undefined);
	// Same contract for the done layer: reserved because the prop was used.
	const hasDoneSlot = $derived(done !== undefined);
	// Loading wins: a button still in flight cannot have succeeded.
	const showDone = $derived(done === true && !loading);

	// Busy never gets narrower than rest: measured once as loading starts,
	// released as it ends. A minimum, not a lock: a longer busy label (or the
	// spinner of an icon-less button) may widen it, but it never shrinks under
	// the pointer. The layout width, not getBoundingClientRect: a button still
	// easing back from its press scale would lock 2 % narrow.
	let restWidth = $state<number | null>(null);
	$effect.pre(() => {
		const b = busy;
		untrack(() => {
			if (b && restWidth === null && ref) {
				restWidth = parseFloat(getComputedStyle(ref).width) || null;
			} else if (!b) restWidth = null;
		});
	});

	// Busy refuses everything: a second submit never leaves. Gated refuses
	// the default action (submit, navigation) but lets the caller's handler
	// run, so it can point at the reason.
	function handleClick(e: MouseEvent) {
		if (busy) {
			e.preventDefault();
			return;
		}
		if (gated) e.preventDefault();
		(onclick as ((e: MouseEvent) => void) | null | undefined)?.(e);
	}

	// A link without href (gated or busy) fires no click on Enter, so the
	// caller's handler that points at the reason would only run by pointer.
	function handleKeydown(e: KeyboardEvent) {
		(onkeydown as ((e: KeyboardEvent) => void) | null | undefined)?.(e);
		if (e.defaultPrevented || e.key !== "Enter" || !href || isDisabled || !(gated || busy)) return;
		e.preventDefault();
		ref?.click();
	}

	// Charge: from a field (`chargeFor`) or a number (`charge`).
	const chargeIds = $derived(
		chargeFor === undefined ? [] : typeof chargeFor === "string" ? [chargeFor] : [...chargeFor]
	);
	const sources = $derived(chargeIds.map((i) => chargeSourceOf(i)));
	// Several fields: the least complete one says how far the button is.
	const low = $derived(
		sources.reduce<ChargeSource | undefined>(
			(a, s) => (!s ? a : !a || s.value < a.value ? s : a),
			undefined
		)
	);
	const charge = $derived(
		chargeFor !== undefined
			? sources.some((s) => !s)
				? 0
				: (low?.value ?? 0)
			: chargeProp
	);
	// `fly` starts at the field that completed last: the least complete one
	// until everything is complete, remembered across that last step.
	let lastLowFrom = $state<HTMLElement | null>(null);
	$effect(() => {
		if (low && low.value < 1) lastLowFrom = low.from;
	});
	const chargeFrom = $derived(
		chargeFromProp ?? (low && low.value < 1 ? low.from : (lastLowFrom ?? low?.from ?? null))
	);
	const chargeQuiet = $derived(
		chargeQuietProp || (sources.length > 0 && sources.every((s) => !!s?.quiet))
	);
	// Present because the prop was used, like the other slots.
	const hasCharge = $derived(chargeFor !== undefined || chargeProp !== undefined);

	// Great DX (owner decision, 08.10): a charge that cannot work says so in dev, with the
	// fix, instead of a button that silently never fills.
	// Reactive: re-checked whenever the binding or the registry changes, and only
	// once it has been wrong for 600 ms (a wizard step, a field behind an {#if}
	// that opens after a fetch, never raises a false alarm).
	$effect(() => {
		if (!DEV) return;
		void chargeFor;
		void chargeProp;
		void sources;
		void chargeMoment;
		void chargeFromProp;
		void chargeQuietProp;
		const t = setTimeout(() => {
			const label = ref?.textContent?.trim() || "Button";
			const missing = chargeIds.filter((i) => !chargeSourceOf(i));
			if (chargeFor !== undefined && chargeProp !== undefined)
				console.error(
					`[Button "${label}"] has both chargeFor="${chargeIds.join(", ")}" and charge={${chargeProp}}: pick one. ` +
						'chargeFor binds the field (progress, quiet, fly origin); charge is for a progress of your own.'
				);
			else if (chargeFor !== undefined && !chargeIds.length)
				console.error(`[Button "${label}"] chargeFor is an empty list: name at least one field id.`);
			else if (missing.length)
				console.error(
					`[Button "${label}"] chargeFor="${chargeIds.join(", ")}": no smart field with ` +
						`${missing.map((i) => `id="${i}"`).join(" or ")} on this page` +
						` (fields that can charge: ${chargeSourceIds().map((i) => `"${i}"`).join(', ') || 'none'}). ` +
						'Give the field that id, or pass charge={0..1} from your own progress.'
				);
			else if (chargeProp !== undefined && (Number.isNaN(chargeProp) || chargeProp < 0 || chargeProp > 1))
				console.error(
					`[Button "${label}"] charge={${chargeProp}} is not a progress 0..1. ` +
						'Bind the field instead (chargeFor="<field id>"), or clamp your own progress (NaN → 0).'
				);
			else if (!hasCharge && (chargeQuietProp || chargeFromProp || chargeMoment === "fly"))
				console.error(
					`[Button "${label}"] has chargeMoment/chargeFrom/chargeQuiet but nothing to charge from: ` +
						'add chargeFor="<field id>" (or charge={0..1}).'
				);
			else if (hasCharge && chargeMoment === "fly" && !chargeFrom)
				console.error(
					`[Button "${label}"] chargeMoment="fly" needs an origin: use chargeFor="<field id>" ` +
						'(its status mark), or pass chargeFrom.'
				);
		}, 600);
		return () => clearTimeout(t);
	});
	const charged = $derived(hasCharge && (charge ?? 0) >= 1);
	// `fly`: the check is still on its way; the button holds at 0.9 until it lands.
	let flying = $state(false);
	const shownCharged = $derived(charged && !flying);
	// The wash stops at 90 % until the value is complete.
	const chargeP = $derived(shownCharged ? 1 : flying ? 0.9 : Math.max(0, Math.min(0.9, (charge ?? 0) * 0.9)));
	// A button that is complete by its first frame (a prefilled IBAN, a
	// restored draft: the field's state arrives during mount) shows it
	// without the moment; only a completion after that plays.
	let wasCharged = false;
	let mountedFrame = false;
	onMount(() => {
		const raf = requestAnimationFrame(() => (mountedFrame = true));
		return () => cancelAnimationFrame(raf);
	});
	$effect(() => {
		const c = charged;
		const el = ref;
		untrack(() => {
			if (c && !wasCharged && el && mountedFrame && !chargeQuiet) playCompletion(el);
			wasCharged = c;
		});
	});

	// The charge plays the app's one completion moment: the same knobs a
	// `done` plays (motion.css), so a pick changes both. These are
	// every keyframe a knob can name; the knob in force narrows it per pop.
	const MOMENT_ANIMATIONS = new Set(["done-bloom", "done-glow", "done-puff", "done-puff-still"]);
	// The pop never outlives this, even when its animation is cancelled (the
	// button hidden mid-moment): a stale attribute would replay it on show.
	const POP_MAX_MS = 1200;
	let popEnd: AbortController | null = null;

	/**
	 * The keyframes the knobs name right now, host and mark. `null` when no
	 * stylesheet sets the knobs (a unit test): then any moment keyframe ends
	 * the pop. An empty set: the pick is A, nothing plays, nothing to mark.
	 */
	function momentNames(el: HTMLElement, reduced: boolean): Set<string> | null {
		const cs = getComputedStyle(el);
		const suffix = reduced ? "-reduced" : "";
		const names = [`--done-moment${suffix}`, `--done-moment-mark${suffix}`].map((k) =>
			cs.getPropertyValue(k).trim(),
		);
		if (names.every((n) => n === "")) return null;
		return new Set(names.filter((n) => n !== "" && n !== "none"));
	}

	function playCompletion(el: HTMLElement) {
		// Reduced motion keeps the moment but drops the travel: no flying check,
		// and the knobs' -reduced pair plays instead (button.css).
		const reduced =
			typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
		const pop = () => {
			popEnd?.abort();
			el.removeAttribute("data-charge-pop");
			const pending = momentNames(el, reduced);
			if (pending?.size === 0) return;
			const ctl = (popEnd = new AbortController());
			void el.offsetWidth;
			el.setAttribute("data-charge-pop", "");
			const clear = () => {
				el.removeAttribute("data-charge-pop");
				ctl.abort();
			};
			const safety = setTimeout(clear, POP_MAX_MS);
			ctl.signal.addEventListener("abort", () => clearTimeout(safety));
			// animationend bubbles from children (the drawn check, the spinner):
			// only the moment's own ends on the button (or its ::before mark)
			// count, and the pop clears once every one of them has ended.
			el.addEventListener(
				"animationend",
				(e) => {
					if (e.target !== el) return;
					if (pending) {
						if (!pending.delete(e.animationName)) return;
						if (pending.size === 0) clear();
					} else if (MOMENT_ANIMATIONS.has(e.animationName)) clear();
				},
				{ signal: ctl.signal },
			);
		};
		if (reduced || chargeMoment !== "fly" || !chargeFrom || typeof document === "undefined") {
			pop();
			return;
		}
		// C: the field's CHECK (its glyph on its tint, cloned from the status mark)
		// travels into the button (a fixed layer, so the button's overflow clip
		// cannot cut it); the button holds at the wash's 0.9 until it lands, then
		// turns full and plays the completion moment: cause before effect.
		const a = chargeFrom.getBoundingClientRect();
		if (!a.width && !a.height) {
			// The origin has no box (display:none): a clone would fly from (0,0).
			if (DEV)
				console.error(
					`[Button] chargeMoment="fly" but the field's status mark has no box (display:none). ` +
						"Show the status slot or use chargeMoment=\"in-place\"; played the moment in place instead."
				);
			pop();
			return;
		}
		const b = el.getBoundingClientRect();
		const dot = chargeFrom.cloneNode(true) as HTMLElement;
		dot.removeAttribute("id");
		dot.setAttribute("aria-hidden", "true");
		dot.setAttribute("data-slot", "button-charge-fly");
		dot.setAttribute("data-s", "check");
		dot.removeAttribute("data-quiet");
		Object.assign(dot.style, {
			position: "fixed",
			left: `${a.left}px`,
			top: `${a.top}px`,
			width: `${a.width}px`,
			height: `${a.height}px`,
			margin: "0",
			zIndex: "60",
			pointerEvents: "none",
		});
		flying = true;
		document.body.append(dot);
		const dx = b.left + b.width / 2 - (a.left + a.width / 2);
		const dy = b.top + b.height / 2 - (a.top + a.height / 2);
		const anim = dot.animate(
			[
				{ transform: "translate(0, 0) scale(1)", opacity: 1 },
				{ transform: `translate(${dx * 0.55}px, ${dy * 0.2}px) scale(1.15)`, opacity: 1, offset: 0.6 },
				{ transform: `translate(${dx}px, ${dy}px) scale(0.6)`, opacity: 0 },
			],
			// The ladder, read from the element: the overlay rung and --ease-out.
			{
				duration: parseFloat(getComputedStyle(el).getPropertyValue("--dur-overlay")) || 380,
				easing: getComputedStyle(el).getPropertyValue("--ease-out").trim() || "ease-out",
			},
		);
		anim.onfinish = () => {
			dot.remove();
			flying = false;
			pop();
		};
	}

	// A wrapped label with an icon centres as one line flow (wrappedIconSide).
	// md and cta only: sm and the icon sizes never wrap; the done stack keeps
	// its own grid.
	let wrapped = $state<"" | "lead" | "trail">("");
	$effect(() => {
		const el = ref;
		if (!el || hasDoneSlot || (canonSize !== "md" && canonSize !== "cta")) {
			wrapped = "";
			return;
		}
		const check = () => (wrapped = wrappedIconSide(el));
		check();
		return watchWrap(el, check);
	});

	// The done state is a moment, not a mode: it returns on its own. The timer
	// keys on `showDone`, so a `done` that was set while `loading` was still
	// true starts its window the moment loading ends, never earlier.
	$effect(() => {
		if (!showDone) return;
		// From the button itself: inside a modal sheet the message is spoken
		// from a region in that sheet (readers ignore regions outside it).
		announce(doneLabel, { from: untrack(() => ref) });
		if (!Number.isFinite(doneMs)) return;
		const t = setTimeout(() => (done = false), doneMs);
		return () => clearTimeout(t);
	});
</script>

{#snippet spinner()}
	<!-- The busy mark: it has no box at rest. While busy it takes the place of
	     the caller's first icon when one follows directly (that icon steps
	     aside, button.css), else it steps in before the label. -->
	<span data-slot="button-spinner" aria-hidden="true">
		{#if loading}
			<LoaderCircle class="motion-safe:animate-spin motion-reduce:animate-pulse" />
		{/if}
	</span>
{/snippet}

{#snippet chargeLayer()}
	<!-- The wash: a feathered window slides in from the left while the fill
	     inside it stays put, so the duo's gradient never stretches. -->
	<span data-slot="button-charge" class="btn-charge-window" aria-hidden="true" style:--charge={chargeP}>
		<span class="btn-charge-fill"></span>
	</span>
{/snippet}

{#snippet content()}
	{#if hasCharge}{@render chargeLayer()}{/if}
	{#if hasDoneSlot}
		<!-- The done stack: label and confirmation share one grid cell, so the
		     button is as wide as the wider layer in every state and nothing
		     reflows at the moment of success. -->
		<span data-slot="button-label-stack" class="inline-grid [gap:inherit] [&>*]:[grid-area:1/1]">
			<span
				data-slot="button-label"
				class="inline-flex items-center justify-center [gap:inherit]"
				aria-hidden={showDone ? "true" : undefined}
			>
				{#if hasSpinnerSlot}{@render spinner()}{/if}
				{@render children?.()}
			</span>
			<!-- Joins the accessibility tree only while shown, so the button's name
			     IS the confirmation then. The check draws itself (IconSwap draw);
			     the swap timing is the completion moment in button.css. -->
			<span
				data-slot="button-done"
				class="inline-flex items-center justify-center gap-1.5"
				aria-hidden={showDone ? undefined : "true"}
			>
				<IconSwap swapped={showDone} draw>
					{#snippet a()}{/snippet}
					{#snippet b()}<Check strokeWidth={2.25} aria-hidden="true" />{/snippet}
				</IconSwap>
				{doneLabel}
			</span>
		</span>
	{:else if hasSpinnerSlot}
		<!-- No box at rest (display: contents), so the label lays out exactly as
		     without the prop; while busy it can step out as one piece. -->
		<span data-slot="button-label" class="contents">
			{@render spinner()}
			{@render children?.()}
		</span>
	{:else}
		{@render children?.()}
	{/if}
{/snippet}

<!-- eslint-disable svelte/no-navigation-without-resolve -- the primitive forwards a caller-supplied in-app href -->
{#if href}
	<a
		bind:this={ref}
		data-slot="button"
		class={cn(buttonVariants({ variant, size }), className)}
		href={isDisabled || gated || busy ? undefined : href}
		aria-disabled={isDisabled || gated || busy ? "true" : undefined}
		aria-busy={busy ? "true" : undefined}
		data-gate={gated ? "" : undefined}
		data-done={showDone ? "" : undefined}
		data-charge={hasCharge ? (shownCharged ? "full" : "charging") : undefined}
		role={isDisabled || gated || busy ? "link" : undefined}
		tabindex={isDisabled ? -1 : gated || busy ? 0 : undefined}
		style:min-inline-size={restWidth ? `${restWidth}px` : undefined}
		onclick={handleClick}
		onkeydown={handleKeydown}
		{...restProps}
		data-variant={canonVariant}
		data-button-size={canonSize}
		data-wrapped={wrapped || undefined}
	>
		{@render content()}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<button
		bind:this={ref}
		data-slot="button"
		class={cn(buttonVariants({ variant, size }), className)}
		{type}
		disabled={isDisabled}
		aria-disabled={(gated || busy) && !isDisabled ? "true" : undefined}
		aria-busy={busy ? "true" : undefined}
		data-gate={gated ? "" : undefined}
		data-done={showDone ? "" : undefined}
		data-charge={hasCharge ? (shownCharged ? "full" : "charging") : undefined}
		style:min-inline-size={restWidth ? `${restWidth}px` : undefined}
		onclick={handleClick}
		onkeydown={handleKeydown}
		{...restProps}
		data-variant={canonVariant}
		data-button-size={canonSize}
		data-wrapped={wrapped || undefined}
	>
		{@render content()}
	</button>
{/if}
