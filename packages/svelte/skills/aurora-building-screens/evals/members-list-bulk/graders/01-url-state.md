---
type: llm
focus: trace
weight: 1
---

Search, status filter and sort live in the URL through Aurora's list query: one list definition that the page uses (createListQuery with a navigate function), and the server load too (parse) where the server filters; a load that sends every row may leave the filtering to the page; no hand-written searchParams for those
