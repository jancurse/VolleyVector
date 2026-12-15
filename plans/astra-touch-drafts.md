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

**Use Download skill first and Copy full prompt second.** Both produce a complete touch draft. The tracker imports it into the open set, keeps the setup intact and offers one player review before **Next contact**. The packaged validator catches structural errors before handoff. The app checks both paths independently.

**Establish the winner from the next service before considering reasons.** Two independent agents initially gave the same wrong winner on a close attack at the end of their clip. Release 1.1.0 carries the last rally across batch boundaries and looks ahead to the next service in the same set. If no winner is established, it leaves the ending open. The next server constrains the reasons but cannot distinguish a kill from an opponent fault.

**Keep Import JSON… separate.** It replaces a set from a version 2 file. The touch importer accepts only an initial draft with no existing events or draft. It never writes setup, players or the squad. Imported opponent serves now open their own entry in either mode.

### What the footage showed

I joined the original task 007 files by rally, time and skill, comparing counts as well as keys. All 38 rallies opened with exactly one matching serve. All 116 contact IDs were distinct. The 18 opponent serves and our 98 contacts account for the file. Our contacts comprised 20 serves, 12 receives, 20 sets, 21 attacks, 11 blocks, 13 digs and one freeball. All 98 matched player rows, with 64 visual judgements, 20 inferred servers and 14 tentative choices. This checks coverage of the source draft. It cannot establish accuracy.

Two fresh Astra 6.3 Codex sessions worked without project files or labels. Both used local FFmpeg on the same upright 52-second excerpt at 15 fps. One got a standalone prompt and the other unpacked a temporary skill ZIP and ran its Python validator. Both returned JSON files before and after replay. The package trial included setup. The trials varied both instructions and pass order, so the timing difference cannot isolate either factor.

| Trial | Draft | Targeted replay | Missed / extra / wrong skill before | After |
| --- | --- | --- | --- | --- |
| Joint, standalone | 28 s | 32 s | 0 / 1 / 0 | 0 / 0 / 0 |
| Separate, packaged | 27 s contacts + 8 s players | 44 s | 0 / 1 / 0 | 0 / 0 / 0 |

- I aligned the nine hand-labelled team touches in order. The labels run roughly 1–2 seconds early. Both drafts also caught the opponent serve, which has no touch label. The final estimates were within 0.05 s of each other on each of the ten contacts. Agreement between agents does not establish timing accuracy. Both removed an apparent block on replay. The ball showed no clear deflection. Neither changed a remaining player's identity. One still flagged two digs and the other treated them as resolved.
- Both final sequences were receive, set, freeball, defense, set, attack, defense, set, attack. Both attributed the first dig to the freeball player. The labels link it to the receiver. Eight of nine touches agree if each player is identified by their first appearance, which cannot verify the first identification itself. Close frames show two overlapping players. The labels have no independent jersey key, so this is one disagreement about who repeated, with no defensible named-player error rate for this rally. The end estimates differed by about half a second.
- I reserved two other short windows for the joint approach with anonymous starting slots. On the far side, the only labelled touch was our serve. The unreadable server inferred from slot II after side-out matched the label. On the near side, the opponent serve and all seven labelled team touches appeared in order with the right skills. The two libero assignments matched. Across these windows, zero wrong out of three checkable assignments, five unscored. The server followed supplied rotation context. This says little about recognising faces or reading jerseys.
- Replay cost at least as much as the first pass on the comparison rally. Prioritise jumps at the net, crossings, unreadable numbers and close contacts. Use a second identity pass when a lineup arrives later, as in task 007. There was no observed gain from requiring it every time. Human correction time remains unknown. Count the removed block as one avoided deletion per trial, with one disputed dig still to check.

### Five-rally comparison

Fresh Astra 6.3 sessions each received the same 165 seconds of a different recording with no labels, project files or previous answers as inputs. The excerpt includes a service change, substitutions, an off-camera recovery and a disputed finish. Agents used separate directories on a shared filesystem. This was instruction-level isolation. I compared their files to the local labels after drafting. An independent agent examined the disputed passages without the drafts or labels.

| Method | Survey and draft | Replay | Team contacts before → after | Missed / extra / different skill before → after |
| --- | --- | --- | --- | --- |
| Skill, joint pass | 70 s | 77 s | 26 → 24 | 1 / 5 / 1 → 0 / 2 / 2 |
| Prompt, contacts then players | 41 + 27 s | 78 s | 25 → 24 | 0 / 3 / 1 → 0 / 2 / 2 |
| Revised prompt, possession check | 105 s | 65 s | 25 → 24 | 0 / 3 / 2 → 0 / 2 / 2 |

All three found five rallies and two opponent serves. The comparison uses minimum edits to align the skills within each rally against 22 labelled team contacts, preferring fewer substitutions on ties. It ignores approximate label times. These are sequence differences, not verified physical misses. A disputed fourth touch, possible blocks and an off-camera return make the labels imperfect. The final counts hide different errors.

