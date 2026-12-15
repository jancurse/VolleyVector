# Automatic stats detection

Detect volleyball stats automatically instead of recording every contact by hand in the tracker.

The VolleyVector clone at `~/Code/VolleyVector/auto-stats/auto-stats` is this project's home, checked out on `auto-stats`.
That branch is where all work is integrated.
Each task gets its own branch cut from `auto-stats`, in a worktree at `~/Code/VolleyVector/auto-stats/<task>`, and merges back into it.

## Goals

_TODO._

## Out of scope

_TODO._

## Success measures

_TODO: how we know detection is good enough, for example agreement with hand-recorded sets._

## Open questions

- Input: one fixed camera, phone footage, something else?
- Which stats first: serves, attacks, every contact the tracker records today?
- Live during a match, or on recordings afterwards?

## Status

Task 001 surveyed unsupervised approaches. Its results are in [tasks/001-unsupervised-landscape.md](tasks/001-unsupervised-landscape.md).
Task 002 tested Gemini on the whole video. Its results are in [tasks/002-gemini-video.md](tasks/002-gemini-video.md).
Task 003 tested Gemini on the touches inside a rally. Its results are in [tasks/003-rally-touches.md](tasks/003-rally-touches.md).
Task 004 built drafts into the tracker, with **Draft with AI** finding a set's rallies from its YouTube link through Gemini. Its results are in [tasks/004-app-integration.md](tasks/004-app-integration.md).
Investigation 007 tested Astra on a full set, including player suggestions. **Draft with AI** now imports an Astra draft instead of running Gemini. See [tasks/007-astra-touches.md](tasks/007-astra-touches.md).

## Files

- [roadmap.md](roadmap.md): phases and the task list
- [tasks/](tasks/): one brief per task, written before it starts, results added when it ends
- [log.md](log.md): dated decisions and learnings
- [data.md](data.md): what footage and labels exist and where they live
- [CLAUDE.md](CLAUDE.md): how sessions work with these docs
- [../../auto-stats/](../../auto-stats/README.md): scratch code for experiments, outside the app
