/**
 * Internal: for a press that removes or resets and hands focus on. The key is
 * still down when focus arrives, and its repeats would press whatever stands
 * there now (toggle a chip, open a menu, delete a search text). Until the key
 * goes up, or the window loses the keyboard, its repeats do nothing.
 */
export function untilKeyup(key: string): void {
	const swallow = (e: KeyboardEvent) => {
		if (e.key === key && e.repeat) e.preventDefault();
	};
	const done = () => {
		removeEventListener("keydown", swallow, true);
		removeEventListener("keyup", done, true);
		removeEventListener("blur", done);
	};
	addEventListener("keydown", swallow, true);
	addEventListener("keyup", done, true);
	addEventListener("blur", done);
}
