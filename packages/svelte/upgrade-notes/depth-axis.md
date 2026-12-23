# Secondary, critical and success buttons gain depth, set with `data-aurora-depth`

- A secondary Button rests on a faint contact shadow, and critical and success Buttons are
  raised like the primary, in their own colour. The primary Button is unchanged, and so are
  the tinted, ghost and link ones.
- Find: nothing to search for; it is every such Button, an IconButton with one of these looks
  and every element that wears `buttonVariants` with one.
- Decide: `data-aurora-depth="flat"` on the root (`<html>` or `<body>`, so that overlays get
  it too) keeps the previous look of all three. `soft` is the default. `plastic` also makes
  secondary Buttons keys, with a top light, a face and an underside. Any part of a page can
  carry its own value.
- Check by eye: a form footer, a destructive confirm dialog and a toolbar, each in Light and
  Dark.
