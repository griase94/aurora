---
tags: [aurora-apps]
max_turns: 60
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Our sports club's app in files/app needs a public page, files/app/src/routes/claims/new, where a member who is not signed in hands in an expense claim: what it was for, the date, the amount, a photo of the receipt and the account to pay it to. At the end they get a reference they can quote; `saveClaim` in src/lib/server/claims.ts stores a claim and returns it. The page is in German like the rest of the app. A receipt is always required, and we promise payment within ten working days.
