import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { withFoundationsMerge } from "./styles/foundations.merge.js";
import { withTypeMoneyMerge } from "./styles/type-money.merge.js";

// tailwind-merge taught the Aurora roles: the foundation scales (text,
// radius, shadow, spacing roles) and the type-role utilities.
const twMerge = extendTailwindMerge(withFoundationsMerge, withTypeMoneyMerge);

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChild<T> = T extends { child?: any } ? Omit<T, "child"> : T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChildren<T> = T extends { children?: any }
  ? Omit<T, "children">
  : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & {
  ref?: U | null;
};
