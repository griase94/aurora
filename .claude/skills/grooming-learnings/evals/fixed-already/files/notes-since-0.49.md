# Release notes, 0.49.0 to 0.56.0

Copied from the releases page and shortened: what changed in each release, and the upgrade notes from
0.54.0 on.

## 0.56.0

### Form parts that work untouched: an empty summary, a sticky footer, the sign caption, choices under a finger (#332)

An empty `ErrorSummary` takes no gap in a form. A sticky `FormFooter` lays its two buttons side by side by default, `layout="stack"` keeps them stacked. `SignCaption` is a plain sentence, `indicator="dot"` brings the dot and the bold word back. A RadioGroup choice with a description is no longer taller than its text needs under a finger.

### Field: a refused key and a changed number say why in the field's line (#352)

`Field.Root` shows why a control inside refused a key or changed a number, for three seconds or until the next edit.

### Upgrade notes of 0.56.0

#### A Field says why a key was refused

- `Field.Root` now shows the reason a control inside gives: a key or a paste that `refusal`
  keeps out, a number `NumberField` changes to the nearest allowed one. It stands where the
  description does, until the next edit or for three seconds, and the field stays valid. Before,
  only a `FieldGroup` showed it; in a `Field.Root` it was spoken and not seen.
- Find: `grep -rn "fieldrefuse" src`. Do: drop a listener that draws the reason itself around a
  `Field.Root`, or it stands there twice.
- Check: a `Field.Root` without a description. While the reason shows it can grow by up to one
  line: outside a form, in a form at a pitch under 2rem, and as a form's last field. A
  description of one line keeps the room.
- `FieldGroup` now shows the reason for a text that arrives at once (a password manager) too, and
  leaves it to a `Field.Root` inside the group.

#### Sticky form footers put two buttons side by side, and the sign caption loses its dot

- What changed: a `<FormFooter sticky>` with a `secondary` and no `layout` now lays the two
  buttons side by side (`inline`) instead of stacked. In `inline`, on a narrow footer, the submit
  now grows into the rest of the line, also where `layout="inline"` was already set. `SignCaption`
  is now a plain sentence: no coloured dot, no bold word. An empty `ErrorSummary` no longer takes a
  row gap in a `gap` form, so the first field moves up there, and your `class` on it applies only
  while the summary shows. On a phone the submit of a sticky `FormFooter` without a `secondary` and with
  nothing missing stands 6 px lower, where it stands with a `secondary`; a footer in the flow is
  6 px shorter.
- Find: `grep -rn "<FormFooter\|<SignCaption\|<ErrorSummary" src`.
- Decide: to keep stacked buttons on a sticky footer, set `layout="stack"`. To keep the dot and the
  bold word, set `<SignCaption indicator="dot" …>`. Remove any spacing you added to make up for the
  empty summary's gap.
- Check: a sticky footer with your longest button labels on a phone 320 px wide, and the space
  above the first field of a form with an `ErrorSummary`.

#### Choices with a description stand closer on a phone

- Under a coarse pointer a choice of a `RadioGroup` in the list layout is 44 px high, or as high as
  its text. Before, a choice with a description, or with a label of two lines, got the padding of a
  one-line choice on top: about 20 px more for each one. One-line choices in `sm` and `md`, and
  cards, are unchanged; in `lg` and `xl` a one-line choice is 44 px too, where it was a little more.
- Find: `grep -rn "<RadioGroup" src`.
- Do: nothing, unless an own rule sets `padding-block` on `[data-slot="radio-group-item"]` to take
  that room away: remove it.
- Check: a group with descriptions at 390 px.

## 0.55.1

### Upgrade notes: how an app keeps its forms, hero fields, info marks, navigation and page headers (#360)

The upgrade notes of the closer forms, the hero fields' ground, the info mark, the lower navigation items and the page header with a leading part now say in their entry block how an app keeps the look it had.

## 0.55.0

### Toast: the tone fills the start of the toast, and the look is a setting (#241)

Toasts: the tone now fills the start of the toast. `toastFace` on `AuroraRoot` picks between `panel`, `tint` and `quiet`.

