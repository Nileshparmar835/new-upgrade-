# The Number Above My Brother: complete project

## Folders
| Folder | What it holds |
|---|---|
| project/ | The whole episode: scripts, story, 3D stage code, models, reference videos, fonts, skills, instructions, review log, audio stems, storyboard, final video |
| original-template/ | Your repository as cloned (github.com/Nileshparmar835/ubiquitous), without its git history |
| earlier-episode-elevator/ | The first episode, The Elevator That Skipped Tomorrow. Its 3D engine was the starting point for this one |
| build-history/ | Temporary patch and study files left over from building |

To save space, original-template/ and earlier-episode-elevator/ do not repeat models/ and refs/. They were identical to
the copies in project/. Copy those two folders across before running either one.

The rendered frames are in a second download, "The Number Above My Brother Frames.zip".

## Final files (inside project/output/)
Brother.mp4 (final video), Brother.srt, Script.md, Storyboard.jpg and the Preview Sheet (same image), Cast.jpg,
narration.wav, score.wav, effects.wav, premix.wav, mix.wav (stems and mix), words.json, beats.json, stage.json, QA.txt.
board/ and the s1-s9 images are draft frames used during review.

## Instructions and skills
- project/CLAUDE.md : director's instructions
- project/.claude/skills/*/SKILL.md : the project skills
- project/docs/ , project/README.md : direction notes (README keeps the template's original text below the episode note)
- project/BRIEF.md , hooks.md , cast.json , story.json : this film's brief, hooks, cast and script
- project/Review.md : problems found by shot number and how they were fixed
- HOW IT WAS MADE.md : your requests and the steps followed

## Rebuild
Needs Python 3.13 (the tested version), FFmpeg on PATH, and an internet connection once to install packages.

    cd project
    python -m venv .venv
    .venv/bin/pip install -r requirements-tested.txt          (Windows: .venv\Scripts\pip)
    .venv/bin/python -m playwright install chromium           (Windows: .venv\Scripts\python)
    .venv/bin/python build.py --preview                       storyboard and cast sheet only
    .venv/bin/python build.py                                 full video
    .venv/bin/python build.py --voice                         after changing the words in story.json

A full build deletes output/frames and renders all 2,123 frames again (about 25 minutes on the 2-core Linux machine
used). If you change the story, you also need new shot code in stage/ and new cut times in plan.py.

Tested on Linux only. On Windows or macOS the Chromium graphics options in render3d.py may need changing, and
original-template/Start.bat belongs to the template, not to this episode.

## Keep private
The reference videos in refs/originals carry another creator's watermark. Keep them for private study, as the template
README asks, and do not repost this package.

## Upgrade (Dec 2026, symmetrical-funicular-updrage-claude)
- New finished Short: `episodes/Bridge-Jo-Ugaya-Jata-Hai/output/Bridge-Jo-Ugaya-Jata-Hai.mp4` (Hinglish, Supertonic Hindi, 68 s).
- Scripts are now everyday Hinglish: English words in Latin, `studio/hinglish.py` handles their pronunciation.
- Research: `docs/RicksClips-Research-2026-12.md`. Script skill: `.claude/skills/ricks-style-hindi-script/`.

- World generator (unique world per video): docs/WorldDesign.md. Character motion and walking blocking: studio/stage/kit/people.js, `move` in docs/FilmSpec.md. Blank/crowded shot check: tools/frame_audit.py.
