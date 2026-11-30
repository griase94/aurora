/**
 * The money engine: integer minor units in, one string or
 * its parts out, in any locale and currency, with the true minus. `<Money>`
 * renders through it with AuroraContext's locale and currency; server code
 * (mail, tasks) prints through it without importing a component.
 *
 * Future package subpath `/money`.
 */
export * from "./format.js";
