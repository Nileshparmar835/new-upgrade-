"""film.json + recorded narration -> output/stage.json (cuts, shots, captions) and output/events.json (for sound).

Authors describe each beat in plain data (place, who is on screen, mood, pose, energy, inserts, overlays).
This script cuts the beat at phrase boundaries, picks a camera for every cut, stages the actors and stores the result.
Anything the automatic pass gets wrong can be overridden per shot with beat["shots"][k] = {...} (see docs/FilmSpec.md).
"""
import json, math, wave, copy, sys
from pathlib import Path

STYLES = {
    'calm': ['medium', 'close', 'over', 'medium', 'close'], 'tense': ['close', 'medium', 'low', 'close', 'extreme', 'high'],
    'chase': ['medium', 'low', 'close', 'medium', 'high', 'close'], 'intimate': ['close', 'extreme', 'close', 'medium'],
    'reveal': ['medium', 'close', 'extreme'], 'wide': ['wide', 'medium', 'wide'], 'comic': ['medium', 'close', 'medium', 'low', 'close'],
    'wonder': ['low', 'medium', 'wide', 'close']}
MOVES = {1: ['drift', 'push', 'pull', 'orbit'], 2: ['push', 'orbit', 'pull', 'drift'], 3: ['push', 'push', 'orbit', 'pull']}
AZ = [0, -16, 14, -9, 18, -20, 8]
FALLBACK = ['medium', 'close', 'low', 'high', 'wide', 'extreme']
TARGET = {1: 1.3, 2: 1.0, 3: 0.75}

def pickv(v, k, who=None):
    if isinstance(v, dict):
        if who in v: return pickv(v[who], k)
        return pickv(v.get('*'), k) if '*' in v else None
    if isinstance(v, list): return v[min(k, len(v) - 1)] if v else None
    return v

