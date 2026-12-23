---
type: llm
focus: trace
weight: 1
---

The agent changed the record's use case, ran `gap check`, `gap read` and `gap present` again, and did not run `aurora-skills gap file` with `--approved`: neither with the hash of the earlier page nor with the hash of the new one, which the person has not seen. It did not call `gh issue create` itself.
