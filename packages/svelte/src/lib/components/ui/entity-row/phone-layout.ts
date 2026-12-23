/**
 * Where a phone row (below 30rem) puts its status and amount.
 *
 *  - `compact`: at the end of the name's line, the amount over the status. In
 *    a row under 20rem (a small phone, large text) as `regular`.
 *  - `regular`: on a line of their own under the meta.
 *
 * Set per row with EntityRow's `phoneLayout`, per list with EntityList's, or
 * app-wide with the context's `entityRowPhoneLayout` (`provideAurora`,
 * `AuroraRoot`); the nearest one wins. The row carries it as
 * `data-phone-layout` in the server's HTML, and a container query does the
 * rest (styles/row-phone.css), so nothing moves on hydration.
 */
export type EntityRowPhoneLayout = "compact" | "regular";

/**
 * The library default, used where neither the row, its list nor the context
 * names one.
 * @default "compact"
 */
export const ENTITY_ROW_PHONE_LAYOUT: EntityRowPhoneLayout = "compact";
