/**
 * The one glyph and the one tile per money type. The ledger row,
 * the entry sheet's badge, the detail head and the project's movements each
 * picked their own: Spende was a gift, a hand with coins and a ♥ text glyph;
 * Ausgabe a corner arrow and a ↓. A money type now wears one mark everywhere.
 *
 * Gift for Spende: the ledger is where the mark is read most, and a hand with
 * coins reads as money handed over, which an Auslage or an Erstattung is too.
 */
import type { Component } from "svelte";
import ArrowDownRight from "@lucide/svelte/icons/arrow-down-right";
import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
import Gift from "@lucide/svelte/icons/gift";

export type MoneyType = "ausgabe" | "einnahme" | "spende";

export const MONEY_TYPE_GLYPH: Record<MoneyType, Component> = {
  ausgabe: ArrowDownRight,
  einnahme: ArrowUpRight,
  spende: Gift,
};

/** The tinted tile behind the glyph: the type's tint with its mark ink. */
export const MONEY_TYPE_TILE: Record<MoneyType, string> = {
  ausgabe: "bg-money-expense-tint text-money-expense",
  einnahme: "bg-positive-tint text-positive-text",
  spende: "bg-type-spende-tint text-type-spende",
};

/** The amount's text rung: each holds 4.5:1 on the card (DESIGN.md, Money type). */
export const MONEY_TYPE_AMOUNT: Record<MoneyType, string> = {
  ausgabe: "text-money-expense-text",
  einnahme: "text-(--einnahme-text)",
  spende: "text-(--spende-text)",
};
