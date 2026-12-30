import { getContext, setContext } from "svelte";
import type { EntityListVariant } from "./EntityList.svelte";

const VARIANT_KEY = Symbol("entity-list-variant");

/** Says which variant the rows inside take: for EntityList and the lists that hold its rows. */
export function setEntityListVariant(variant: () => EntityListVariant): void {
  setContext(VARIANT_KEY, variant);
}

/** The variant of the list around a row, or undefined outside one. */
export function entityListVariant(): EntityListVariant | undefined {
  return getContext<(() => EntityListVariant) | undefined>(VARIANT_KEY)?.();
}
