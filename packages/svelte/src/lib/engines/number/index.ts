/**
 * The number engine: what a person types in their language to a number and
 * back, and stepping without float errors. Framework-free and server-safe, so
 * a form action reads the text a form without JavaScript posts with the same
 * rules the field uses. For showing a number, use `@aurora/svelte/value`.
 *
 * Package subpath `/number`.
 */
export * from "./text.js";
export * from "./step.js";
