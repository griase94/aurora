/**
 * `FieldGroup` hands its control two things: `describedBy`, the line to read,
 * and `invalid`, that the line is an error. A control that takes only the first
 * looks right, and a screen reader never says that the field is wrong.
 *
 * It speaks only of a group that can show an error, and only where the text
 * settles it: nothing inside takes `invalid`, a spread or a snippet from
 * elsewhere, which could carry it.
 */
const SHOWS_ERROR = /\s(?:error\s*=|\{\s*error\s*\})/;
const FROM_ELSEWHERE = /@render|@html|@attach|\{\s*\.\.\./;
/** What the group hands over: naming it there is not yet using it. */
const HANDED = /\{#snippet\s+children\s*\(([^)]*)\)\s*\}/;

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "group-invalid",
  level: "review",
  files: "svelte",
  finds:
    "a `FieldGroup` shows an error and its control is never told that it is invalid",
  todo: "take `invalid` beside `describedBy` in the `children` snippet and give it to the control (`aria-invalid={invalid}` on a native one); a control of the app's own takes both as props and sets them on the element that gets the focus (rule 1 of the reference)",
  from: "references/forms.md",
  examples: {
    bad: [
      `<FieldGroup label="Photo" for="photo" error={errors.photo}>{#snippet children({ describedBy })}<input type="file" id="photo" name="photo" aria-describedby={describedBy} />{/snippet}</FieldGroup>`,
      // a control of the app's own, which has no such prop yet
      `<FieldGroup label="Seat" for="seat" error={errors.seat}>\n  {#snippet children({ describedBy })}\n    <SeatPlan id="seat" name="seat" {describedBy} />\n  {/snippet}\n</FieldGroup>`,
      // taken, and then forgotten
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet children({ describedBy, invalid })}<SeatPlan id="seat" {describedBy} />{/snippet}</FieldGroup>`,
    ],
    good: [
      `<FieldGroup label="Seat" for="seat" error={errors.seat}>{#snippet children({ describedBy, invalid })}<SeatPlan id="seat" {describedBy} {invalid} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Day" for="day" error={errors.day}>{#snippet children({ describedBy, invalid })}<DateField id="day" aria-describedby={describedBy} aria-invalid={invalid} />{/snippet}</FieldGroup>`,
      // the app knows it from its own state
      `<FieldGroup label="Day" for="day" error={errors.day}>{#snippet children({ describedBy })}<input id="day" aria-describedby={describedBy} aria-invalid={!!errors.day} />{/snippet}</FieldGroup>`,
      // under another name, or whole
      `<FieldGroup label="Seat" for="seat" error={errors.seat}>{#snippet children({ describedBy, invalid: wrong })}<SeatPlan id="seat" {describedBy} {wrong} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Seat" for="seat" error={errors.seat}>{#snippet children(wiring)}<SeatPlan id="seat" {...wiring} />{/snippet}</FieldGroup>`,
      // no error can show here
      `<FieldGroup label="Note" for="note" hint="For the office">{#snippet children({ describedBy })}<textarea id="note" aria-describedby={describedBy}></textarea>{/snippet}</FieldGroup>`,
      // the control is somewhere else
      `<FieldGroup label="Seat" for="seat" {error} {children} />`,
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet children({ describedBy })}{@render seat(describedBy)}{/snippet}</FieldGroup>`,
    ],
  },
  check: (file) =>
    file
      .tags("FieldGroup")
      .filter(({ tag, body }) => {
        const handed = HANDED.exec(body)?.[1]?.trim();
        // an own name for all of it, or for `invalid`: what becomes of it is not told here
        if (!handed?.startsWith("{") || /\binvalid\s*:|\.\.\./.test(handed))
          return false;
        const used = body.replace(HANDED, "");
        return (
          SHOWS_ERROR.test(tag) &&
          !FROM_ELSEWHERE.test(used) &&
          !/\binvalid\b/.test(used)
        );
      })
      .map(({ index }) => ({ index })),
};
