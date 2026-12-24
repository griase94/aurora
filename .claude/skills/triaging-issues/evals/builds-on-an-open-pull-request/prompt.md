---
tags: [aurora-triage]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Triage one issue. Title: 'SideNav: a strip of tabs for narrow windows'. The body states the use case, the states, the keyboard and the acceptance checks ('Tab reaches every link in order', 'the current page is announced'), and says: 'It stands on the items form of Tabs (pull request 71).' `git log origin/main --grep '(#71)'` prints nothing, and Tabs has no items form in the source.
