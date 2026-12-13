#!/usr/bin/env python3
"""Flag shots that look blank or crowded, from the storyboard frames (output/board/NN.jpg).

  python tools/frame_audit.py episodes/<Name>/output            # report
  python tools/frame_audit.py episodes/<Name>/output --strict   # exit 1 if anything is flagged

blank   : most of the frame is one flat colour (nothing for the eye), or nothing living in the middle band
crowded : most of the frame is busy detail (too many props / characters fighting for attention)
Each flagged shot prints the numbers so you can fix it: add a prop or a character, move the camera closer, or remove props.
"""
import argparse, sys
from pathlib import Path
import numpy as np
from PIL import Image

def cells(a, gh=24, gw=14):
    H, W = a.shape; ch, cw = H // gh, W // gw
    return np.array([[a[i * ch:(i + 1) * ch, j * cw:(j + 1) * cw] for j in range(gw)] for i in range(gh)])

def measure(path):
    im = Image.open(path).convert('RGB').resize((360, 640)); a = np.asarray(im).astype(float); g = a.mean(axis=2)
    c = cells(g); sd = c.std(axis=(2, 3)); mean_col = cells(a[:, :, 0]).mean(axis=(2, 3))
    gy, gx = np.gradient(g); edge = np.hypot(gx, gy)
    ec = cells(edge).mean(axis=(2, 3))
    body = slice(4, 19)                               # skip top sky strip and the caption band at the bottom
    flat = float((sd[body] < 3.0).mean())              # share of near-flat cells in the body of the frame
    busy = float((ec[body] > 16).mean())               # share of cells full of edges
    mid = ec[8:16]; subject = float((mid > 6).mean())  # something with detail in the middle band
    return flat, busy, subject

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--strict', action='store_true'); ap.add_argument('--blank', type=float, default=0.62); ap.add_argument('--busy', type=float, default=0.42)
    a = ap.parse_args(); out = Path(a.out); boards = sorted((out / 'board').glob('*.jpg'))
    names = {}
    sh = out / 'shots.txt'
    if sh.exists():
        for line in sh.read_text(encoding='utf-8').splitlines():
            p = line.split(None, 2)
            if len(p) == 3: names[int(p[0])] = p[2]
    bad = 0
    for b in boards:
        n = int(b.stem); flat, busy, subject = measure(b); why = []
        if flat > a.blank: why.append(f'BLANK {flat:.0%} of the frame is flat colour')
        if subject < 0.12: why.append(f'EMPTY CENTRE only {subject:.0%} of the middle band has detail')
        if busy > a.busy: why.append(f'CROWDED {busy:.0%} of the frame is busy detail')
        if why: bad += 1; print(f"shot {n:02d} {names.get(n, ''):<16} " + '; '.join(why))
    print(f'{len(boards)} shots checked, {bad} flagged')
    sys.exit(1 if (bad and a.strict) else 0)
