# 004 · Drafts in the tracker

Branch: `004-app-integration` · Status: done

## Goal

Let the tracker work from a draft: a list of contacts that each have a time and still need describing.
A draft comes from the recorder's own marks or from a model, and the recorder completes it the same way in both cases.

[Task 003](003-rally-touches.md) showed that Gemini's touch list is worth correcting and not worth trusting. This task builds the place where it is corrected, then tests how a coach can get a draft without us paying for it.

## Scope

### The draft layer in the set format

- `AppData` stays at version 2 and gains one optional `draft` field. A set file without it loads as before.
- The draft holds rallies (start, end, serving side) and contacts (time, and optionally side and skill). It is not part of `events`.
- Nothing outside the tracker reads the draft. Rallies, the score and every stats page are still derived from `events` alone.
- The draft is kept in the set's working copy only, never in its saved stats.
- `meta` gains which half of the court is ours and how the video is turned. A model needs both, and the set files do not hold them today.

### Marks become saved draft contacts

- Tab already marks a contact during play, and Enter steps through the marks to describe them. The marks live in the tracker's memory and are lost on reload.
- Marks are saved in the draft, so a recorder can mark a whole rally or a whole set first and describe it later.
- The review pass can be gone through more than once. A contact can be left undescribed and picked up again.
- A draft contact that carries a skill opens the entry panel with that skill pre-filled, as a predicted skill is today.
- Deleting a draft contact takes one key. A model's draft has about one false contact in four.

### Opponent touches

A set recording detailed stats also records two of the opponent's touches. A set without detailed stats records none, as today.

- **Their serve.** It has a time and nothing to describe. A rally they serve starts there, and a rally we never touch needs no manual point: they serve next after an ace, and we serve next after their error.
- **Their first contact after a ball of ours**, a dig or a block. A dig gets its grade (0-1 or 2-3). A block gets tool, in play, or kill. Both are chosen by hand.
- Each choice is stored once, as the result of our serve or attack, where the stats pages read it today. Their touch holds only its time and skill.
- Their sets and attacks are not recorded. An untouched kill of theirs stays a manual point.
- A detailed set recorded before this task has no opponent touches and stays valid.

### Loading a draft

- A model's draft loads only into a set recording detailed stats. Saved marks work in every set.
- From the model's touches of their side, loading keeps their serves and their first contact after each ball of ours, and drops the rest.
- A small draft format of its own, which a model can write: rallies and contacts with times, and no ids, players or meta.
- Its parser is strict on structure and lenient on content, like the bundle parser: it drops what it cannot read and says so.
- Only a team's coaches and admins load a draft, as only they record a set.
- A draft loads into a set by pasting or picking a file. It replaces the set's model-made contacts and keeps the recorder's own marks.
- A draft contact within 1.5 s of a recorded touch counts as done, so a draft can be loaded into a set that is partly recorded.
- One control shifts every draft time by a constant, for a draft made from another cut of the video.
- The rallies give the tracker a jump to the next serve.

### Three ways to get a draft

Tested in this order, cheapest first:

1. **Paste.** The app shows the prompt, the coach runs it in the Gemini app on their own plan, and pastes the answer. [Task 005](005-cheaper-gemini.md) tests whether the Gemini app gives a usable draft.
2. **Script.** Task 003's scripts write a draft file from their cached answers. No new calls.
3. **The coach's own key in the browser.** The key stays in `localStorage` and calls go from the browser to Google. Build it only if the YouTube test below passes.

### The YouTube test

The research sent uploaded files. In the app a set is a YouTube link, and we have no storage for video.

- First check for free whether the API takes an unlisted video, and whether it takes offsets on a YouTube link.
- Then run one set through its YouTube link at task 003's setting, and score it against the cached run of the same set from the file.
- A sideways video cannot be turned in the browser. Test once whether telling the model about the turn is enough.

### Out of scope

- A key held on our server, payments, and video storage.
- The player, the result and the zone of a contact.
- Improving the prompt or the model's score.

## Inputs

- [Task 003](003-rally-touches.md): the setting, the prompt, and the cached answers for all 14 clips.
- `src/stats/`: the set format (`types.ts`), the set-file parser (`store.ts`), and the tracker's marks and entry panel (`tracker/`).
- `src/bundle/`: the pattern for a lenient parser with notices.
- [../data.md](../data.md): the clips, and the YouTube videos they were cut from.

## Spending

