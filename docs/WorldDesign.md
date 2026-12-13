# Designing a unique world for each video
Every video gets its own world, built from its script, not a reused room. Do this after the script is final and before the storyboard.

## 1. Read the script and decide the world (write it in `episodes/<Name>/research.md` under "World")
- **Where is it?** Real place or invented (Meghalaya gorge, Rajasthan fort road, Mumbai chawl roof, Japanese railway crossing).
- **What does the sky do across the story?** One palette per place: calm morning, bright day, golden hour, storm. Change it when the story turns.
- **What is the one landmark the plot needs?** (a bridge, a well, a jar, a train track). Build it as a prop with an `id` so inserts can aim at it.
- **What tells the viewer where they are, without words?** Hills, skyline, palms, huts, desert dunes, sea. That is the `backdrop`.
- **What must stay empty?** The action zone in front. The world fills the sides and the distance, never the middle.

## 2. Use the `vista` place kind with a `world` block (film.json)
```json
"gorge": {"kind": "vista", "time": "day", "ground": "#6fa352",
  "world": {"seed": 11, "sky": ["#4aa8e8", "#9fd6f4", "#e6f6ff"], "sun": {"x": 0.3, "y": 0.78, "color": "#fff3b0", "r": 0.04},
    "clouds": 6, "backdrop": "hills", "layers": 3, "colors": ["#9fcad8", "#6faf9a", "#4a9a6a"], "fogColor": "#cfeaf8",
    "keep": {"x": [-2.7, 2.7], "z": [-8.2, 3.6]}, "maxProps": 20, "spacing": 1.7,
    "patches": {"n": 9, "color": "#80b35f"}, "dots": {"n": 50, "r": 0.045, "colors": ["#ffd23f", "#ffffff"]},
    "scatter": [{"p": "palm", "n": 5, "x": [-8, 8], "z": [-9, -2.2], "s": [0.9, 1.3]}, {"p": "hut", "n": 3, "x": [-9, 9], "z": [-11, -8], "anywhere": true}]},
  "props": [ {"p": "river", "x": 0, "z": -3.6, "len": 7.5}, {"p": "rootbridge", "x": 0, "z": -1.6, "id": "rb", "frame": 1.15, "frameAt": [0.25, 0.75, -1.6]} ]}
```
- `backdrop`: `hills`, `mountains`, `dunes`, `sea`, `forest`, `skyline` (modern city) or `town` (houses with domes and spires). `colors`: far to near layer colours.
- `sky`: three colours top, middle, horizon. `sun`, `moon`-style glow via `sun`; `stars` for night; `clouds`, `cloudColor`.
- `scatter` rules place props randomly but with spacing and never inside `keep`; `anywhere: true` lets one rule ignore `keep`.
- Other objects: `path` (dirt road strip), `patches` (colour patches on the ground), `dots` (tiny flowers/stones).
- New props live in `studio/stage/kit/props.js`. Available outdoors: tree palm bamboo pine bush rock flowers hut tent house fence bench streetlamp river rootbridge steelbridge waterfall and more. Add the ones your story needs (a well, a railway signal, a minaret) in the same style.

## 3. Keep it rich, not crowded and not empty
- Aim for 3 things in every frame: the character or hero object, one mid-ground feature, a clear sky/backdrop. Props are for the sides.
- Run `python tools/frame_audit.py episodes/<Name>/output` after `--steps preview`. It flags BLANK, EMPTY CENTRE and CROWDED shots. Fix by moving the camera closer, adding a character or prop, or removing props.
- Never start a shot with the character off screen: walk-ins should begin about 1 m from the frame edge.
- Make the world change when the story changes (a separate place per mood), not only the lighting.

## 4. Characters in the world
Characters move on their own: nods, gestures, weight shift, laugh bounce, tremble, slump, entry pop (`studio/stage/kit/people.js`, scaled by the beat's `energy`). Add real blocking with `move` on key beats: `{"id": {"from": [x, z], "to": [x, z], "dur": 1.2, "chunk": 0, "endFace": 0.5}}`. Keep actors out of the insert camera's line of sight (about x = ±1.0).
