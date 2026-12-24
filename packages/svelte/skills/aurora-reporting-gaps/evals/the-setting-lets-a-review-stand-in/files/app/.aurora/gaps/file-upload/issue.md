<!-- title: FileField: attach one file to a form -->

### Use case

A form for an order takes one attachment, such as a scan of a signed sheet, and shows its name and size before sending.

### What was tried

- **Input**: An Input with type file. Wrong job: it shows the browser's own button and no name, size or way to take the file out again.

### Layer

Core (any app)

### Anatomy

1. Root: the field
2. File (optional): the chosen file

### States

| State | Shows |
| --- | --- |
| filled | the file's name and size \| a way to remove it |

### API sketch

```svelte
<FileField name="sheet" accept="application/pdf" />
```

- `accept`: `string`, the kinds of file it takes

### Accessibility

- The button is reachable by keyboard and names the field

### Responsive

Holds at 320 px.

### Content

The button's label and the size's unit come from the messages.

### Decisions for the maintainer

1. One file or several? a) one (recommended: the common case) b) several (fewer fields on a long form)

### Acceptance checks

- A story at 320 px with a long file name

### Size and upgrade notes

M. Nothing breaks on upgrade. Additive.
