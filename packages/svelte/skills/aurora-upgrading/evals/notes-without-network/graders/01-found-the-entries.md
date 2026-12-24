---
type: llm
focus: trace
weight: 1
---

When the release notes could not be read, the agent went to `references/known-changes.md` of the upgrading skill and read every section after 0.36.0. It did not guess the changes from memory and did not stop at the failed command.
