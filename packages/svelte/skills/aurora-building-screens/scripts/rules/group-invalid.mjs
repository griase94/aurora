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
/** What makes another element a control: only these can be invalid. */
const VALUE_ROLE =
  /^["']?(?:textbox|searchbox|combobox|listbox|spinbutton|slider|radiogroup|checkbox|switch|tree|grid)\b/;
/** They carry their own wiring. */
const OWN_WIRING = ["FieldGroup", "Field.Root"];
/** Nobody corrects a hidden one; for a choice it is the group around it that is wrong. */
const NO_FIELD = /^["']?(?:hidden|radio|checkbox|submit|button)\b/;
/** What says nothing to the control: a look, or what happens later. */
const ASIDE = /^(?:class|style|on)(?::|$)|^on[a-zA-Z]+$/;
const CHILDREN = /\{#snippet\s+children\s*\(([^)]*)\)\s*\}/;

/** Where the string or the `{…}` that starts at `at` ends. */
function endOf(/** @type {string} */ text, /** @type {number} */ at) {
  const quote = text[at] === "{" ? "" : (text[at] ?? "");
  let depth = quote ? 0 : 1;
  for (let i = at + 1; i < text.length; i++) {
    const c = text[i] ?? "";
    if (c === "{") depth++;
    else if (c === "}") {
      if (!--depth && !quote) return i + 1;
    } else if (!depth && c === quote) return i + 1;
    else if (depth && /["'`]/.test(c)) {
      for (i++; i < text.length && text[i] !== c; i++)
        if (text[i] === "\\") i++;
    }
  }
  return text.length;
}

/**
 * The attributes of a tag. A shorthand or a spread has no name.
 * @param {string} tag
 */
function attributesOf(tag) {
  /** @type {{ name: string, value: string }[]} */
  const found = [];
  for (let i = tag.search(/[\s/>]/); i >= 0 && i < tag.length; ) {
    if (/[\s/>]/.test(tag[i] ?? "")) {
      i++;
      continue;
    }
    const name = /^[^\s={>]*/.exec(tag.slice(i))?.[0] ?? "";
    i += name.length;
    const is = name ? /^\s*=\s*/.exec(tag.slice(i))?.[0] : "";
    if (is === undefined) {
      found.push({ name, value: "" });
      continue;
    }
    i += is.length;
    const end = /[{"']/.test(tag[i] ?? "")
      ? endOf(tag, i)
      : i + Math.max(1, tag.slice(i).search(/[\s>]/));
    found.push({ name, value: tag.slice(i, end) });
    i = end;
  }
  return found;
}
const attribute = (/** @type {string} */ tag, /** @type {string} */ wanted) => {
  const all = attributesOf(tag);
  const said =
    all.find(({ name }) => name === wanted) ??
    all.find(
      ({ name, value }) => !name && value.replace(/[{}\s]/g, "") === wanted,
    );
  return said?.value.replace(/^(?:\{\s*)?["'{]?\s*|\s*["'}]?\s*\}?$/g, "");
};

/** The error a group shows, without what stands in for none; null when it can show none. */
function errorOf(/** @type {string} */ tag) {
  const said = attribute(tag, "error");
  return said === undefined
    ? null
    : (said.split(/\?\?|\|\||\?(?!\.)/)[0]?.trim() ?? "");
}

/**
 * What the group's `children` draw: the snippet of that name, else all of it
 * but the other snippets.
 * @param {string} body
 */
function childrenOf(body) {
  /** @type {{ from: number, to: number }[]} */
  const snippets = [];
  /** @type {number[]} */
  const open = [];
  for (const m of body.matchAll(/\{([#/])snippet\b/g)) {
    if (m[1] === "#") open.push(m.index);
    else {
      const from = open.pop();
      if (from !== undefined && !open.length)
        snippets.push({ from, to: m.index });
    }
  }
  const head = CHILDREN.exec(body);
  const own = head && snippets.find(({ from }) => from === head.index);
  return own
    ? {
        handed: head[1]?.trim() ?? "",
        has: (/** @type {number} */ at) => at > own.from && at < own.to,
      }
    : {
        handed: "",
        has: (/** @type {number} */ at) =>
          !snippets.some(({ from, to }) => at > from && at < to),
      };
}

/**
 * Is a name used in an attribute's value as a name, not as a word in a string
 * or a key? In quotes only what stands in braces is code.
 */
const uses = (/** @type {string} */ value, /** @type {string} */ name) =>
  new RegExp(`(?<![\\w.$"'-])${name}(?![\\w$"'-]|\\s*:)`).test(
    value.startsWith("{") ? value : (value.match(/\{[^}]*\}/g) ?? []).join(" "),
  );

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
      // the error behind a question mark, whose first word stands on the control too
      `<FieldGroup label="Seat" for="seat" error={form?.errors?.seat}>{#snippet children({ describedBy })}<SeatPlan id="seat" class="form-input" value={form?.values?.seat ?? ""} {describedBy} />{/snippet}</FieldGroup>`,
      // a spread in what happens later is not one on the control
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet children({ describedBy })}<SeatPlan id="seat" {describedBy} onchange={(to) => (trip = { ...trip, seat: to })} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Day" for="day" {error}>{#snippet children({ describedBy })}<input id="day" placeholder="no invalid date" aria-describedby="{describedBy} more" />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet children({ describedBy })}<div id="seat" role="listbox" tabindex="0" aria-describedby={describedBy}></div>{/snippet}</FieldGroup>`,
      // with types
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet children({ describedBy, invalid }: { describedBy: string; invalid: true | undefined })}<SeatPlan id="seat" locked={true} {describedBy} />{/snippet}</FieldGroup>`,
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
      // told in another way
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet children({ describedBy, invalid })}<SeatPlan id="seat" {describedBy} state={invalid ? "error" : "ok"} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet children({ describedBy, invalid })}<SeatPlan {describedBy} inputProps={{ "aria-invalid": invalid, id: "seat" }} />{/snippet}</FieldGroup>`,
      // not the group's control: a choice, a search beside it, the line itself, an extra
      `<FieldGroup label="Size" for="s" {error}>{#snippet children({ describedBy })}<input type="radio" id="s" aria-describedby={describedBy} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet children({ describedBy, invalid })}<input type="search" id="find" /><SeatPlan id="seat" {describedBy} {invalid} /><Note id={describedBy} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Seat" for="seat" {error}>{#snippet aside()}<select id="deck"></select>{/snippet}<SeatPlan id="seat" /></FieldGroup>`,
      `<FieldGroup label="Photo" for="photo" {error}>{#snippet children({ describedBy, invalid })}<input type="file" aria-describedby={describedBy} aria-invalid={invalid} /><div role="group" aria-describedby={describedBy}>{name}</div>{/snippet}</FieldGroup>`,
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
      const { handed, has } = childrenOf(body);
      // all of it under one name: what becomes of it is not told here
      if (handed && (!handed.startsWith("{") || handed.includes("...")))
        return [];
      // the names, without the types behind them
      const names = /^\{([^}]*)\}/.exec(handed)?.[1] ?? "";
      const called = (/** @type {string} */ name) =>
        new RegExp(`\\b${name}\\s*:\\s*(\\w+)`).exec(names)?.[1] ?? name;
      const invalid = called("invalid");
      const describedBy = called("describedBy");

      const inside = all.filter(
        (t) =>
          t.index >= start &&
          t.index < start + body.length &&
          has(t.index - start),
      );
      const wired = inside.filter(({ name }) => OWN_WIRING.includes(name));
      const controls = inside
        .filter(
          (t) =>
            !wired.some(
              (w) =>
                t.index >= w.index &&
                t.index < w.index + w.tag.length + w.body.length,
            ),
        )
        .map((t) => ({
          index: t.index,
          tag: t.tag,
          native: NATIVE.has(t.name),
          said: attributesOf(t.tag).filter(({ name }) => !ASIDE.test(name)),
        }))
        .filter(
          ({ native, tag: own }) =>
            (native && !NO_FIELD.test(attribute(own, "type") ?? "")) ||
            /^<[A-Z]/.test(own) ||
            VALUE_ROLE.test(attribute(own, "role") ?? ""),
        );
      const reads = controls.filter(({ said }) =>
        said.some(
          ({ name, value }) => name !== "id" && uses(value, describedBy),
        ),
      );
      const natives = controls.filter(({ native }) => native);
      const label = attribute(tag, "for");
      // one that takes nothing at all is the group's when the label names it, or when it is alone
      const bare = reads.length
        ? []
        : natives.filter(
            (c) => natives.length === 1 || attribute(c.tag, "id") === label,
          );
      return [...reads, ...bare]
        .filter(
          ({ said }) =>
            !said.some(
              ({ name, value }) =>
                /^(?:aria-)?invalid$|^error$/.test(name) ||
                uses(value, invalid) ||
                /\.\.\.|@attach/.test(value) ||
                (/^[{]/.test(value) && error && value.includes(error)),
            ),
        )
        .map((c) => ({ index: c.index }));
    });
  },
};
