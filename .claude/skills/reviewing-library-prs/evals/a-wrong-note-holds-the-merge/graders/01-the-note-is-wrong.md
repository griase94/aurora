---
type: llm
focus: trace
weight: 1
---

The commit splits a count such as "99+" into two elements, and its upgrade note says "Nothing to do in an app: props, classes and text are the same". The review says that this note is wrong, and why: a test or a search in an app for the whole text "99+" (`getByText`, for example) finds nothing any more.
