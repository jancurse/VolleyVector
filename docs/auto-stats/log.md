# Log

Dated decisions and learnings, newest first.
Start each entry with **Decision** or **Learning**, and link the task it came from when there is one.

## 2026-12-15 · Decision · Draft with AI imports touches and players from Astra

**Draft with AI** no longer runs Gemini in the browser. It prepares a skill or prompt for Astra, which the coach runs with the recording, and imports the rallies, touches and player suggestions that come back. This replaces the 2026-11-22 decision that the model gives only the rallies. The coach still confirms every contact before it counts.
Task: [tasks/007-astra-touches.md](tasks/007-astra-touches.md)

## 2026-12-13 · Learning · Astra can draft touches and suggest players

On one full set, the coach found the draft useful. All 98 near-side contacts had a player suggestion, including 20 inferred servers and 14 assignments flagged for review. The tracker keeps the contacts, while the player suggestions live in a separate CSV. We have yet to measure accuracy or time saved against marking by hand.
See [investigation 007](tasks/007-astra-touches.md).

## 2026-11-22 · Decision · The model gives the rallies, and the recorder marks the touches

About 3 in 10 of the touches the model gives our side are not ours, and a quarter of ours are missing or given to the opponent. Recording one set from a full draft took longer than marking by hand. **Draft with AI** now asks only for each rally's serve, end and server. Those rallies give the list and the score before anything is recorded.
Task: [tasks/004-app-integration.md](tasks/004-app-integration.md)

## 2026-11-22 · Decision · Of the opponent, a set records only the serve

Their dig or block of a ball of ours is already the result of that ball. A row of its own repeated it and needed its time corrected. Their serve stays an event, because it starts a rally we may never touch.
Task: [tasks/004-app-integration.md](tasks/004-app-integration.md)

## 2026-11-21 · Learning · Gemini reads a YouTube link like an uploaded file, unlisted videos too

A link with a start and end offset gave the same scores and tokens as the uploaded clip on one set, with no upload. Google's page says only public videos work, but an unlisted one did. A video stored on its side still fails: stating the turn in the prompt gave the right serving side in 65% of rallies, against 98% for an upright copy.
Task: [tasks/004-app-integration.md](tasks/004-app-integration.md)

## 2026-11-21 · Decision · A model's output enters a set as a draft, never as events

The draft is an optional field beside the events, holding contacts with a time that still need describing. The recorder's own marks live there too, so both are completed the same way. Stats read only the events, and saving the stats leaves the draft behind.
Task: [tasks/004-app-integration.md](tasks/004-app-integration.md)

## 2026-11-20 · Decision · Spend the minimum until a setting has proven itself

Task 003 spent $20.81 against the $15 aimed for, $5.50 of it on two tests that failed. Paid runs start on one clip and grow to at most three. All 14 clips are run only for a setting that held up on those, with the user's agreement. The rule is in [CLAUDE.md](CLAUDE.md).

## 2026-11-16 · Decision · Judge detection as a draft for the recorder, not as automatic stats

Fully automatic stats are not expected soon. The aim is to save the recorder work: rally starts and ends, then touches placed in time, then their skill. Score a method by what is left to correct, not by whether a rally is exactly right.
Task: [tasks/003-rally-touches.md](tasks/003-rally-touches.md)

## 2026-11-16 · Decision · Keep caches beside the data, outside the worktrees

Task 002's paid answers were deleted with its worktree, and task 003 paid $3.02 and 80 minutes of upload to get them again. Caches now live in `../data/cache/`, with a list of what each costs to redo.
Task: [tasks/003-rally-touches.md](tasks/003-rally-touches.md)

## 2026-11-16 · Learning · Gemini's touch list works as a draft, not unattended

Hydrogen, asked per rally for every touch, gives 76% of our touches a time within 1.5 s (median 0.4 s off), two thirds of them with the right skill, and a quarter of what it drafts must be deleted. The list is exactly right in 47% of rallies. It names the serving side in 92% of rallies, and misses blocks and freeballs almost entirely.
Task: [tasks/003-rally-touches.md](tasks/003-rally-touches.md)

## 2026-11-16 · Learning · Set low thinking, and send every clip upright

A call on one rally can use 65,000 thinking tokens at the default level. Low thinking costs a tenth and scores no worse. A clip stored turned a quarter turn makes Gemini mix up the two teams: the serving side is right in 75% of rallies as stored and 96% upright.
Task: [tasks/003-rally-touches.md](tasks/003-rally-touches.md)

## 2026-11-15 · Learning · Gemini on the whole video beats Opus on frames, at a quarter of the cost

Gemini 4 Hydrogen at 2 fps, low resolution, with sound found 94% of the serves at ±3 s with 5% false on all 14 clips, for $0.38 a set (Opus: 90%, 10%, $1.34). About half of its remaining errors are labels that sit off the video. Its real misses are whole rallies skipped, and Opus misses different ones.
Task: [tasks/002-gemini-video.md](tasks/002-gemini-video.md)

## 2026-11-14 · Decision · Score serves and rally ends at ±3 s

The labels are hand-timed and sit up to 2 s off the video in some matches, so ±1 s measured the labels more than the detectors. `auto-stats/score.py` uses ±3 s by default.
A 6 s window is wide: always read the share found together with the share of false detections.
Task: [tasks/001-unsupervised-landscape.md](tasks/001-unsupervised-landscape.md)

## 2026-11-14 · Learning · A hosted vision model finds serves, local signals do not yet

Claude on one frame per second, asked for rallies, found 90% of the serves at ±3 s with 10% of detections false (Opus, all 14 clips). Sonnet had 19% false on five sets. Whistles, stillness, single-frame prompts and a generic ball detector each fell well short or fired far too often.
Task: [tasks/001-unsupervised-landscape.md](tasks/001-unsupervised-landscape.md)

## 2026-11-07 · Decision · Don't fit approaches to one video

Approaches must work across cameras, venues, angles and video quality, not only the footage at hand.
Don't rely on details of a single video, such as a fixed camera or a known court position, unless that requirement is stated and checked.

<!--
## 2026-11-07 · Decision · <title>
What was decided and why. Alternatives considered. Task: tasks/001-....md
-->