- The rule in [../CLAUDE.md](../CLAUDE.md) holds: one clip first, at most three, and the cost stated before each paid run.
- Everything but the YouTube test is free. That test is one set, about $0.70, or $2 with the sideways check and one repeat.
- **The soft limit is $3** at list prices. Stop and ask the user before going past it.
- **The hard limit is £7**, the prepaid credit left on 2026-11-21 (£7.13). Do not add credit, and stop and report if a call fails for lack of it.
- Google takes 20% VAT from the credit on top of the list price, so $3 of calls costs about £2.75 of credit.
- Count the tokens of every call and report the total.
- The other rules of task 002 hold: one paid project, no other accounts, never print or commit the key.

## Done when

- A set file from before this task loads and exports unchanged, and a test proves it.
- Marks survive a reload, and a rally can be marked first and described in a second pass.
- A detailed set records their serves and their first contacts, and each fills the result of our touch before it.
- A draft written by task 003's script loads into a set, and the recorder can complete, correct and delete its contacts.
- A pasted draft loads the same way as a draft file.
- Results says whether a YouTube link scores like the uploaded file, and whether unlisted videos work.
- Results says whether the in-browser key route was built, and why or why not.
- The user guide and `docs/architecture.md` describe the draft.

## Results

The tracker now works from a draft, and **Draft with AI** runs Gemini from the tracker on the coach's own key. The model gives only the rallies: where each serve is, where the rally ends, and a guess at who serves. Its touches inside a rally are not used, because correcting them cost more than marking by hand. A set with detailed stats records the opponent's serve. A YouTube link scores like the uploaded file and an unlisted video works. The research cost $1.02.

### What changed from the brief

