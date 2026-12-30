/**
 * `FieldGroup` hands its control two things: `describedBy`, the line to read,
 * and `invalid`, that the line is an error. A control that takes only the first
 * looks right, and a screen reader never says that the field is wrong.
 *
 * It speaks only of a group that can show an error, and judges each control by
 * its own tag. A spread, or the group's error handed on, settles it: the
 * control is told another way.
 */
const NATIVE = new Set(["input", "select", "textarea"]);
/** They carry their own wiring. */
const OWN_WIRING = ["FieldGroup", "Field.Root"];
/** Nobody corrects a hidden one; for a choice it is the group around it that is wrong. */
const NO_FIELD = /\stype\s*=\s*["']?(?:hidden|radio|checkbox|submit|button)\b/;
const CHILDREN = /\{#snippet\s+children\s*\(([^)]*)\)\s*\}/;

/** The error a group shows, as its tag writes it; null when it can show none. */
function errorOf(/** @type {string} */ tag) {
  if (/\{\s*error\s*\}/.test(tag)) return "error";
  const said = /\serror\s*=\s*(?:\{([\s\S]*?)\}|["'])/.exec(tag);
  if (!said) return null;
  return (said[1] ?? "error").split(/\?\?|\|\||\?/)[0]?.trim() || "error";
}

/**
 * What the group's `children` draw: the snippet of that name, else all of it.
 * @param {string} body
 */
function childrenOf(body) {
  const head = CHILDREN.exec(body);
  if (!head) return { handed: "", from: 0, to: body.length };
  const from = head.index + head[0].length;
  let depth = 1;
  for (const m of body.slice(from).matchAll(/\{([#/])snippet\b/g)) {
    depth += m[1] === "#" ? 1 : -1;
    if (!depth)
      return { handed: head[1]?.trim() ?? "", from, to: from + m.index };
  }
  return { handed: head[1]?.trim() ?? "", from, to: body.length };
}

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "group-invalid",
  level: "review",
  files: "svelte",
  finds:
    "a control in a `FieldGroup` that shows an error is never told that it is invalid",
  todo: "take `invalid` beside `describedBy` in the `children` snippet and give it to the control (`aria-invalid={invalid}` on a native one); a control of the app's own takes both as props and sets them on the element that gets the focus (rule 1 of the reference)",
  from: "references/forms.md",
  examples: {
    bad: [
      `<FieldGroup label="Photo" for="photo" error={errors.photo}>{#snippet children({ describedBy })}<input type="file" id="photo" name="photo" aria-describedby={describedBy} />{/snippet}</FieldGroup>`,
      // a control of the app's own, which has no such prop yet
      `<FieldGroup label="Seat" for="seat" error={errors.seat}>\n  {#snippet children({ describedBy })}\n    <SeatPlan id="seat" name="seat" {describedBy} />\n  {/snippet}\n</FieldGroup>`,
      // taken, and then forgotten
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet children({ describedBy, invalid })}<SeatPlan id="seat" {describedBy} />{/snippet}</FieldGroup>`,
      // it gets neither of the two
      `<FieldGroup label="Photo" for="photo" {error}>{#snippet children()}<input id="photo" />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Photo" for="photo" {error}><input id="photo" /></FieldGroup>`,
      // one of two
      `<FieldGroup label="Place" for="zip" {error}>{#snippet children({ describedBy, invalid })}<input id="zip" aria-describedby={describedBy} aria-invalid={invalid} /><input id="town" aria-describedby={describedBy} />{/snippet}</FieldGroup>`,
      // a class that only waits for it, and an icon from elsewhere
      `<FieldGroup label="Photo" for="photo" {error}>{#snippet children({ describedBy })}{@render icon()}<input id="photo" class="aria-invalid:border-2" aria-describedby={describedBy} />{/snippet}</FieldGroup>`,
    ],
    good: [
      `<FieldGroup label="Seat" for="seat" error={errors.seat}>{#snippet children({ describedBy, invalid })}<SeatPlan id="seat" {describedBy} {invalid} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Day" for="day" error={errors.day}>{#snippet children({ describedBy, invalid })}<DateField id="day" aria-describedby={describedBy} aria-invalid={invalid || undefined} />{/snippet}</FieldGroup>`,
      // the app knows it from its own state
      `<FieldGroup label="Day" for="day" error={errors.day}>{#snippet children({ describedBy })}<input id="day" aria-describedby={describedBy} aria-invalid={!!errors.day} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Seat" for="seat" error={wrongSeat ?? undefined}>{#snippet children({ describedBy })}<SeatPlan id="seat" {describedBy} wrong={!!wrongSeat} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Sum" for="sum" error={errors.sum}>{#snippet children({ describedBy })}<MoneyField id="sum" {describedBy} error={problem} />{/snippet}</FieldGroup>`,
      // under another name, or whole
      `<FieldGroup label="Seat" for="seat" error={errors.seat}>{#snippet children({ describedBy, invalid: wrong })}<SeatPlan id="seat" {describedBy} {wrong} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Seat" for="seat" error={errors.seat}>{#snippet children(wiring)}<SeatPlan id="seat" {...wiring} />{/snippet}</FieldGroup>`,
      // no error can show here
      `<FieldGroup label="Note" for="note" hint="For the office">{#snippet children({ describedBy })}<textarea id="note" aria-describedby={describedBy}></textarea>{/snippet}</FieldGroup>`,
      // the one that shows the error is wired; the one around it has its own controls
      `<FieldGroup label="Trip" for="trip" {error}><FieldGroup label="Day" for="day" {error}>{#snippet children({ describedBy, invalid })}<input id="day" aria-describedby={describedBy} aria-invalid={invalid} />{/snippet}</FieldGroup></FieldGroup>`,
      // the control is somewhere else
      `<FieldGroup label="Seat" for="seat" {error} {children} />`,
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet children({ describedBy })}{@render seat(describedBy)}{/snippet}</FieldGroup>`,
    ],
  },
  check: (file) => {
    const all = file.tags();
    return file.tags("FieldGroup").flatMap(({ index, tag, body }) => {
      const error = errorOf(tag);
      if (error === null) return [];
      const start = index + tag.length;
      const { handed, from, to } = childrenOf(body);
      // all of it under one name: what becomes of it is not told here
      if (handed && (!handed.startsWith("{") || handed.includes("...")))
        return [];
      const inside = all.filter(
        (t) => t.index >= start + from && t.index < start + to,
      );
      const wired = inside.filter(({ name }) => OWN_WIRING.includes(name));
      const invalid = /\binvalid\s*:\s*(\w+)/.exec(handed)?.[1] ?? "invalid";
      const told = new RegExp(
        `(?<![\\w-])(?:aria-)?invalid\\s*=|(?<![\\w-])${invalid}\\s*(?:\\}|\\|\\|)|(?<![\\w-])error\\s*[=}]|\\{\\s*(?:\\.\\.\\.|@attach)`,
      );
      return inside
        .filter(
          (t) =>
            !wired.some(
              (w) =>
                t.index >= w.index &&
                t.index < w.index + w.tag.length + w.body.length,
            ) &&
            (/\bdescribedBy\b/.test(t.tag) ||
              (NATIVE.has(t.name) && !NO_FIELD.test(t.tag))) &&
            !told.test(t.tag) &&
            !t.tag.includes(error),
        )
        .map((t) => ({ index: t.index }));
    });
  },
};
