# Task 004 scripts

Scripts behind [the task's results](../../docs/auto-stats/tasks/004-app-integration.md). Run them from this folder with the system `python3`. They import the calls and the prompt from [`../003-rally-touches/`](../003-rally-touches/README.md), and write to `../data/cache/`, beside the data and outside every worktree ([data.md](../../docs/auto-stats/data.md#cache)).

## Scripts

| Script           | What it does                                                                                            |
|------------------|---------------------------------------------------------------------------------------------------------|
| `write_draft.py` | Writes a tracker draft file from a cached run of task 003, in clip seconds or full-video seconds. Free  |
| `youtube.py`     | Sends task 003's per-rally call a YouTube link instead of an uploaded file, on the cached rallies. Paid |

## Example

```bash
python3 write_draft.py two_gemini-4-hydrogen_2fps_think-low CLIP_NAME --video
python3 youtube.py probe "<youtube link>" --start 60
python3 youtube.py run CLIP_NAME "<youtube link>"
python3 ../003-rally-touches/report.py --times yt_gemini-4-hydrogen_2fps_think-low
```

## What the scripts assume

- **The tracker no longer loads a draft file.** Task 004 removed the **Draft…** dialog. `--video` gives times in the full YouTube video.
- **`youtube.py run` makes one paid call per rally**, about $0.40 to $0.60 a set. It adds the clip's offset in the full video to every rally, and its answers are cached like task 003's.
- **`--turn`** adds a sentence saying the video is stored on its side. It did not help.
