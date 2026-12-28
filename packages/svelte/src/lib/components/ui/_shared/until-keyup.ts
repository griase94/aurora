/**
 * Internal: for a press that removes or resets and hands focus on. The key is
 * still down when focus arrives, and its repeats would press whatever stands
 * there now (toggle a chip, open a menu, delete a search text). Until the key
 * goes up, or the window loses the keyboard, its repeats reach nothing: a menu's
 * trigger opens on the keydown itself and does not ask whether it was prevented.
 */
export function untilKeyup(key: string): void {
	const swallow = (e: KeyboardEvent) => {
		if (e.key !== key || !e.repeat) return;
		e.preventDefault();
		e.stopImmediatePropagation();
	};
	const done = (e: Event) => {
		// Another key may go up while this one is still down. macOS reports no
		// keyup for a key let go under Cmd, so Cmd's own ends it too.
		if (e instanceof KeyboardEvent && e.key !== key && e.key !== "Meta") return;
		removeEventListener("keydown", swallow, true);
		removeEventListener("keyup", done, true);
		removeEventListener("blur", done);
	};
	addEventListener("keydown", swallow, true);
	addEventListener("keyup", done, true);
	addEventListener("blur", done);
}
