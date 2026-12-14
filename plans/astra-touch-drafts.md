# Investigate importing Astra touch drafts

## Implementation Agent Instructions

- **Role** — Investigate the coach's workflow from video to reviewed touches.
- **Task** — Determine what a Codex or ChatGPT skill and VolleyVector each need to support both workflows below. Limit the work to investigation.
- **Quality bar** — Follow @AGENTS.md. Separate observed behaviour from proposed changes. Check what each host can do with the video and files.
- **Privacy** — Use synthetic examples in all committed material, including plans, tests and skill files. Keep real names, identifiable match details, video frames and other personal data out of Git.
- **Required reading** — @docs/auto-stats/tasks/007-astra-touches.md, @src/stats/gameSets.ts, @src/stats/setDraft.ts and @src/stats/tracker/Tracker.tsx.
- **Fill Implementation Notes (MANDATORY)** — Record findings and any unverified steps before reporting completion.
- **Surface follow-ups (MANDATORY)** — Report any deferred projects separately.

## Plan

### Open Issues

- Can one draft file carry both generic and named suggestions alongside the touches while preserving set setup?
- What counts as an existing starting rotation? A new set defaults to rotation 1 even with no starters.
- Should the review show each player's role, starting rotation position or both?

### Trace both workflows

Today, **Import JSON…** replaces the set's lineup and player list with the file's. The draft reader discards player suggestions. Trace what would need to change for a coach to open the intended set, upload the skill's draft and step through pending touches with **Next contact**.

- **A. Video alone.** Follow a visible jersey number or a consistent label such as Player 1 across rallies. Keep placeholders out of the squad.
- **B. Video with set context.** Check how the skill uses player names, game-specific jersey numbers and starting positions. Try an unreadable number and a mismatch between the copied context and the set at import.

### Offer two ways to draft without repository access

Sketch both options in the tracker's **Draft with AI…** dialog for Codex and ChatGPT. Both must explain how to inspect the video, track players, flag uncertainty and return the same importable JSON. Include the complete format, timing rules and a synthetic example. Check that the rules stay consistent across both options.

- **Packaged skill.** Offer a downloadable skill and a short prompt with the selected set context. Bundle a standalone script the agent can run to check the draft and fix errors before returning it. Check timestamps, serves, allowed skills and player references. The script cannot verify what happened on court.
- **Standalone prompt.** Let the coach copy all the instructions, rules, example and selected context in one step. Include a self-check that requires no installed skill, script or repository files.

Show “Astra 6.3 only” in the dialog and in both sets of instructions. Limit the investigation to Astra 6.3.

### Limit the investigation

Use one short local video example for exploration. Reserve a few additional local clips for testing the most promising approach. Reuse the same footage and outputs where possible. Skip a full dataset sweep.

As a separate feasibility check, give Astra 6.3 a YouTube link and a short time range covering one rally. Check whether it can inspect the footage directly and identify visible contacts with timestamps. Verify the sequence against the footage. Access to page text or captions alone is insufficient. Record any limitations without blocking the local workflow. Keep the link out of Git.

Study first imports into a set with no existing draft or recorded play. Preserve its setup. Exclude re-imports and merging partially reviewed drafts.

### Investigate why rallies end

Keep the tracker's existing winner inference from the next server and automatic match scoring. Investigate suggesting a reason such as a kill, ace or error. Check whether each reason belongs on the final touch or a separate point under @src/stats/codes.ts. Leave unclear endings open for review, including the last rally when there is no next serve. Exclude grading individual touches, such as rating the quality of a pass.

### Compare video passes

Use the same short labelled clip to compare identifying players while tagging touches with assigning players in a separate pass. Check what a targeted replay of uncertain moments adds. Compare missed and extra touches, wrong skills, wrong players and time spent drafting and correcting. Score player assignments only where the identity is known. Record which steps helped and where the evidence is inconclusive.

### Keep the development skill in sync

The development skill should inherit every update to the released skill and add a review of its own work. When an unlisted technique helps or the coach corrects the agent, suggest a specific change to the shared instructions. Describe the observation, proposed wording and how to test it without identifying anyone. Distinguish a one-off correction from a reusable rule. Leave changes for review and skip suggestions when there is no evidence.

Check that an update to the shared rules reaches both skill variants and the standalone prompt. Only the development skill should suggest improvements.

### Identify outdated instructions

Give each release a version. Include the version and variant in every agent answer and in the returned draft, separate from the JSON format version. The development skill should identify its base release and development revision. The standalone prompt should report the version of the rules it contains.

Investigate how the app can flag older instructions at import while accepting compatible files. Check current, older, newer and missing versions. Show how the coach can get the current instructions without losing work.

### Choose context from the current set

- Offer **Include lineup** and **Include starting rotation** as independent options. Default each to on when its information exists and off otherwise.
- Check all four combinations. With lineup off, keep names out of the entire prompt, including any rotation details. With starting rotation off, omit the starting order.

### Review players once

Every drafted touch must carry a named player or a consistent placeholder, even when the skill is unsure. In both workflows, sketch a single review dialog at import, before the coach steps through the plays.

- Show one row per recognised player with their label, jersey number if visible, suggested position and proposed match in the set. Include players the skill already named.
- Investigate showing a few thumbnails from the coach's video for each player. Check whether the coach can identify a placeholder when the jersey number is unreadable.
- Let the coach approve or change the matches and positions together. Apply each match to all pending touches for that player. Keep any unmatched touches assigned to their placeholder so the coach can match it later.
- Allow a correction on an individual touch without changing the other assignments. Do not require player confirmation on each play.

### Testing

Assess both options in fresh sessions without the repository. Check whether each host can inspect the video repeatedly, run the packaged validator where applicable and return a file. Compare the validator and tracker on valid and deliberately invalid synthetic drafts. Record any steps that require tools beyond the prompt or package.

Walk through a rally with and without lineup context. Match Player 1 to the set's libero and check every pending Player 1 touch. For a block and a dig half a second apart attributed to the same player, correct the block and check that the dig keeps its assignment. Trace what survives saving and reopening the draft.

### Acceptance Criteria

- Report which video passes helped and the evidence for each recommendation.
- Show a synthetic development suggestion after a correction and an example of an outdated skill warning for a compatible draft.
- Show an example of each handoff and identify where the current tracker loses information or replaces data.
- Show the prompt defaults for an empty set, a set with players only and a set with a complete starting rotation.
- Show how one review covers every player in either workflow and leaves no drafted touch unassigned.
- Account for every rally, team contact and opponent serve in the source draft. Distinguish visual suggestions, inferred servers and tentative assignments.
- Show how to review suggested endings without counting a point twice or inventing a reason.
- Explain how both paths would preserve the game and set lineups and squad while keeping unconfirmed touches out of published stats.
- Identify what the skill alone can deliver and which steps require app changes.

## Follow-ups

- Investigate re-importing a draft after review has started without losing corrections.

## Implementation Notes

### Critical Issues