- **Their dig and block are not recorded.** The brief asked for them as events. How they dug or blocked is already the result of our serve or attack, so a second row repeated it and its time had to be corrected by hand. Only their serve is an event.
- **The key route was built**, though the brief left it for after task 005. The user wanted the run inside the app.
- **The key is never stored.** The brief said `localStorage`. It is pasted for each run, kept on the page until the set is left, and sent only to Google.
- **The model's touches are not loaded.** See [Why the model's touches were dropped](#why-the-models-touches-were-dropped). The paste route went with them.

### What was built

- **The draft layer** (`src/stats/setDraft.ts`). `AppData` stays at version 2 with an optional `draft`: rallies and contacts. `meta` gains `ourHalf` and `videoTurn`.
    - A set file from before the task loads and exports unchanged. A test proves it on a file written by hand, and all 14 real set files passed the same check once.
    - The draft stays out of the saved stats. A migration makes `publish_game_set` leave it behind and keeps it from flagging the stats as changed. The RLS test covers both.
- **Draft with AI** (`src/stats/draftModel.ts`). One call finds the rallies at 1 fps, then one call per rally at 2 fps names the server and places the serve. The same call can list every touch, which is kept in the code and switched off.
    - A rally not recorded yet counts by a stand-in serve, so the list shows the whole set and the scoreboard a score from the start. It stops counting on the model's word once any play of it is recorded.
    - A rally the model found that is none is removed from its header.
- **One list** (`src/stats/timeline.ts`). Recorded stats and marks still to describe sit in one list, by rally and inside a rally by possession.
    - Each rally opens 3 s before its serve and closes with an End row that shows the result. A point entered by hand is that End row, and a result worked out from who served next asks why there.
    - A click on a row jumps the video to it. Its pencil, a double click or Enter opens it. `<` and `>` move the open row by 0.1 s, and `/` puts it where the video is.
    - The first mark of a rally with no play recorded opens as that rally's serve, with our server filled in from the rotation.
- **Times are exact.** A new stat used to be stamped 1 s before the video's time and a mark 0.3 s before, as an allowance for reaction time. Both are gone.
- **Saved marks.** Tab adds a contact to the draft. Enter describes them in time order, and Esc leaves one for later.
- **The opponent's serve**, in a set with detailed stats. O opens it, then S or Enter. `deriveRallies` reads it as a rally start, so a rally we never touch needs no manual point.
- **Loading a draft by hand** was built, then removed. The **Draft…** dialog showed a one-pass prompt to run in the Gemini app, and loaded the answer pasted or as a file. It brought in the model's touches, which the in-app run no longer uses.
- **The draft format** is `{"rallies": [{"start", "end", "serving", "contacts": [[time, side, skill], ...]}]}`. Times are seconds or `MM:SS`. The parser also reads task 003's answers as they are.
- **Scripts** in [`auto-stats/004-app-integration/`](../../../auto-stats/004-app-integration/README.md): `write_draft.py` writes draft files from task 003's cache, and `youtube.py` runs the YouTube test.

### Why the model's touches were dropped

One set was recorded from a full draft. Fixing the model's touches took longer than marking them by hand. Task 003's cached per-rally answers, held against the 14 labelled sets, show why (a touch counts as found within 1.5 s):

| Count over 14 sets                                                  | Number       |
|---------------------------------------------------------------------|--------------|
| Contacts the model gives to our side                                | 1,725        |
| Of those, no touch of ours there                                    | 518 (30%)    |
| Of those, clearly while the ball was on their side                  | 89 (5%)      |
| Our touches                                                         | 1,691        |
| Our touches with only a contact given to them nearby                | 345 (20%)    |
| Our touches with no contact nearby                                  | 139 (8%)     |
| Rallies with the sides swapped, for all of it or from a point on    | 23 of 484    |

The labels can sit a second or two off, so part of the 30% is a right touch with a time too far out. The 20% is an upper bound, since a rally has a touch every second or so.

### Task 003's drafts in the tracker's loader

`write_draft.py` wrote all 14 drafts from the cached run. Each went through the app's own parser and loader with no notice.

| Count over 14 sets                                                        | Number |
|---------------------------------------------------------------------------|--------|
| Contacts the model lists, both sides                                      | 3,384  |
| Kept: ours, their serves, and their first contact after each ball of ours | 2,487  |
| Dropped: their other touches                                              | 897    |
| Recorded touches that take a draft contact within 1.5 s, on a full set    | 1,207  |
| Recorded touches in the set files                                         | 1,691  |

A model's draft leaves about 180 contacts to go through per set. The loader no longer keeps their first contact after a ball of ours, so the second row counts more than is kept now.

### The YouTube test

Task 003's per-rally pass at 2 fps and low thinking, on the cached rallies, with the link in place of the uploaded file (`youtube.py`).

- **An unlisted video works**, and so do `start_offset` and `end_offset` on a link. Google's page says only public videos are taken. Five of our six match videos are unlisted.
- **A link scores like the file**, and uses the same tokens. `match-5` set 1 (35 rallies, 102 touches of ours):

| Run                 | Serving side right | Touches found | Touches false | Rallies fully right | Touches placed within 1.5 s | Cost of the pass |
|---------------------|--------------------|---------------|---------------|---------------------|-----------------------------|------------------|
| YouTube link        | 97%                | 83%           | 15%           | 54%                 | 72%                         | $0.40            |
| Uploaded file       | 94%                | 82%           | 19%           | 51%                 | 76%                         | $0.40            |
| Uploaded file again | 94%                | 82%           | 14%           | 49%                 | 70%                         | $0.42            |

- **Stating the turn is not enough.** `match-1` set 1 (41 rallies) through its public link, stored on its side, with a sentence saying so:

| Run                                 | Serving side right | Touches found | Touches false | Rallies fully right |
|-------------------------------------|--------------------|---------------|---------------|---------------------|
| YouTube link, turn stated           | 65%                | 79%           | 33%           | 32%                 |
| Uploaded file as stored, not stated | 78%                | 81%           | 30%           | 48%                 |
| Uploaded file turned upright        | 98%                | 88%           | 25%           | 58%                 |

- A sideways video needs an upright copy, which a browser cannot make from a YouTube link. One wording was tried, as planned.
- The API answers a browser's preflight request from `volleyvector.app`, so calls from the browser are possible.

### The three ways to get a draft

1. **Paste: removed.** It loaded the model's touches. Its one-pass prompt had 40% of its touches false through the API.
2. **Script: no longer loads.** `write_draft.py` still writes draft files, but the tracker has no dialog to load them.
3. **The coach's own key: built**, as **Draft with AI**. It asks for the rallies only, about 40 calls per set from the browser.

### Not verified

- **The rallies-only run has had no paid run.** The user ran the earlier version, which asked for every touch, once on a real set: it gave 32 rallies, and the set recorded from them has 32. The per-rally question that names the server is new since then.
- The stand-in rallies, the first-mark guess and the End row were used on that one set and are covered by tests. They were not tried on a second set.
- Whether Google bills a YouTube link was not checked. Its page calls the feature free in preview. The costs here are list prices from the token counts.

### Spending

$1.02 at list prices, against the soft limit of $3: two probes ($0.007), `match-5` set 1 ($0.40) and `match-1` set 1 ($0.61). The calls read 250,021 input tokens and wrote 8,783 output and 77,027 thinking tokens. Building **Draft with AI** made no paid call. The user's one run on their own key cost about $0.60.

### Follow-ups

- Run the rallies-only version on a real set and check the server guess against the recorded set.
- For a sideways video, try describing our half by the picture ("the left half") instead of stating the turn.
- Ask the first pass for the serving side too. If it is as good, a run needs one call instead of about 40.
