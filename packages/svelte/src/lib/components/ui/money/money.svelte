<script lang="ts" module>
	import { DEV } from 'esm-env';
	import { cn, type WithElementRef } from "../../../utils.js";
	import type { HTMLAttributes } from "svelte/elements";
	import { formatMoney as formatAmount, formatPlainAmount } from "../../../engines/money/format.js";
	import { useAurora } from "../_shared/aurora-context.js";
	import { warnNoCurrency } from "./no-currency.js";

	export type MoneyForceSign = "always" | "never" | "auto";

	/**
	 * What the amount IS, which decides its ink:
	 *  - `einnahme`: the green `--positive-text`;
	 *  - `ausgabe`: Mulberry `--money-expense-text` (keeps it);
	 *  - `spende`: the violet `--spende-text`;
	 *  - `saldo`: by its sign, positive green or Ausgabe Mulberry;
	 *  - `neutral`: ink-900.
	 * Without `kind` an amount is ink-900: a number says nothing about good or
	 * bad until its role is known.
	 *
	 * The KIND carries the direction; the value is the amount as the record
	 * stores it. An Einnahme, Spende or Ausgabe of 60 € is 6000 (the
	 * `betrag_cents` of its row, always positive), and an Ausgabe prints
	 * „−60,00 €" in Mulberry (keeps its minus). A NEGATIVE value runs
	 * against the role: a correction (a Storno of an Einnahme, a refund on an
	 * Ausgabe), drawn by what it does to the books, with a dev warning. A
	 * signed ledger amount (+ in, − out) is `saldo`, never `ausgabe`.
	 */
	export type MoneyKind = "einnahme" | "ausgabe" | "spende" | "saldo" | "neutral";

	export type MoneyProps = WithElementRef<HTMLAttributes<HTMLSpanElement>> & {
		/** Integer cents. 12345 → 123,45 €. */
		valueInCents: number;
		/** Sign rendering policy. Default 'auto'; see {@link formatMoney}. */
		forceSign?: MoneyForceSign;
		/** The money role; see {@link MoneyKind}. Default: none (ink-900). */
		kind?: MoneyKind;
		/**
		 * ISO 4217 code of the amount. Default: the app's currency from
		 * AuroraContext. Aurora names none itself: without one the amount
		 * prints as a plain number and development warns once. Minor units follow the currency
		 * (JPY has none, KWD three).
		 */
		currency?: string;
		/** BCP 47 locale it is printed in. Default: AuroraContext's locale (`en` without a provider). */
		locale?: string;
	};

	const INK = {
		positive: "text-positive-text",
		expense: "text-money-expense-text",
		spende: "text-(--spende-text)",
		ink: "text-ink-900",
	} as const;

	/**
	 * The amount as the books see it, signed: money in positive, money out
	 * negative. Only `ausgabe` flips the stored value (an Ausgabe of 6000 is
	 * -6000 to the books, a refund of -6000 is +6000); every other kind is
	 * already signed that way. Integer cents, never -0.
	 */
	export function moneyBooked(valueInCents: number, kind?: MoneyKind): number {
		const cents = Math.round(valueInCents);
		if (cents === 0) return 0;
		return kind === "ausgabe" ? -cents : cents;
	}

	/** What an amount does to the books: +1 money in, -1 money out, 0 nothing. */
	export function moneyEffect(valueInCents: number, kind?: MoneyKind): -1 | 0 | 1 {
		return Math.sign(moneyBooked(valueInCents, kind)) as -1 | 0 | 1;
	}

	/**
	 * The ink of an amount. One rule, the same in both directions: a record
	 * that does what its role says wears the role (Einnahme green, Spende
	 * violet, Ausgabe Mulberry); a correction against its role reads as what
	 * it does to the books (a Storno of an Einnahme in the expense ink, a
	 * refund on an Ausgabe in the positive ink). So the printed sign and the
	 * ink never disagree. A zero does nothing, so it is ink. Pure, so the
	 * rule is testable without a DOM.
	 */
	export function moneyInk(valueInCents: number, kind?: MoneyKind): keyof typeof INK {
		if (!kind || kind === "neutral") return "ink";
		const effect = moneyEffect(valueInCents, kind);
		if (effect === 0) return "ink";
		if (effect < 0) return "expense";
		return kind === "spende" ? "spende" : "positive";
	}

	/**
	 * True when the value runs against the role: a negative Einnahme, Spende
	 * or Ausgabe (they take the stored, positive amount). Legitimate for a
	 * correction, so it only warns in dev. `saldo` is signed by design.
	 */
	export function moneySignMismatch(valueInCents: number, kind?: MoneyKind): boolean {
		if (kind === "einnahme" || kind === "spende" || kind === "ausgabe") return Math.round(valueInCents) < 0;
		return false;
	}

	/**
	 * An amount as one string with the true minus (U+2212): the money
	 * engine's `formatMoney` (`engines/money/format.ts`), kept with this
	 * signature for every caller that has always imported it here.
	 *  - `auto`: a minus on a negative, nothing on a positive;
	 *  - `always`: a sign on every non-zero amount ("+60.00", "−60.00");
	 *    zero never gets one;
	 *  - `never`: the magnitude.
	 * A value that rounds to zero minor units (and -0) prints as zero.
	 *
	 * It is a plain function, so it cannot read AuroraContext: pass `locale`
	 * and `currency`. Without them it prints de-DE euros („1.234,56 €"), the
	 * defaults it has always had (ADR L004 keeps the money engine's
	 * parameter defaults until 0.2). In a component, `<Money>` reads the
	 * context instead.
	 */
	export function formatMoney(
		valueInCents: number,
		forceSign: MoneyForceSign = "auto",
		{ locale = "de-DE", currency = "EUR" }: { locale?: string; currency?: string } = {}
	): string {
		return formatAmount(valueInCents, { sign: forceSign, locale, currency });
	}
</script>

<script lang="ts">
	/**
	 * Money — one amount, formatted in the app's locale and currency
	 * (AuroraContext) with the true minus (U+2212),
	 * tabular, never wrapping: the currency stays on the number's line. Its
	 * ink comes from the money roles (`kind`), never from a palette.
	 */
	let {
		ref = $bindable(null),
		class: className,
		valueInCents,
		forceSign = "auto",
		kind,
		currency,
		locale,
		...restProps
	}: MoneyProps = $props();

	const aurora = useAurora();
	const shownCurrency = $derived(currency ?? aurora.currency);
	const formatted = $derived(
		shownCurrency
			? formatAmount(moneyBooked(valueInCents, kind), {
					sign: forceSign,
					locale: locale ?? aurora.locale,
					currency: shownCurrency
				})
			: formatPlainAmount(moneyBooked(valueInCents, kind), {
					sign: forceSign,
					locale: locale ?? aurora.locale
				})
	);
	$effect(() => {
		if (DEV && !shownCurrency) warnNoCurrency("Money");
	});
	const ink = $derived(INK[moneyInk(valueInCents, kind)]);

	$effect(() => {
		if (DEV && moneySignMismatch(valueInCents, kind)) {
			console.warn(
				`Money: ${kind} ${valueInCents} cents is negative, a correction against its role; it renders by what it does to the books. Pass the stored (positive) amount, or kind="saldo" for a signed ledger amount.`,
			);
		}
	});
</script>

<span
	bind:this={ref}
	data-slot="money"
	data-testid="money"
	data-kind={kind}
	class={cn("tabular-nums font-medium whitespace-nowrap", ink, className)}
	{...restProps}
>
	{formatted}
</span>
