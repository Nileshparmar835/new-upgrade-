// Interprets one shot spec (from output/stage.json) into actor poses, props, lighting and a camera.
import { THREE, sat, ease, easeOut, back, mix, V, rr, text } from '../lib.js';
import { buildPlace } from './rooms.js';

const flashAt = (v, at = 0, len = 0.22, k = 0.9) => v >= at && v < at + len ? k * Math.pow(1 - (v - at) / len, 2) : 0;
const PRE = {
  wide: { d: 4.7, h: 0.55, ty: 1.15, fov: 40, dof: 0.12 }, medium: { d: 3.6, h: 0.05, ty: -0.2, fov: 36, dof: 0.3 },
  close: { d: 2.15, h: 0.02, ty: -0.02, fov: 34, dof: 0.75 }, extreme: { d: 1.8, h: 0.0, ty: 0.0, fov: 32, dof: 0.9 },
  low: { d: 3.2, h: -1.0, ty: 0.1, fov: 40, dof: 0.3 }, high: { d: 3.3, h: 1.9, ty: -0.45, fov: 38, dof: 0.3 },
  insert: { d: 1.7, h: 0.28, ty: 0.0, fov: 34, dof: 0.8 }, over: { d: 3.0, h: 0, ty: 0, fov: 38, dof: 0.35 }
};
function pill(g, s, x, y, k, color = '#ffb532') {
  if (k <= 0) return; g.save(); g.translate(x, y); const q = back(sat(k)); g.scale(q, q); g.font = '36px OS, HI'; const w = g.measureText(s).width + 56;
  rr(g, -w / 2, -36, w, 72, 36, 'rgba(18,14,30,.92)', color, 6); text(g, s, 0, 3, 36, '#fff'); g.restore();
}
function lines(g, t, k, color = '255,255,255') {
  if (k <= 0) return; g.save(); g.strokeStyle = `rgba(${color},${0.5 * k})`; g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const a = i * 2.39996 + Math.floor(t * 15) * 1.7, r = 430 + (i * 67) % 260, l = 90 + (i * 41) % 180; g.lineWidth = 2 + i % 4; g.beginPath(); g.moveTo(360 + Math.cos(a) * r, 640 + Math.sin(a) * r * 1.5); g.lineTo(360 + Math.cos(a) * (r + l), 640 + Math.sin(a) * (r + l) * 1.5); g.stroke(); }
  g.restore();
}
function card(g, o, v) {
  const k = sat(v / 0.25); g.save(); g.globalAlpha = k * (o.alpha ?? 0.92); g.fillStyle = o.bg || '#0d0a16'; g.fillRect(0, 0, 720, 1280); g.globalAlpha = k;
  const ls = String(o.text).split('|'); ls.forEach((l, i) => { let sz = o.size || 120; g.font = sz + 'px OS, HI'; while (g.measureText(l).width > 640) g.font = (sz -= 4) + 'px OS, HI'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#15101c'; g.lineWidth = 16; g.strokeText(l, 360, 560 + (i - (ls.length - 1) / 2) * (sz * 1.15)); g.fillStyle = o.color || '#ffd53e'; g.fillText(l, 360, 560 + (i - (ls.length - 1) / 2) * (sz * 1.15)); });
  g.restore();
}

export class Director {
  constructor(data) { this.data = data; this.cache = {}; }
  place(name) { return (this.cache[name] ||= buildPlace(name, this.data.places[name])); }
  head(P, s = 1) { return V(P.position.x, P.position.y + 1.5 * s, P.position.z); }
  run(shot, S, u, v, t, dur) {
    const D = this.data, fx = shot.fx || {}, people = {};
    S.curLight = shot.light || null; S.setLight(S.curLight || S.time);
    if (shot.clock) S.clock(shot.clock[0], shot.clock[1]);
    // pass 1: positions
    const where = {};
    for (const a of shot.actors || []) {
      let x = a.x ?? 0, z = a.z ?? 0, moving = false;
      if (a.to) { const f = a.from || [x, z], m = ease(sat(v / (a.moveDur || dur))); x = mix(f[0], a.to[0], m); z = mix(f[1], a.to[1], m); moving = m > 0.001 && m < 0.999; a._dx = a.to[0] - f[0]; a._dz = a.to[1] - f[1]; }
      where[a.id] = { x, z, moving };
    }
    // pass 2: pose
    for (const a of shot.actors || []) {
      const spec = D.cast[a.id] || {}, sz = (a.s || 1) * (spec.size || 1), p = where[a.id], P = S.who(a.id, a.id);
      let ry = 0; const f = a.face;
      if (typeof f === 'number') ry = f; else if (f === 'move' && a._dx != null) ry = Math.atan2(a._dx, a._dz); else if (typeof f === 'string' && f !== 'cam' && where[f]) ry = Math.atan2(where[f].x - p.x, where[f].z - p.z); else if (Array.isArray(f)) ry = Math.atan2(f[0] - p.x, f[1] - p.z);
      P.set(t, { x: p.x, y: a.y || 0, z: p.z, ry, s: sz, mood: a.mood || 'calm', lx: a.look ? a.look[0] : 0, ly: a.look ? a.look[1] : 0, pose: a.pose || 'rest', right: a.right, left: a.left,
        walk: a.walk ?? (p.moving ? 0.9 : 0), talk: a.talk, tilt: a.tilt, turn: a.turn, nod: a.nod, lean: a.lean, sit: a.sit, energy: a.energy, v, shot: a.talk ? 1 : 0, tear: a.tear == null ? undefined : a.tear * sat(v / 0.8), sweat: a.sweat, blush: a.blush, wink: a.wink, blink: a.blink });
      people[a.id] = P; P.userData.sz = sz;
    }
    // props and overlays in the world
    for (const g of Object.values(S.items)) g.visible = true;
    for (const o of shot.world || []) {
      if (o.type === 'num' && people[o.over]) S.over('n_' + o.over + (o.tag || ''), people[o.over], o.value, t, { h: o.h ?? 2.17 * (people[o.over].userData.sz || 1) + 0.1, k: o.k ?? 0.8, pop: sat((v - (o.at || 0)) * 4), color: o.color, dx: o.dx });
      if (o.type === 'torch' && people[o.by]) S.torch('t_' + o.by, people[o.by], o.side || 1, V(...o.aim), o.on ?? 0.8, o);
      if (o.type === 'item' && S.items[o.id]) S.items[o.id].visible = o.show !== false;
    }
    if (S.rain) S.rain(t, shot.wind ?? 0.12);
    // camera
    const c = shot.cam || { preset: 'medium' }, pr = PRE[c.preset] || PRE.medium;
    const focusPt = () => {
      const f = c.focus; const list = (shot.actors || []).map((a) => a.id);
      const one = (id) => people[id] ? this.head(people[id], people[id].userData.sz) : (S.centers[id] ? S.centers[id].clone() : null);
      if (Array.isArray(f)) return V(...f);
      if (f && f !== 'group') { const p = one(f); if (p) return p; }
      const pts = list.map(one).filter(Boolean); if (!pts.length) return V(0, 1.2, 0);
      const m = V(); pts.forEach((p) => m.add(p)); return m.multiplyScalar(1 / pts.length);
    };
    const F = focusPt(); const az0 = (c.az || 0) * Math.PI / 180; let d = (c.dist || (c.preset === 'insert' && S.sizes[c.focus] ? Math.max(pr.d, S.sizes[c.focus] * 3.6) : pr.d)) * (S.outdoor && c.preset === 'wide' ? 1.1 : 1), az = az0, h = c.h ?? pr.h, lat = 0;
    const e = mix(sat(u), ease(u), 0.65), mv = c.move || 'push';
    if (mv === 'push') d *= mix(1.0, 0.86, e); else if (mv === 'pull') d *= mix(0.88, 1.06, e); else if (mv === 'orbit') az += (c.sign || 1) * 0.26 * (e - 0.5); else if (mv === 'drift') lat = (c.sign || 1) * 0.35 * (e - 0.5); else if (mv === 'rise') h += 0.5 * e;
    let pos, tgt;
    if (c.preset === 'over' && shot.actors && shot.actors.length > 1) {
      const A = people[c.focus] || people[shot.actors[0].id], B = shot.actors.map((a) => people[a.id]).find((q) => q !== A);
      const a = this.head(A, A.userData.sz), b = this.head(B, B.userData.sz), dir = b.clone().sub(a); dir.y = 0; dir.normalize();
      pos = a.clone().addScaledVector(dir, -mix(2.3, 2.0, e)).add(V(-dir.z * 0.45, 0.1, dir.x * 0.45)); tgt = b.clone().add(V(0, -0.1, 0)); tgt.x += lat;
    } else {
      const ty = c.preset === 'wide' ? pr.ty : F.y + pr.ty;
      pos = V(F.x + Math.sin(az) * d + lat, c.preset === 'wide' ? 1.55 + (c.h ?? 0) : F.y + h, F.z + Math.cos(az) * d); tgt = V(F.x + lat * 0.5, ty, F.z);
      if (c.preset === 'high') pos.z += 0.3;
    }
    if (!S.outdoor) { pos.x = Math.max(-3.05, Math.min(3.05, pos.x)); pos.z = Math.min(pos.z, 6.3); } else pos.z = Math.min(pos.z, 9);
    const o = { pos: [pos.x, pos.y, pos.z], tgt: [tgt.x, tgt.y, tgt.z], fov: c.fov || pr.fov, dof: c.dof ?? pr.dof, focusAt: [F.x, F.y, F.z], exp: fx.exp, warm: fx.warm, vig: fx.vig, sh: fx.sh, capY: fx.capY };
    if (c.preset === 'wide' && S.outdoor) o.focusAt = null;
    if (fx.roll) { const r = fx.roll * (c.rollMove ? e : 1); o.up = [Math.sin(r), Math.cos(r), 0]; }
    if (fx.flash) o.flash = flashAt(v, fx.flash[0], fx.flash[1], fx.flash[2]);
    if (fx.shake) o.shake = v >= (fx.shakeAt || 0) ? fx.shake : 0;
    if (fx.zoom) o.zoom = 0.5 * flashAt(v, fx.zoomAt || 0, 0.3, fx.zoom);
    if (fx.whip) o.whipIn = v;
    if (fx.fadeIn) o.fadeIn = v;
    if (fx.fadeOut) o.fade = sat((v - (dur - fx.fadeOut)) / fx.fadeOut);
    if (fx.blur) o.blur = fx.blur;
    if (shot.over && shot.over.length) o.over = (g) => { for (const q of shot.over) { if (q.type === 'pill') pill(g, q.text, q.x ?? 360, q.y ?? 190, (v - (q.at || 0)) * 5, q.color); else if (q.type === 'lines') lines(g, t, sat((v - (q.at || 0)) * 6), q.color); else if (q.type === 'card') card(g, q, v - (q.at || 0)); } };
    return o;
  }
}
