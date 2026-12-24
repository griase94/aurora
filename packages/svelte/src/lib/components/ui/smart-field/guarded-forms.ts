/**
 * The forms a submit guard watches right now, for a control that is no smart
 * field: it leaves the word to the guard where there is one. A file of its own,
 * so asking does not load the guard.
 */
export const guardedForms = new WeakSet<HTMLFormElement>();
