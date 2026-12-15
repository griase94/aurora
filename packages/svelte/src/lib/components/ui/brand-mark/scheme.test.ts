// @vitest-environment node
import { describe, expect, it } from "vitest";
import { darkSchemeOf } from "./scheme.js";

/** An element whose `closest` answers true for the listed selectors' tokens. */
const within = (...tokens: string[]) => ({
	closest: (sel: string) => (tokens.some((t) => sel.includes(t)) ? ({} as Element) : null),
});

describe("darkSchemeOf", () => {
	it("is dark inside a forced dark scope, whatever the system says", () => {
		expect(darkSchemeOf(within('[data-aurora-mode="dark"]'), false)).toBe(true);
		expect(darkSchemeOf(within('[data-nav-ground="dark"]'), false)).toBe(true);
	});

	it("follows the system only inside a system-mode scope", () => {
		expect(darkSchemeOf(within('[data-aurora-mode="system"]'), true)).toBe(true);
		expect(darkSchemeOf(within('[data-aurora-mode="system"]'), false)).toBe(false);
		expect(darkSchemeOf(within(), true)).toBe(false);
	});

	it("does not depend on display: an element the container query hides reads the same", () => {
		const hidden = { ...within(), getComputedStyle: () => ({ display: "none" }) };
		expect(darkSchemeOf(hidden, false)).toBe(false);
	});
});