- Replay helped with the opening server, dead-ball chases and the final signal. The revised prompt recovered an out call on replay. There was no consistent benefit from separating player assignment. Keep the player track alongside the ball and revisit uncertain identities.
- For the joint and revised runs, all 37 same-player pairs among aligned touches also shared a label in the draft, with no false pairings. The separate pass split two pairs and joined three that the labels separated. This checks consistency only. The files lack an independent key from real names to jerseys.
- The independent reviewer saw a whistle before a late dive and a clear out signal after the last attack. Some block touches and the exact fault on two rallies remained disputed. Ask for a possession count, check the whistle against the referee and distinguish uncertainty about time, contact or skill from uncertainty about identity.
- Release 1.1.0 trials use the same five rallies plus footage beyond the requested end solely to check the next serve. The ZIP trial gets no lineup. The standalone trial gets synthetic names, numbers, starting order and a nonzero clock offset. These are workflow checks on reused footage.

### Release 1.1.0 results

Two fresh Astra 6.3 agents got the same five rallies with an extra 17 seconds for lookahead. Both used the opponent serve about eight seconds beyond the requested cutoff to resolve the final winner. Each returned exactly five rallies and two opponent serves. Both matched all five labelled winners. Both classified the last attack as out. The earlier two runs called it a kill without the extra footage. The trial changed both the instructions and the available evidence.

| Input | Elapsed | Team contacts | Visual / tentative | Missed / extra / different skill |
| --- | --- | --- | --- | --- |
| Generated ZIP and short prompt, no roster | 190 s | 24 | 22 / 2 | 0 / 2 / 2 |
| Full prompt, synthetic names, starting order and clock offset | 169 s | 22 | 20 / 2 | 0 / 0 / 2 |

- Both files passed the bundled checker and the app importer. The named trial applied the offset exactly once and used the supplied aliases. All 37 same-player pairs agreed in each trial with no false pairs. The aliases test consistency with the supplied roster, not real-world identity accuracy.
- The ZIP included a possible fourth contact and a possible block. Both drafts classified the off-camera sequence differently from the labels. The two agents agreed on the winners but disagreed on the reasons for rallies two and four. Keep the ending optional and show it as a suggestion only. No score is imported.
- Prefer the ZIP for validation and repeat use. These trials do not establish that the ZIP produces better touch detection. Keep both paths on the same shared instructions. Avoid a compulsory second pass over every player. Spend replay time on ambiguous sequences.

### Host limits