### Screens skill: the forms reference names the newer form parts, and a test keeps it there (#305)

The forms reference of `aurora-building-screens` covers form rhythm, `NumberField`, `PostcodeCity`, `Combobox` in a Field and DateField's quick picks. `aurora-skills notes` names the pull request to read where a release leaves "Visible in apps" or "Codemods" open. `check-screen` asks about a dialog whose typed field is a `NumberField` or an `AmountField`.

### Upgrade notes of 0.55.0

#### The screens skill knows the newer form parts

- The forms reference of `aurora-building-screens` now covers the pitch of a form (`Fieldset`, the class `form-rows`, the rhythm names, and where an app without `AuroraRoot` sets the rhythm), `NumberField` with what it asks of the form around it, `PostcodeCity`, `Combobox` inside a Field and DateField's quick picks. Its pinned-regions example is built with `chrome-pinned` and a fade. The dialogs reference names `historyEntry` for a sheet that closes on Back and no longer asks a confirmation to switch its drag off. `aurora-upgrading` says to dry-run every codemod the package lists and the notes of the range did not name. `check-screen` now also asks about a dialog whose typed field is a `NumberField` or an `AmountField` and that can still be dragged closed.
- Find: `grep -rnE 'inputmode="decimal"|type="number"' src --include="*.svelte"` for numbers typed into a plain input, `grep -rnE "flex flex-col gap-|grid gap-" src --include="*.svelte"` near forms for stacks of fields without `form-rows`, and `grep -rn "novalidate" src --include="*.svelte"` for forms that judge their fields themselves.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. The first two greps are places an agent that read the older reference may have built by hand: move them when you touch the form, nothing forces it. Before a number in a form with `novalidate` becomes a `NumberField`, read the reference's sentences on it: unless the form holds a smart field, whose submit guard asks for it, the form has to ask `form.checkValidity()` before it saves. A new `dialog-drag` line of `check-screen` is answered with `dragToDismiss={false}` on that dialog.
- Check: `pnpm exec aurora-skills --check` exits 0.

#### Toasts show their tone in a panel

- Toasts look different by default: the tone fills the start of the toast. `toastFace` on
  `AuroraRoot` picks `panel` (default), `tint` or `quiet` for the app, `face` on `Toaster` for
  one toaster.
- Find: `grep -rnE "<AuroraRoot|<Toaster|data-icon" src`.
- Decide: `<AuroraRoot toastFace="tint">` brings the former look back for the whole app, with
  the glyph now centred in its tile.
- A typed toast with an action puts the action under the text at the usual toast width, so it
  is taller than before. App CSS on a toast's `[data-icon]` needs a look.
- Check: one toast of each tone, one with an action, and screenshot tests with a toast in them.

## 0.54.0

### Read-only fields: one look for every kind, boxed or plain (#306)

Every read-only field has one look: the editable field's box with a quieter edge and a lock. `data-aurora-readonly="plain"`, on the root or on a part of a page, shows the values as plain lines of text instead, for a detail page.

### Upgrade notes of 0.54.0

#### Read-only fields have one look, `boxed` or `plain` (`data-aurora-readonly`)

- Every read-only field keeps the box of the editable one, with a quieter edge and a lock at the
  inline end (at the start of a hero amount or date). Input, Textarea and Combobox get their edge and ground back; the smart fields,
  DateField, PostcodeCity and any input that wears `FIELD_CLASS` get the lock. An invalid one
  shows the red edge and the alert as before, a disabled one no lock.
- `data-aurora-readonly="plain"` on the root, or on any part of a page, shows the value as a line
  of text: the look Input, Textarea and Combobox had, tighter, without insets, control height or
  lock.
  - Find: `grep -rnE "readonly" src --include='*.svelte'`.
  - Decide per page: nothing on it is editable (a detail page), then `plain` on the page's
    container; one locked field among editable ones, or a form that opens for editing, then
    leave it.
- A class of your own on a read-only field (`h-*`, `min-h-*`, `px-*`, `border-0`) counts as it
  does on an editable one, in both looks. Only the end inset is the lock's (`pe-9`, as on an
  invalid field) while a lock is drawn.
  - Find: a read-only field with a class that flattens it, in the hits above.
  - Do: remove the class and use `plain`; a `min-h-*` or `px-*` left on the field keeps its
    space there.
