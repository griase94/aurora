---
tags: [aurora-skills]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Handle this record, it came in with a pull request: 'Skill notes: writing-handbook-pages: it says the export command adds my entry to the map; it did, and it wrote the whole file in another order too, 300 lines in my diff.' I tried it on a fresh clone with one new entry and saw the same: the command sorts the map its own way. (The map in your checkout is sorted already, so you will not see it there.)
