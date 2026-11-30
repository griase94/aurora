// $app/forms stand-in. `enhance` swallows the submit: a specimen form never
// posts anywhere.
export function enhance(form: HTMLFormElement, _submit?: unknown) {
  const stop = (e: Event) => e.preventDefault();
  form.addEventListener("submit", stop);
  return { destroy: () => form.removeEventListener("submit", stop) };
}
export async function applyAction(_result: unknown): Promise<void> {}
export function deserialize(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { type: "error", status: 500 };
  }
}
