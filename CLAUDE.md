# Director's instructions - every new video in this repo

The finished master example is **project/** ("The Number Above My Brother", 70.8 s, 25 beats, 54 shots, 720x1280, 30 fps, hand-coded).
The normal way to make a new film is the data-driven **studio/** engine, which reproduces that style from one `film.json`
(proved on `episodes/The-Porch-Light`). Every video must feel like the master: a tense first-person mystery or twist told by
one expressive English Kokoro narrator (default af_nicole) over dimensional toon-outlined 3D characters, fast cuts, big captions, a
silent-music clue and a final visual consequence. **Read docs/Playbook.md (style, numbers) and docs/FilmSpec.md (format) first.**

## Narration engines
Default Kokoro (`voice.py`). Hindi/multilingual: Supertonic 3 via `"narrator": {"engine": "supertonic"}`; read .claude/skills/supertonic-voice/SKILL.md. Weights live in models/supertonic3 (tools/get_supertonic.py).

## Rules
0a. For a single true-story / facts Short in Hindi, use the **ricks-style-hindi-script** skill (.claude/skills/ricks-style-hindi-script/SKILL.md) in place of the entertainment script skill. All Hindi scripts are everyday **Hinglish, like explaining to a friend** (not shudh Hindi); English words in Latin are fine, `studio/hinglish.py` gives the Supertonic Hindi voice their pronunciation, and `film.json` `pronounce` fixes any word. Research: docs/RicksClips-Research-2026-12.md.
0. FIRST, for every new film, run the **viral-animated-script** skill (.claude/skills/viral-animated-script/SKILL.md): research what is trending in animated
   entertainment on YouTube/TikTok/Reels, write episodes/<Title>/research.md, choose the hook, and write a retention-first script for the default narrator `af_nicole`.
1. A title or topic from the user = finish the whole film (script, cast, storyboard, MP4, preview sheet, frame archive).
   Show script + numbered storyboard first, self-review, repair by shot number, then deliver. Never stop at a plan.
2. `python new_video.py "Title"` -> `episodes/<Title>/film.json`. Write hooks.md (10 first lines, pick one), fill film.json,
   then `python studio/make_video.py episodes/<Title>/film.json` (voice + storyboard preview) and review `output/Storyboard.jpg`,
   `output/VoiceReport.txt` and `output/Cast.jpg`. Repair film.json (or per-cut `shots` overrides), then `... --full`.
   Never edit project/. Use `--classic` only if a film needs custom 3D code that the prop/room library lacks; prefer adding
   a prop to studio/stage/kit/props.js or a room kind to rooms.js.
3. Local rendering only: Kokoro INT8, Three.js in headless Chromium (Playwright), NumPy-synthesized music/effects, FFmpeg. Web research is allowed
   ONLY for the trend-research step in rule 0 (topic/format/hook choice, never copied scripts); no metered APIs, no copied dialogue, no cloned voices (never claim a voice clone). Setup: `./setup.sh`.
4. Voice must be expressive: give every beat a `delivery` (or let it auto-pick), vary speed 0.95-1.15 and pauses 0.14-0.55 s,
   hold about 2 s after the last line, one idea per line, spell numbers and names as they should sound. Audition lines with
   `python tools/voice_lab.py`. Read output/VoiceReport.txt; fix monotone warnings. Listen for clipped endings.
5. Open on a visual question in line 1, escalate with a rule/reveal, add a false answer then a true one, put the emotional
   turn on the narrator, mark the key clue `"clue": true` (music silent), end on a visual consequence (see Playbook section 2).
6. Portrait 720x1280, 30 fps, H.264 crf 23 + AAC, -14 LUFS, true peak <= -1.5 dBFS. finish.py runs the QA and writes output/QA.txt.
   Mean shot length should be 1.0-1.6 s. Check the storyboard for clipped faces, empty frames, captions over faces.
7. Every film needs its own characters, places and props in film.json; do not reuse another film's cast and story.
8. No on-screen "fiction"/disclaimer label unless the user asks. project/refs are study material only.
9. Deliver: MP4 + numbered preview sheet (+ script, SRT, stems, frame archive if asked). Report real test results.

## New topic = new video (standing instruction)
When the user says "new topic", "naya video" or gives a topic, do the whole job without asking questions (ask one only if the topic is unclear):
1. Research: current Shorts trends, docs/RicksClips-Research-2026-12.md, the topic bank; pick a TRUE, India-relatable story with a mocker and a physical payoff. Verify every fact in 2+ sources and write `episodes/<Name>/research.md` and `hooks.md` (10 first lines, choose one).
2. Write the everyday Hinglish script (skill: ricks-style-hindi-script) and run `tools/supertonic_lint.py` and the script checker.
3. Design a NEW unique world for this video from the script (docs/WorldDesign.md): own sky per place, backdrop, landmark prop, scattered props. Never reuse another episode's world.
4. Voice (Supertonic Hindi, `pronounce` map for odd English words), direct, preview; review the storyboard image shot by shot; run `tools/frame_audit.py` and fix BLANK/CROWDED shots; add `move` blocking so characters walk in and act.
5. Render (`make_video.py film.json --full`), check QA, sample frames from the final MP4, then commit and push to the user's repo. Report what is dramatised and what could not be checked (pronunciation by ear).
