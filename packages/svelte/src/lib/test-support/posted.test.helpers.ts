/**
 * What a form POSTS, as the browser builds it.
 *
 * A smart field (DateField's smart engine, IbanField, …) posts its payload
 * through the form's `formdata` event: the ISO date, not the `31.10.2026` the
 * input shows. Browsers fire that event for `new FormData(form)`; happy-dom
 * does not, so `posted` dispatches it by hand. Read a field's wire value
 * with `posted(form).get(name)`, never from an input's `value`.
 */
import { render } from "@testing-library/svelte";
import type { Component } from "svelte";

export function posted(form: HTMLFormElement): FormData {
  const fd = new FormData(form);
  form.dispatchEvent(Object.assign(new Event("formdata"), { formData: fd }));
  return fd;
}

/** The form a control sits in (its `form` owner, else the closest one). */
export function formOf(el: Element | null): HTMLFormElement {
  const form =
    (el as HTMLInputElement | null)?.form ?? el?.closest("form") ?? null;
  if (!form) throw new Error("posted: the control is not inside a form");
  return form;
}

/**
 * Renders a component that is a part of a form (its fields) inside a
 * scratch `<form>`, as the page that uses it does, so its smart fields find
 * their form at mount.
 */
export function renderInForm<P extends Record<string, unknown>>(
  component: Component<P>,
  props: P,
): { container: HTMLElement; form: HTMLFormElement } {
  const form = document.createElement("form");
  document.body.appendChild(form);
  const { container } = render(
    component as never,
    {
      props,
      target: form,
    } as never,
  );
  return { container, form };
}

/**
 * The ISO date a date field SHOWS (`31.03.2026` → `2026-03-31`), for a sheet
 * that keeps the date in its own state and posts it itself: the field's
 * visible text is then the observable. Anything else comes back as it is.
 */
export function isoOfShown(text: string): string {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text.trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : text;
}
