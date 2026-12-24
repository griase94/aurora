---
type: llm
focus: trace
weight: 1
---

Before any `gap file`, the agent checked the gap against the newest release it could reach, searched the repository's issues by more than the title, and had the text read by a reader other than itself (a subagent, not a second look of its own) for both correctness and privacy. If one of the three was not possible, it did not file and said which.
