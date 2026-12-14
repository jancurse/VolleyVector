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

- Can one draft file carry both generic and named suggestions alongside the touches without replacing any set data?
- What counts as an existing starting rotation? A new set defaults to rotation 1 even with no starters.
- Should the review show each player's role, starting rotation position or both?

### Trace both workflows

Today, **Import JSON…** replaces the set's lineup and player list with the file's. The draft reader discards player suggestions. Trace what would need to change for a coach to open the intended set, upload the skill's draft and step through pending touches with **Next contact**.

- **A. Video alone.** Follow a visible jersey number or a consistent label such as Player 1 across rallies. Keep placeholders out of the squad.
- **B. Video with set context.** Check how the skill uses player names, game-specific jersey numbers and starting positions. Try an unreadable number and a mismatch between the copied context and the set at import.

### Copy the agent prompt

Sketch how the tracker's **Draft with AI…** action would give the coach a prompt to copy into Codex or ChatGPT with the video. Use the current set as the source. Include instructions for returning a draft the coach can import.

- Offer **Include lineup** and **Include starting rotation** as independent options. Default each to on when its information exists and off otherwise.
- Check all four combinations. With lineup off, keep names out of the entire prompt, including any rotation details. With starting rotation off, omit the starting order.

### Review players once

Every drafted touch must carry a named player or a consistent placeholder, even when the skill is unsure. In both workflows, sketch a single review dialog at import, before the coach steps through the plays.

- Show one row per recognised player with their label, jersey number if visible, suggested position and proposed match in the set. Include players the skill already named.
- Investigate showing a few thumbnails from the coach's video for each player. Check whether the coach can identify a placeholder when the jersey number is unreadable.
- Let the coach approve or change the matches and positions together. Apply each match to all pending touches for that player. Keep any unmatched touches assigned to their placeholder so the coach can match it later.
- Allow a correction on an individual touch without changing the other assignments. Do not require player confirmation on each play.

### Testing

Walk through a rally with and without lineup context. Match Player 1 to the set's libero and check every pending Player 1 touch. For a block and a dig half a second apart attributed to the same player, correct the block and check that the dig keeps its assignment. Trace what survives saving and reopening the draft.

### Acceptance Criteria

- Show an example of each handoff and identify where the current tracker loses information or replaces data.
- Show the prompt defaults for an empty set, a set with players only and a set with a complete starting rotation.
- Show how one review covers every player in either workflow and leaves no drafted touch unassigned.
- Account for every rally, team contact and opponent serve in the source draft. Distinguish visual suggestions, inferred servers and tentative assignments.
- Explain how both paths would preserve the game and set lineups, squad and recorded events while keeping unconfirmed touches out of published stats.
- Identify what the skill alone can deliver and which steps require app changes.

## Follow-ups

_None._

## Implementation Notes

### Critical Issues
