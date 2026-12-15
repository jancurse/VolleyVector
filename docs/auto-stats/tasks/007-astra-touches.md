# 007 · Astra on touches and players

Branch `jc-claude/astra-video-model-local-a822a1` · Investigation complete · 2026-12-13

## Goal

Can Astra draft a whole set down to the time, skill and player of each of our touches?
[Task 004](004-app-integration.md) stopped at rallies because correcting Gemini's touches took longer than marking them by hand.
This investigation records a session in Codex after the fact. It left scoring, results, zones and app changes out.

## Results

**Astra was good enough to draft the whole set, including a player for every near-side touch it found.**
The coach judged the draft useful enough to continue in the tracker and show another coach.
That makes individual touches and players worth including when planning the next integration.

- The draft contains 38 rallies and 116 contacts. We served 20 times and the other side served 18 times.
- Our 98 contacts include 20 serves, 12 receives, 20 sets, 21 attacks, 11 blocks, 13 defensive touches and one freeball. The other 18 contacts are their serves.
- All 98 have a player suggestion in the CSV. The video supplied 64, the service order supplied 20 and 14 need another look. Five of the 11 blocks need a player check.
- Every rally starts with a serve by the listed side. Every player row matches one of our contacts by rally, time and skill.

These checks measure coverage of the draft. We had no independent touch list for this set, so we cannot say how many contacts were missed, added or attributed to the wrong player.
[Task 003](003-rally-touches.md) measured Gemini against labels on 14 clips. It found 80% of touches in paired rallies, with 22% false.
The Astra session used repeated inspection and local processing. It gives no comparable accuracy figure, single-call result, API cost or correction time.

## Inputs and files

The initial survey used four short clips at 960×540 and 10 fps, each 80 to 98 seconds long.
The full-set video, tracker export and player assignments stay together outside Git.

- `set1.mp4` is the 15:06 source at 1920×1080 and 60 fps. All times are seconds from the start of this file.
- `set1-import.json` is a complete version 2 tracker file with the squad, starting lineup, libero, rallies and pending contacts.
- `set1-players.csv` links each suggested player to a rally, time and skill and records the evidence for the suggestion. Keep it with the JSON. The tracker does not import these assignments.

The coach confirmed which side to track and supplied the roster and starters after the contact pass.
That order matters. A session can find the play before it knows the names.

## How to repeat the session

### Find the rallies and contacts

1. Check the orientation, the team's half and the video time origin. Keep the original clock through every pass. Add the clip start back to any clip-relative times.
2. Survey the set for service runs and gaps in play. This run used a 320×180 copy at 2 fps for context and a 640×360 copy at 10 fps for the ball's path. Both covered the full 906 seconds.
3. Use motion and sound to find stretches worth inspecting. Local helpers followed moving yellow pixels against the previous frame, looked for changes of direction and scanned 32 ms audio windows for narrow peaks. Ball colour, pixel heights and whistle peaks depend on the recording. Check the play visually before accepting a contact.
4. Watch each rally from before the serve through the dead ball. Follow both sides to distinguish a receive from a dig and a block from the defense behind it. Record the serving hit as the start and keep even a serve with no reply. Record every near-side contact. For the far side, record only serves.
5. Revisit quick exchanges in adjacent frames. Inspect the original at higher resolution for hands at the net and jersey numbers. Keep uncertain contacts for review. Two touches close together can be genuine.

A repeatable instruction for the video pass is below. This reconstructs the task from the output.

> Track the near side. Give the serve time, serving side and end of each rally in original video seconds. Follow the ball across the net. List each near-side contact and every far-side serve in order. Use serve, receive, set, attack, block, defense or freeball. Give a consistent player label or visible jersey number and flag uncertainty. Leave out scores, results and zones.

### Attach players

- Keep the same labels across rallies. Match readable jerseys to the roster, then follow each player before and after the hit. Use the libero shirt, position and role as supporting evidence. Recheck numbers when players cross.
- Use the starting lineup and rotation to infer the first server. Keep the same server through a service run. Advance one position when the team regains service and check for substitutions.
- Preserve the basis for each assignment. `Video` means a visual judgement, `Rotation` means an inferred server and `Review` means a tentative choice. None is a calibrated probability.

Review close contacts together. In one rally the draft credited the same player with a block and a defensive touch half a second apart. Check both touches in adjacent frames before accepting either assignment.

## What the tracker keeps

Open a fresh set, load the same video and use **More actions → Import JSON…** with `set1-import.json`.
The file has an empty `events` array. The tracker can step through the marks with **Next contact** or Enter while the coach fills them in.

- Each `draft.rallies` entry has `start`, `end` and `serving` (`us` or `them`). Each `draft.contacts` entry has a unique `id`, `time`, `side`, `skill` and `model: true`. The serve appears in both lists at the same time.
- [setDraft.ts](../../../src/stats/setDraft.ts) reads those fields. It keeps player suggestions only when the file also holds the draft's player list (`draft.astra`). A name in the squad does not assign a contact. Match the CSV before editing times or skills.
- Once the tracker shows **Saved**, another team coach can reopen the working draft. Publishing omits pending marks from the stats. A local MP4 and the CSV stay on the coach's computer.

**Draft with AI** now prepares the Astra instructions and imports the returned touches and player suggestions ([src/stats/astra/](../../../src/stats/astra/)). It no longer runs Gemini.
This session did not establish which API can reproduce the interactive video and frame passes.
For comparison with task 004, the unanswered question is how long a coach takes to finish and correct a set, including player changes.
The [labelled clips](../data.md) can also separate missed touches, extra touches, wrong skills and wrong players. Check a far-side team and a different camera before generalising from this near-side set.