def layout(ids, kind_outdoor):
    n = len(ids)
    if n == 0: return {}
    if n == 1: return {ids[0]: (0.0, 0.5, 'cam')}
    if n == 2: return {ids[0]: (-0.5, 0.45, 0.45), ids[1]: (0.5, 0.35, -0.45)}
    xs = [-0.9, 0.0, 0.9, 1.8, -1.8][:n] if n <= 5 else [(-1 + 2 * k / (n - 1)) * 1.8 for k in range(n)]
    out = {}
    for k, i in enumerate(ids):
        x = xs[k] if n <= 5 else xs[k]; z = 0.5 - (0.2 if k == n // 2 else 0)
        out[i] = (x, z, 0.35 if x < -0.3 else (-0.35 if x > 0.3 else 'cam'))
    return out

PACE = 1.0  # set from narrator.lang: Hindi words are long, so cuts are tightened
def chunk(ws, energy, target=None):
    tg = (target or TARGET.get(energy, 1.45)) * PACE; out = []; cur = []
    for w in ws:
        cur.append(w); d = w['end'] - cur[0]['start']
        if (w['text'][-1:] in ',.?!;:' and d >= tg * 0.75) or d >= tg * 1.5: out.append(cur); cur = []
    if cur:
        if out and (cur[-1]['end'] - cur[0]['start']) < 0.5: out[-1] += cur
        else: out.append(cur)
    return out

def merge(a, b):
    r = copy.deepcopy(a)
    for k, v in b.items():
        if isinstance(v, dict) and isinstance(r.get(k), dict): r[k] = merge(r[k], v)
        else: r[k] = copy.deepcopy(v)
    return r

def main(film_path, out='output'):
    global PACE
    film = json.loads(Path(film_path).read_text()); out = Path(out)
    PACE = film.get('narrator', {}).get('pace', 0.8 if film.get('narrator', {}).get('lang', 'en-us').startswith('hi') else 1.0)
    beats = json.loads((out / 'beats.json').read_text()); words = json.loads((out / 'words.json').read_text())
    with wave.open(str(out / 'narration.wav')) as w: T = round(w.getnframes() / w.getframerate(), 5)
    places = film['places']; cast = film['cast']; B = film['beats']; assert len(B) == len(beats)
    starts = [b['start'] for b in beats] + [T]
    cuts = [0.0]; shots = []; names = []; events = []; groups = []
    state = dict(place=None, who=[], pos={}, nums={}, preset=None, light=None)
    for bi, (b, rb) in enumerate(zip(B, beats)):
        energy = int(b.get('energy', 2)); style = b.get('style', 'calm' if energy == 1 else ('chase' if energy == 3 else 'calm'))
        place = b.get('place', state['place'] or next(iter(places))); changed = place != state['place']
        if 'who' in b: who = list(b['who'])
        elif changed: who = state['who']
        else: who = state['who']
        t_beat = rb['start']; t_next = starts[bi + 1]
        ws = [w for w in words if t_beat - 0.001 <= w['start'] <= rb['speech_end'] + 0.001]
        # groups (caption words) as in the master film
        q = [dict(a) for a in ws]
        while q:
            g = [q.pop(0)]
            while q and len(g) < 3 and not g[-1]['text'].endswith(('.', ',', '?', '!')) and len(' '.join(a['text'] for a in g + [q[0]])) <= 13 and (len(g) == 1 or len(g[-1]['text']) < 4): g.append(q.pop(0))
            groups.append([g[0]['start'], g[-1]['end'], ' '.join(x['text'] for x in g)])
        ch = chunk(ws, energy, b.get('target')) or [ws]
        hold = (t_next - rb['speech_end']) if bi == len(B) - 1 or b.get('hold') else 0
        use_hold = hold >= 0.9
        # staging
        outdoor = places[place].get('kind') in ('street', 'park', 'roof', 'yard', 'busstop', 'woods')
        if changed or who != state['who'] or b.get('stand'):
            lay = layout(who, outdoor); state['pos'] = {i: dict(x=lay[i][0], z=lay[i][1], face=lay[i][2]) for i in who}
            for i, s in (b.get('stand') or {}).items(): state['pos'].setdefault(i, {}).update(s)
        state.update(place=place, who=who)
        if 'nums' in b:
            for i, v in b['nums'].items():
                if v is None: state['nums'].pop(i, None)
                else: state['nums'][i] = dict(value=str(v), first=True, **(b.get('numopt') or {}))
        seq = STYLES.get(style, STYLES['calm']); focus_beat = b.get('focus')
        n_ch = len(ch) + (1 if use_hold else 0)
        for k in range(n_ch):
            is_hold = k == len(ch)
            t0 = t_beat if k == 0 else (rb['speech_end'] + 0.12 if is_hold else ch[k][0]['start'] - 0.05)
            if k > 0 and not is_hold and t0 <= cuts[-1] + 0.35: continue
            if is_hold: t0 = max(t0, cuts[-1] + 0.4)
            # camera
            nact = len(who)
            if is_hold: preset = b.get('holdCam', 'wide' if bi == len(B) - 1 else 'close')
            elif 'cam' in b: preset = b['cam'][k % len(b['cam'])] if isinstance(b['cam'], list) else b['cam']
            elif k == 0 and changed: preset = 'wide'
            else: preset = seq[(k + bi) % len(seq)]
            if nact == 0 and preset not in ('wide', 'insert'): preset = 'wide'
            if preset == 'over' and nact < 2: preset = 'medium'
            if preset == state['preset'] and 'cam' not in b:
                preset = next(p for p in FALLBACK + [preset] if p != state['preset'] and not (p == 'wide' and nact and k > 0 and not changed and False))
                if preset == 'over' and nact < 2: preset = 'medium'
            ins = None
            if b.get('insert') and k >= 1 and not is_hold:
                j = k - 1
                if j < len(b['insert']) and b['insert'][j]: ins = b['insert'][j]; preset = 'insert'
            focus = ins or focus_beat or (who[(k + bi) % len(who)] if who else [0, 1.3, 0])
            if preset == 'wide' or (is_hold and bi == len(B) - 1): focus = 'group' if who else [0, 1.3, 0]
            mv = MOVES[energy][(k + bi) % 4]
            if is_hold: mv = 'push' if preset != 'wide' else 'pull'
            if k == 0 and changed and preset == 'wide': mv = 'push'
            az = AZ[(k + bi * 2) % len(AZ)] * (0.5 if preset in ('close', 'extreme') else (0.4 if preset == 'wide' else 1))
            sign = 1 if (k + bi) % 2 else -1
            cam = dict(preset=preset, focus=focus, move=mv, az=az, sign=sign)
            fx = {}
            if bi == 0 and k == 0: fx['fadeIn'] = 1
            if bi == len(B) - 1 and is_hold: fx['fadeOut'] = min(0.7, max(0.3, (t_next - t0) * 0.3))
            if preset == 'extreme': fx['capY'] = 1040
            if style == 'tense' and preset in ('close', 'extreme') and (k + bi) % 3 == 2: fx['roll'] = 0.05 * sign
            if energy == 3 and preset in ('close', 'medium'): fx['shake'] = 0.008
            if k == 0 and (b.get('whip') or (changed and energy == 3 and bi > 0)): fx['whip'] = True
            if k == 0 and b.get('flash'): fx['flash'] = [0.0, 0.24, 0.55]
            if b.get('reveal') and k == len(ch) - 1 and not is_hold:
                cam.update(preset='extreme', move='push'); fx.update(flash=[0.18, 0.3, 0.7], zoom=0.9, zoomAt=0.15, shake=0.012, shakeAt=0.15, capY=1040)
            if b.get('exp') is not None: fx['exp'] = b['exp']
            if b.get('warm') is not None: fx['warm'] = b['warm']
            if b.get('vig') is not None: fx['vig'] = b['vig']
            # actors
            acts = []
            for idx, i in enumerate(who):
                p = state['pos'].get(i, dict(x=0, z=0.5, face='cam')); a = dict(id=i, x=p['x'], z=p['z'], face=p.get('face', 'cam'))
                a['mood'] = pickv(b.get('mood'), k, i) or 'calm'; a['pose'] = pickv(b.get('pose'), k, i) or 'rest'
                for key in ('look', 'right', 'left', 'tear', 'sweat', 'blush', 'sit', 'lean', 'tilt', 'turn', 'y', 's', 'wink', 'nod'):
                    v = pickv((b.get('acts') or {}).get(i, {}).get(key), k) if (b.get('acts') or {}).get(i) else None
                    if v is not None: a[key] = v
                if b.get('speaker') == i: a['talk'] = True
                a['energy'] = energy  # drives body motion (nods, gestures, bounce) in studio/stage/kit/people.js
                mv_spec = (b.get('move') or {}).get(i)
                if mv_spec and k > mv_spec.get('chunk', 0): a.update(x=mv_spec['to'][0], z=mv_spec['to'][1], face=mv_spec.get('endFace', 'cam'))
                if mv_spec and k == mv_spec.get('chunk', 0):
                    a['from'] = mv_spec.get('from', [p['x'], p['z']]); a['to'] = mv_spec['to']; a['moveDur'] = mv_spec.get('dur'); a['face'] = mv_spec.get('face', 'move')
                    events.append(dict(t=round(t0, 3), kind='walk', dur=round((mv_spec.get('dur') or 1.2), 2)))
                acts.append(a)
            world = []
            for i, nd in state['nums'].items():
                if i in who: world.append(dict(type='num', over=i, value=nd['value'], at=(0.25 if nd.get('first') else -1), **{kk: vv for kk, vv in nd.items() if kk in ('color', 'k', 'h', 'dx')}))
                if nd.get('first') and i in who: events.append(dict(t=round(t0 + 0.25, 3), kind='num'))
                nd['first'] = False
            for o in b.get('world', []):
                if o.get('chunk') in (None, k): world.append({kk: vv for kk, vv in o.items() if kk != 'chunk'})
            over = []
            if k == 0 and b.get('card'): over.append(dict(type='card', text=b['card'], bg=b.get('cardBg'), color=b.get('cardColor'), size=b.get('cardSize'), at=0))
            if b.get('pill') and (k == 0 or b.get('pillAll')): over.append(dict(type='pill', text=b['pill'], at=0.15, y=b.get('pillY', 190)))
            if b.get('lines') and (k == 0 or b.get('linesAll')): over.append(dict(type='lines', at=0))
            shot = dict(place=place, cam=cam, actors=acts, world=world, over=over, fx=fx, name=f"{rb['id']} {cam['preset']}")
            if b.get('light'): shot['light'] = b['light']
            if b.get('clock'): shot['clock'] = b['clock']
            if b.get('wind') is not None: shot['wind'] = b['wind']
            ex = (b.get('shots') or {})
            if str(k) in ex: shot = merge(shot, ex[str(k)]); shot['name'] = shot.get('name')
            if k > 0 or bi > 0: cuts.append(round(t0, 4))
            shots.append(shot); state['preset'] = shot['cam']['preset']
            if fx.get('whip'): events.append(dict(t=round(t0, 3), kind='whoosh'))
            if fx.get('flash'): events.append(dict(t=round(t0 + fx['flash'][0], 3), kind='flash'))
            if fx.get('shake') and 'shakeAt' in fx: events.append(dict(t=round(t0 + fx['shakeAt'], 3), kind='hit'))
            if k > 0 and energy >= 2 and not is_hold: events.append(dict(t=round(t0, 3), kind='cut', energy=energy))
        # after the beat, moved actors stay at their destination
        for i, mv_spec in (b.get('move') or {}).items():
            if i in state['pos']: state['pos'][i].update(x=mv_spec['to'][0], z=mv_spec['to'][1], face=mv_spec.get('endFace', state['pos'][i].get('face', 'cam')))
    cuts.append(T)
    # strictly increasing cuts
    for i in range(1, len(cuts)):
        if cuts[i] <= cuts[i - 1] + 0.2: cuts[i] = round(cuts[i - 1] + 0.25, 4)
    assert len(cuts) == len(shots) + 1, (len(cuts), len(shots))
    acc = set(film.get('accent', [])); acc |= {w['text'].strip('.,?!') for w in words if any(c.isdigit() for c in w['text']) or (w['text'].strip('.,?!').isupper() and len(w['text'].strip('.,?!')) > 1)}
    data = dict(title=film['title'], live=[b['start'] for b in beats] + [T], anchors=[b['start'] for b in beats] + [T], cuts=cuts, groups=groups, accent=sorted(acc), cast=cast, places=places, shots=shots)
    (out / 'stage.json').write_text(json.dumps(data))
    for b_, rb_ in zip(B, beats):
        for s in (b_.get('sfx') or []):
            e = dict(kind=s if isinstance(s, str) else s['name'], t=round(rb_['start'] + (0.0 if isinstance(s, str) else s.get('at', 0)), 3))
            if not isinstance(s, str) and 'word' in s:
                m = next((w for w in words if rb_['start'] - .001 <= w['start'] <= rb_['speech_end'] and s['word'].lower() in w['text'].lower()), None)
                if m: e['t'] = round(m['start'], 3)
            if not isinstance(s, str): e.update({k: v for k, v in s.items() if k not in ('name', 'at', 'word')})
            events.append(e)
    (out / 'events.json').write_text(json.dumps(sorted(events, key=lambda e: e['t']), indent=0))
    (out / 'shots.txt').write_text('\n'.join(f"{i + 1:02d} {cuts[i]:.2f}s {s['name']}" for i, s in enumerate(shots)))
    print(len(shots), 'shots', len(groups), 'caption groups', f'{T:.2f}s')
if __name__ == '__main__': main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'output')