- `forced-colors` always shows the box and the lock.
- Check: a form with one locked field, a detail page, each in Light and Dark.

## 0.53.0

### Smart fields: a stored value the page puts back is stored again (#350)

A smart field with `seededCheck` off (the default of `DateField`) says nothing again once the page puts the stored value back after an edit.

### EntityRow: on a phone the amount beside the name, the status on the facts' line (#355)

On a phone, a list row shows its amount beside the name and its status at the end of the facts' line. Names break between
words only, a status keeps one line, and the amounts of a list end on one edge. `trailingKind="standing"` tells a row that
its trailing part is no sum of its own.

## 0.52.0

### Feedback: the connection pill leaves calmly, and a warning's way back is a button (#343)

ConnectionStatus: the pill turns in place when the connection returns, and fades away; under a pointer its edge deepens instead of its fill, so the text keeps its contrast. InlineConfirm answers a press. ConfirmDialog: in a warning the way back is a button beside the act. Dialog and Sheet: focus returns to a real place when the surface opened with nothing focused.

## 0.51.0

### Release entries: every changed look says what it was and how an app keeps it (#351)

Every upgrade note now carries a part a script can read: what a look was, what it is, and how an app keeps the old one. The package ships them as `upgrade/entries.json`, with the version that brought each change.

### AppShell: a line of the page may take the bar's place on a phone (#330)

`AppShell`: a sticky line marked `data-takes-bar` pins in the top bar's place on a phone. Nothing changes without the attribute. The account picture in the top bar ends 2 px further in with a mouse, on the page's edge.

## 0.50.0

### Forms start closer and follow the screen: pitch, sections, a date's quick picks, IBAN groups (#311)

The fields of a form stand closer and follow the screen: 16 px on a phone, 20 px from 768 px on (`formRhythm="auto"`; `regular` is the 32 px of before). A date's quick picks stand in the field where there is room and under it on a phone (`quickAt="auto"`). IBAN groups are a word space apart. New: `numberSteppers` on `AuroraRoot`.

### Screen template: a sectioned form with a pinned save and a question before changes are lost (#336)

`@aurora/svelte` ships a fourth screen template, `form-sectioned`: a record's form in named sections with a pinned save, a summary of a refused save and a question before unsaved changes are lost. `pnpm exec aurora-templates add form-sectioned` copies it into an app. Nothing changes for existing imports.

## 0.49.0

### Info mark: seen at a glance, with a bubble that ends where it ends (#342)

Toggletip: a mark that is seen at a glance, in two looks and with hooks for more, and a bubble with an edge and a tip that opens above it.

### Navigation: items under a parent are lower with a mouse, and subitemHeight sets it (#328)

`SideNav` and `AppShell`: items under a parent are 32 px tall with a mouse instead of 36. `subitemHeight="regular"` brings the former height back. Under a finger nothing changes. See the upgrade note `nav-subitem-height`.

### IbanField: a stored IBAN is sendable before the list of countries is there (#347)

A stored IBAN no longer holds a form while `IbanField` loads its list of countries.

### Hero fields: the ground of the fields beside them, the well only on a card (#334)

A hero amount or date has the ground of the fields beside it; on a card, a dialog, a sheet or a popover it keeps its shallow well. An app that set `--amount-surface` names `--au-field-hero-surface` instead.

### RadioGroup and Switch: a click on Reset brings the first value back (#348)

A click on a form's Reset button brings back the first value of `RadioGroup` and `Switch`; a cancelled reset leaves them and `Combobox` alone.

### Gap flow: the page opens as one file, a look at a gap changes nothing, a moved version is named (#340)

The page `aurora-skills gap present` builds carries its data and opens as one file; a second `gap check` of an unchanged draft changes no file; `gap status` names a gap that was found on another version than the app has now. `aurora-skills choose` ends on where a screen's rules are, and `aurora-skills component` names the component a part belongs to. The skills for building and reviewing a screen and for theming look at a very wide window too.
