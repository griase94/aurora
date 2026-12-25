# Filing after a review

For an app whose `.aurora/settings.json` holds `{ "filing": "reviewed" }`. The person has settled
that they look at filed issues afterwards, not at each draft before. So nobody but you and the
second reader stands between the draft and a public page that keeps its history. Without the
setting, close this file: step 8 of the skill is the way. The setting replaces two things only:
the yes, and the stop where nobody is in the conversation. One session files, the one the
person works with: a subagent, or a session another one started, hands over the record, the
reader's verdict and the command, and that session reads the text once more before it files.
The hash is the record's: it covers repository, title, labels and body, so `gap status` checks it
and no checksum of `issue.md` does. Who gets the text without the record gets the body's own
`shasum -a 256` beside it.

The setting covers a new issue and an answer on an issue you filed. It covers no answer on an issue you joined, no other post, no
label, no close, and no draft you are unsure of. Unsure is a reason to show the page and ask,
as if the setting were not there.

## Before you file, all of these

1. **Seen on the newest release.** Not read in the notes and not remembered: a story opened, a
   test run or a measurement taken on the newest release, or on the library's `main` where you
   can read it. A gap an open pull request closes is not filed; name the pull request in the
   workaround comment. A record that `gap status` calls found on an older version is brought up
   to date first.
2. **Nobody asked before.** Search open and closed issues and the open pull requests by the
   component's name and by two words of the symptom. The command itself finds only a twin with
   the same title.
3. **Checked and presented**, as steps 6 and 7 of the skill say. The page is what the person
   opens afterwards.
4. **Read by somebody else.** A fresh reader who did not write the draft: a subagent with a
   new context, or a colleague. Give them the page `gap present` built (it shows the text and
   its hash), the installed package, the kind's section of [record.md](record.md),
   [neutral.md](neutral.md), and what must not appear: `.aurora/private-terms.txt` and the
   record's `private` half. Leave out your own opinion of the draft. They answer two questions:
   - _Is it right?_ They open the source or the story behind each claim, run the smallest
     example where there is one, and say for each acceptance check how they would test it.
   - _Is it private?_ No name of the app, its organisation, a customer or a person; no quote
     of anybody; no path, route or address of the app; no picture of a screen; nothing from
     which a stranger could tell whose app it is. The terms list may miss a customer or a person:
     the reader looks for names in the app itself (its README, sample data, authors), adds what
     is missing, and takes every proper noun in the draft for private until shown otherwise.

   Every point they raise is settled in the record. An edit makes a new text: check, stranger
   read and page again, and the reader reads that text again. Only "nothing left" files, and
   the verdict names the hash the reader saw on the page.

## File it

```sh
pnpm exec aurora-skills gap file <slug> --shown <hash> \
  --verified '<release or commit, and the story, test or measurement>' \
  --reviewed '<who read it, and that it is right and private>'
```

The hash is the one in the reader's verdict, not one you look up. Both sentences stay in the app's
record beside the issue's address and reach no public text. The command refuses without the setting, for another
text than the draft, when the privacy check fails and when the repository has an issue with this title. A refusal
is reported, never worked around, as everywhere in this skill.

For an answer on an issue: `gap file <slug> --reply reply.md --reviewed '<…>' --shown <hash>`;
the command without the options names the hash. A second reader answers the same two questions.

Then step 9 of the skill, and tell the person in your report: the issue's address, its title,
who read it, and that they can have it closed with a word. Say too when they have not read the
private terms yet: the list wants their eye once.