- **Codex** could seek repeatedly, crop frames, write files and run the package with local FFmpeg, Python and ZIP tools. The standalone instructions needed no validator. These were fresh contexts in a shared filesystem with instructions to use only the supplied inputs. I did not test automatic skill installation or discovery.
- **ChatGPT Work** had no accessible session here. OpenAI documents [Astra video attachments and follow-up inspection](https://help.openai.com/en/articles/20001708-analyze-uploaded-videos-with-video-understanding) for MP4 or WebM up to 512 MB. Some local sets exceed that limit. [Skill availability](https://help.openai.com/en/articles/20001066-skills-in-chatgpt) also depends on the workspace. Verify both paths in fresh chats before advertising support, including script execution and downloading a parseable JSON file. Offer raw JSON to save if file creation fails. Stop if actual frames cannot be inspected.
- **YouTube** did not supply usable frames from the public link in this environment. Direct watch and timed live pages failed in the web tool. With network access, yt-dlp 2026.03.17 read page and format metadata. The media server returned HTTP 403 for the 31-second interval twice, including with Node enabled. FFmpeg could not extract a file. The Astra video tool accepts a file or upload reference. The local recording supplied the comparison rally. Do not promise link-only drafting.

### Handoffs and validation

[Shared instructions](../src/stats/astra/rules.md) contain the complete schema, classification rules, video workflow, self-check and two-rally example. [The generator](../src/stats/astra/instructions.ts) supplies release, variant, context and the development revision. The tracker shows the selected context before copying.

- **Download skill** supplies SKILL.md and [check.py](../src/stats/astra/check.py). **Copy short prompt** asks Astra 6.3 to follow the skill on the supplied video, establish winners first, run the checker and return draft.json. The coach gives Codex a local path or attaches a permitted file in ChatGPT.
- **Copy full prompt** gives the same rules and context in one step, with a self-check that needs no installation. Both paths use **Import touch draft…**. A video-only file can contain Player 1 with no number. With context the same player row can also suggest a set name. Their ID links every pending assignment.
- The old model parser accepted all nine malformed inputs. Its loader dropped player fields, a negative time and an opponent non-serve. The [new importer](../src/stats/astra/import.ts) and packaged validator agreed on 14 synthetic cases including bad times, references, skills, sides, certainty flags and contradictory reasons. Neither can verify the court action.
- The compatible format remains 1. The app accepts current, older, newer and missing releases, with a notice for non-current versions. For example, “These instructions are older. The current release is 1.1.0.” Back retains the pending review while the coach gets current instructions. An unsupported format blocks import.
- Both ZIP variants and the full prompt derive from one rules file. Only development adds self-review. An example after a coach correction is “Two drafts included a chase after the whistle. Add ‘Check whether the whistle precedes the save and confirm the referee stopped this court.’ Test a dead-ball dive and a live recovery with a whistle from an adjacent court.” A single corrected jersey stays in that set. No suggestion changes the shared rules automatically.

### Set context and player review

[Game setup](../src/stats/gameSets.ts) can seed a new set from the squad, previous set or first game rotation. Read the open set after those choices. Join its players to unambiguous roster names using the game's `playerMap` overrides. The dialog receives the resolved roster alongside the set. A set-only player can have no known number.

Default both switches off for an empty set, lineup alone on for players only, and both on for six distinct resolved starters. A default rotation counter of 1, a libero alone or blank slots supply no service order. A partial order is insufficient to infer the next server. Show why rotation is unavailable. Keep roles and starting slots separate. A libero may have no starting slot.

| Include lineup | Include starting rotation | Context to copy |
| --- | --- | --- |
| Off | Off | Side, orientation, clock and first serve if set |
| On | Off | Add unordered set names, effective numbers and roles. Omit starting order, slot hints and rotation counter |
| Off | On | Add I–VI with known game numbers and roles, plus an anonymous libero if known. Exclude names from examples, file paths and all other text |
| On | On | Include the names and effective jersey numbers in the ordered slots |

I exercised four synthetic context projections, including a game number overriding the roster number. No names appear in the anonymous projection. With no distinguishing numbers, six anonymous slots alone cannot identify people. Keep the service sequence tentative. If the prompt said Player A wore #9 and now A wears #12 while B wears #9, neither match is safe. Show the conflict and require a choice or retain the placeholder. The app checks names, known numbers, starting slots, first server and video duration when available. The coach still needs to confirm the source video, side and time origin.

**Draft with AI… → Import touch draft… → Review players → Apply to pending contacts → Next contact**. Validate the destination again on Apply. Require no events, draft or active run. Keep the whole set and game intact and attach only a draft. Never route placeholders through the squad, set player list, lineup or recorded events.

| Recognised player | Number | Suggested role | Starting slot | Proposed set match |
| --- | --- | --- | --- | --- |
| Player 1 | Unreadable | Libero | — | Choose the set libero |
| Player 2 | 9 | Setter | II | Player A if still consistent |
| Player 3 | 12 | Outside | Unknown | Player B or leave unmatched |

Show this same editable table for both paths, including named suggestions. Without context start from labels and possible number matches. With context preselect consistent names. Approve roles, slots and matches together as draft annotations. Keep an unmatched row available in **Review players** later. Show tentative evidence on the play. Allow a one-touch override without another player confirmation for every matched touch. Require a real set player before committing a team touch.

I extracted local stills and adjacent crops. The contrasting shirt was useful when the number was hidden. At the disputed dig two bodies overlapped even in close frames. The review shows two playable moments on demand from the local video. A contact time alone cannot pick a crop reliably. The frame stays full width with no subject marker. No images go into the draft. Another coach needs their own copy. Coach identification from these thumbnails remains untested.

### Save, reopen and score

- A tracker test imports a synthetic file, matches Player 1 to the set libero and saves the opponent serve in standard mode. Correcting the block at 5 s leaves the dig at 5.5 s assigned to the libero. The result hint creates no point by itself.
- Player mappings, overrides, uncertainty flags and ending hints stay in the draft. Tests cover adding and clearing marks, JSON round-trip, player renames and removing the draft for publication. The working row mapper passes data through directly. [Publication strips the draft](../supabase/migrations/20261124120000_game_set_draft.sql). Live server saving was not exercised.
- The tracker uses a contact override, then the approved match. Unmatched labels remain available for later matching and cannot be committed as player names. **Show frames** uses the local video on demand. Reattach that video when reopening.
- Keep [winner inference](../src/stats/rallies.ts) and automatic scoring. The next serving side determines the winner before the agent reviews reasons. If there is no evidence for one specific reason, retain the contacts without an ending.
- Follow [codes.ts](../src/stats/codes.ts). On our final touch, offer serve ace, attack or block kill, serve out/net, receive or defense error, block tool or the appropriate set/freeball result. Check the exact skill and mode with `resultsFor` and require a non-null point. A tooled block is `block/tool` for them. An attack off their block for our point is `attack/block_tool`. Never grade a continuing pass.
- A separate point for us can be `serve_error`, `attack_error`, `fault` or `other`. For them use `ace` or `kill` only on an untouched ball, or `other` for a known different cause. Never use other to fill uncertainty. Confirm one decisive result **or** one point after the last play and before the next serve. Update an existing reason in place. Recompute and check the rally count. A synthetic ace scored 1–0. Adding a point too produced 2–0. The tracker's four-second manual guard cannot enforce uniqueness across all paths.

### Deferred work

- Measure a coach's total review time against manual entry, including identification and corrections. Test whether thumbnails help with unreadable numbers. Verify both handoffs in ChatGPT Work and test installed skill discovery separately.
- Investigate merging a later draft with reviewed play separately. The current 1.5-second matching window cannot establish identity for close touches. Keep re-import out of the first version.
