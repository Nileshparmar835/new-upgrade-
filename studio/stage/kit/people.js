import { THREE, INK, canvas, mesh, std, toon, outline, outlineMat, stick, group, V, blob, rng, box, cyl, ball, sat } from '../lib.js';

const R = 0.35, HY = 1.52;
export const CAST = {};
const shadeOf = (hex, k = 0.62) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
/** Register a character from film.json cast entry. Every field is optional. */
export function defineCast(id, s = {}) {
  const coat = s.coat || '#d9503c';
  CAST[id] = { id, coat, shade: s.shade || shadeOf(coat), hair: s.hair || '#2b2233', accent: s.accent || '#ffe9a8', skin: s.skin || '#ece6dc',
    hairStyle: s.hairStyle || 'short', pattern: s.pattern || 'buttons', headScale: s.headScale || 1, blush: !!s.blush, freckles: !!s.freckles,
    glasses: !!s.glasses, elder: !!s.elder, lashes: !!s.lashes, eyeScale: s.eyeScale || 1, brow: s.brow || 11, accessory: s.accessory || 'none', size: s.size || 1 };
  return CAST[id];
}

function shell(radius, thetaMax, o = {}) {
  const A = 144, T = 24, pos = [], nor = [], idx = [], edge = [];
  for (let i = 0; i <= A; i++) {
    const a = -Math.PI + 2 * Math.PI * i / A, tm = thetaMax(a);
    for (let j = 0; j <= T; j++) {
      const th = tm * j / T, r = radius * (1 + (o.flare || 0) * Math.max(0, th - 1.55));
      const x = Math.sin(th) * Math.sin(a), y = Math.cos(th), z = Math.sin(th) * Math.cos(a);
      pos.push(x * r, y * r, z * r); nor.push(x, y, z);
      if (j === T) edge.push(V(x * r, y * r, z * r));
    }
  }
  for (let i = 0; i < A; i++) for (let j = 0; j < T; j++) { const p = i * (T + 1) + j, q = p + T + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2)); g.setIndex(idx);
  edge.pop();
  return { g, edge };
}
function hairShell(head, color, thetaMax, o = {}) {
  const { g, edge } = shell(o.r || R * 1.075, thetaMax, o);
  const m = mesh(g, toon(color, { side: THREE.DoubleSide, lift: 0.14 }), head); outline(m, 0.016);
  const c = new THREE.CatmullRomCurve3(edge, true, 'catmullrom', 0.1);
  mesh(new THREE.TubeGeometry(c, 420, 0.010, 6, true), outlineMat(0), head, 0, 0, 0, false).material = new THREE.MeshBasicMaterial({ color: INK });
  return m;
}
const d2r = (d) => d * Math.PI / 180;
const fringe = (top, jag, period, side, back, lean = 0) => (a) => {
  const x = Math.abs(a) * 180 / Math.PI;
  if (x < 58) { const q = ((a * 180 / Math.PI + 200) % period) / period; return d2r(top + q * jag + a * lean * 10); }
  if (x < 80) return d2r(top + 12 + (x - 58) / 22 * (side - top - 12));
  if (x < 120) return d2r(side);
  return d2r(back + ((x % 15) / 15) * 7);
};

function drawFace(g, o, sp) {
  const W = 600, H = 520, cx = 300; g.clearRect(0, 0, W, H);
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = INK;
  const m = o.mood || 'calm', lx = (o.lx || 0) * 16, ly = (o.ly || 0) * 12, ey = 268;
  const line = (pts, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 3) g.quadraticCurveTo(...pts[1], ...pts[2]); else for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); };
  const el = (x, y, a, b, fill, lw) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } g.fillStyle = INK; };
  if (o.blush ?? sp.blush) { g.globalAlpha = 0.55; for (const s of [-1, 1]) el(cx + s * 136, 322, 30, 17, '#ff9d9a'); g.globalAlpha = 1; }
  for (const s of [-1, 1]) {
    const x = cx + s * 78;
    const blink = o.blink || (m === 'laugh');
    if (m === 'disgust' && !o.blink) { line([[x - s * 25, ey - 18], [x + s * 18, ey], [x - s * 25, ey + 16]], 11); }
    else if (blink || (o.wink && s === 1)) { line([[x - 27, ey + 6], [x, ey - 20], [x + 27, ey + 6]], 11); }
    else if (m === 'surprise' || m === 'panic') { el(x, ey, 36, 40, '#fff', 8); el(x + lx * 0.7, ey + ly * 0.7, m === 'panic' ? 10 : 15, m === 'panic' ? 12 : 18, INK); el(x + lx * .7 - 4, ey + ly * .7 - 6, 4, 4, '#fff'); }
    else if (m === 'smug' || m === 'deadpan' || m === 'evil') {
      g.save(); g.beginPath(); g.rect(x - 60, ey - (m === 'evil' ? 4 + s * 0 : 2) , 120, 70); g.clip(); el(x + lx, ey + ly * 0.4, 21, 24, INK); g.restore();
      const tilt = m === 'evil' ? 9 : 0; line([[x - 30, ey - 3 - s * -tilt * -1], [x + 30, ey - 3 + s * -tilt * -1]], 10);
      if (m !== 'deadpan') el(x + lx - 5, ey + 7, 4, 4, '#fff');
    } else { const k = sp.eyeScale; el(x + lx, ey + ly, 20 * k, 27 * k, INK); el(x + lx - 6, ey + ly - 9, 6.5 * k, 7 * k, '#fff'); if (sp.lashes) line([[x + s * 18 + lx, ey - 15 + ly], [x + s * 34 + lx, ey - 27 + ly]], 7); }
    // brows: inner end offset, outer end offset, lift
    const B = { calm: [0, 0, 0], smile: [-4, 0, -6], grin: [-4, 2, -8], laugh: [-6, 0, -10], surprise: [-4, 0, -34], panic: [-22, 4, -24], disgust: [14, -8, -4], smug: [6, -10, -2], deadpan: [4, 4, 10], frown: [-16, 6, -6], angry: [20, -12, 0], sad: [-24, 12, -6], evil: [22, -18, -2], think: [0, 0, -4] }[m] || [0, 0, 0];
    const lift = B[2] + (m === 'think' && s === 1 ? -20 : 0);
    line([[x - s * 30, ey - 54 + B[0] + lift], [x, ey - 66 + (B[0] + B[1]) / 2 + lift], [x + s * 32, ey - 54 + B[1] + lift]], sp.brow);
  }
  const my = 356;
  const open = (w, h, teeth) => { g.beginPath(); g.moveTo(cx - w, my - 8); g.quadraticCurveTo(cx, my + 2, cx + w, my - 8); g.quadraticCurveTo(cx + w * 0.7, my + h, cx, my + h); g.quadraticCurveTo(cx - w * 0.7, my + h, cx - w, my - 8); g.closePath(); g.fillStyle = '#6c1f31'; g.fill(); g.save(); g.clip(); if (teeth) { g.fillStyle = '#fff'; g.fillRect(cx - w, my - 14, w * 2, 22); } el(cx, my + h, w * 0.62, h * 0.42, '#ef7078'); g.restore(); g.lineWidth = 9; g.stroke(); g.fillStyle = INK; };
  if (o.talk > 0.06) open(30 + o.talk * 10, 12 + o.talk * 42, false);
  else if (m === 'grin') open(66, 52, true);
  else if (m === 'laugh') open(58, 64, true);
  else if (m === 'evil') { g.beginPath(); g.moveTo(cx - 104, my - 34); g.quadraticCurveTo(cx, my + 8, cx + 104, my - 34); g.quadraticCurveTo(cx + 64, my + 48, cx, my + 50); g.quadraticCurveTo(cx - 64, my + 48, cx - 104, my - 34); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 9; g.stroke(); line([[cx - 76, my + 4], [cx, my + 24], [cx + 76, my + 4]], 4); for (const d of [-42, 0, 42]) line([[cx + d, my - 8], [cx + d, my + 42]], 3); }
  else if (m === 'surprise') { el(cx, my + 12, 24, 31, '#6c1f31', 9); }
  else if (m === 'panic') { g.beginPath(); g.moveTo(cx - 48, my + 20); for (let i = 1; i <= 6; i++) g.lineTo(cx - 48 + i * 16, my + (i % 2 ? 0 : 20)); g.lineWidth = 9; g.stroke(); }
  else if (m === 'disgust') line([[cx - 46, my + 16], [cx - 14, my - 10], [cx + 8, my + 12], [cx + 46, my - 4]], 10);
  else if (m === 'smile') line([[cx - 40, my - 4], [cx, my + 28], [cx + 40, my - 4]], 10);
  else if (m === 'smug') line([[cx - 34, my + 8], [cx + 8, my + 22], [cx + 46, my - 10]], 10);
  else if (m === 'frown' || m === 'angry' || m === 'sad') line([[cx - 34, my + 18], [cx, my - 6], [cx + 34, my + 18]], 10);
  else if (m === 'deadpan') line([[cx - 30, my + 6], [cx + 30, my + 6]], 10);
  else if (m === 'think') line([[cx + 4, my + 8], [cx + 26, my], [cx + 46, my + 8]], 10);
  else line([[cx - 22, my + 2], [cx, my + 12], [cx + 22, my + 2]], 10);
  if (sp.freckles) { g.fillStyle = 'rgba(176,92,52,.75)'; for (const s of [-1, 1]) for (const [x, y] of [[112, 308], [138, 322], [166, 306]]) el(cx + s * x, y, 6, 6, 'rgba(176,92,52,.75)'); }
  if (sp.elder) { g.globalAlpha = 0.55; for (const s of [-1, 1]) { line([[cx + s * 52, 346], [cx + s * 72, 366], [cx + s * 66, 390]], 5); line([[cx + s * 126, 262], [cx + s * 146, 254]], 5); } g.globalAlpha = 1; for (const s of [-1, 1]) { g.lineWidth = 9; g.strokeStyle = '#7a4a2a'; g.beginPath(); g.arc(cx + s * 80, ey, 58, 0, 7); g.stroke(); } line([[cx - 22, ey - 6], [cx, ey - 16], [cx + 22, ey - 6]], 7); g.strokeStyle = INK; }
  if (o.tear) { for (const s of [-1, 1]) { const x = cx + s * 98, y = 306 + 24 * o.tear; g.fillStyle = '#8fd6ff'; g.beginPath(); g.moveTo(x, y - 24); g.quadraticCurveTo(x + 18, y + 6, x, y + 12); g.quadraticCurveTo(x - 18, y + 6, x, y - 24); g.fill(); g.lineWidth = 5; g.stroke(); g.fillStyle = INK; } }
  if (o.sweat) { const x = cx + 176, y = 140 + 50 * o.sweat; g.fillStyle = '#bde8ff'; g.beginPath(); g.moveTo(x, y - 44); g.quadraticCurveTo(x + 30, y + 10, x, y + 20); g.quadraticCurveTo(x - 30, y + 10, x, y - 44); g.fill(); g.lineWidth = 7; g.stroke(); g.fillStyle = INK; }
  if (sp.glasses) { g.lineWidth = 9; g.strokeStyle = '#3a2a22'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 80, ey, 58, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(cx - 22, ey - 6); g.quadraticCurveTo(cx, ey - 16, cx + 22, ey - 6); g.stroke(); g.strokeStyle = INK; }
}

function coatTex(c) {
  const t = new THREE.CanvasTexture(canvas(1024, 512, (g, W, H) => {
    const cx = 512; g.fillStyle = c.coat; g.fillRect(0, 0, W, H);
    g.strokeStyle = c.shade; g.lineWidth = 7; g.lineCap = 'round';
    const L = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    const dot = (x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); };
    for (const x of [150, 874, 8, 1016]) L(x, 60, x, 470);
    L(cx, 60, cx, 500);
    const p = c.pattern;
    if (p === 'hoodie') {
      g.strokeStyle = INK; g.lineWidth = 5; L(cx - 74, 58, cx - 34, 140, cx, 152, cx + 34, 140, cx + 74, 58);
      g.strokeStyle = c.accent; g.lineWidth = 9; L(cx - 22, 148, cx - 30, 275); L(cx + 22, 148, cx + 30, 250); dot(cx - 30, 282, 9, c.accent); dot(cx + 30, 258, 9, c.accent);
      g.strokeStyle = INK; g.lineWidth = 6; L(cx - 110, 410, cx - 80, 310, cx + 80, 310, cx + 110, 410); g.fillStyle = c.shade; g.fillRect(0, 430, W, 34);
    } else if (p === 'stars') {
      const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = c.accent; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); };
      for (let i = 0; i < 40; i++) { const x = (i * 197) % W, y = 90 + (i * 89) % 380; if (Math.abs(x - cx) > 60) star(x, y, 20); }
      g.strokeStyle = INK; g.lineWidth = 5; L(cx - 70, 55, cx - 28, 130, cx, 110, cx + 28, 130, cx + 70, 55); for (const y of [200, 280, 360]) dot(cx, y, 15, '#fff');
    } else if (p === 'cardigan') {
      g.fillStyle = '#f4efe4'; g.beginPath(); g.moveTo(cx - 60, 40); g.lineTo(cx + 60, 40); g.lineTo(cx, 230); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; L(cx - 60, 45, cx, 230, cx + 60, 45);
      for (const y of [270, 340, 410]) dot(cx, y, 13, c.accent); g.strokeStyle = c.shade; g.lineWidth = 6; for (let x = 20; x < W; x += 46) if (Math.abs(x - cx) > 80) L(x, 90, x, 470);
    } else if (p === 'suit') {
      g.fillStyle = '#f4efe4'; g.beginPath(); g.moveTo(cx - 55, 40); g.lineTo(cx + 55, 40); g.lineTo(cx, 200); g.fill(); g.fillStyle = c.accent; g.beginPath(); g.moveTo(cx - 14, 66); g.lineTo(cx + 14, 66); g.lineTo(cx + 24, 170); g.lineTo(cx, 196); g.lineTo(cx - 24, 170); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; L(cx - 55, 45, cx, 230, cx + 55, 45);
    } else if (p === 'stripes') {
      g.fillStyle = c.shade; for (let y = 60; y < 470; y += 56) g.fillRect(0, y, W, 24);
      g.strokeStyle = INK; g.lineWidth = 5; L(cx - 60, 50, cx, 105, cx + 60, 50);
    } else if (p === 'scarf') {
      g.fillStyle = c.accent; g.fillRect(0, 40, W, 70); g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(0, 40, W, 70); for (let x = 20; x < W; x += 60) L(x, 110, x, 150);
      g.fillStyle = c.accent; g.fillRect(cx - 20, 110, 60, 190); g.strokeRect(cx - 20, 110, 60, 190); dot(cx, 360, 13, c.accent); dot(cx, 420, 13, c.accent);
    } else if (p === 'apron') {
      g.fillStyle = '#f7efdc'; g.beginPath(); g.moveTo(cx - 150, 150); g.lineTo(cx + 150, 150); g.lineTo(cx + 190, 500); g.lineTo(cx - 190, 500); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; L(cx - 150, 150, cx - 190, 500); L(cx + 150, 150, cx + 190, 500);
      g.fillStyle = c.accent; g.fillRect(cx - 70, 300, 140, 90); g.strokeRect(cx - 70, 300, 140, 90); L(cx - 70, 70, cx - 150, 150); L(cx + 70, 70, cx + 150, 150);
    } else if (p === 'overalls') {
      g.fillStyle = c.accent; g.fillRect(cx - 190, 220, 380, 280); g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(cx - 190, 220, 380, 280); L(cx - 120, 220, cx - 120, 60); L(cx + 120, 220, cx + 120, 60); dot(cx - 120, 235, 13, '#fff'); dot(cx + 120, 235, 13, '#fff'); g.strokeRect(cx - 60, 330, 120, 80);
    } else if (p === 'raincoat') {
      g.strokeStyle = INK; g.lineWidth = 5; L(cx, 60, cx, 500); for (const y of [170, 250, 330]) dot(cx + 26, y, 12, c.accent); g.fillStyle = c.accent; g.fillRect(0, 372, W, 24); L(cx - 60, 50, cx, 105, cx + 60, 50);
    } else {
      g.strokeStyle = INK; g.lineWidth = 5; L(cx, 60, cx, 500); for (const y of [170, 250, 330]) dot(cx + 26, y, 12, c.accent); L(cx - 60, 50, cx, 105, cx + 60, 50);
    }
  }));
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const MOODM = { laugh: { shake: 1, lean: -0.1, tilt: 0.06 }, grin: { lean: -0.03 }, smug: { lean: -0.06, tilt: 0.08 }, panic: { trem: 1, lean: -0.05 }, fear: { trem: 0.8 }, sad: { lean: 0.12, nod: 0.16 }, surprise: { lean: -0.08 }, think: { tilt: -0.08, nod: 0.05 }, angry: { trem: 0.4, lean: 0.06 }, evil: { lean: 0.05, tilt: 0.06 } };
const POSE = {
  rest: [[0.33, 0.86, 0.02], [0.36, 0.64, 0.07]],
  wave: [[0.43, 1.12, 0.05], [0.55, 1.45, 0.12]],
  point: [[0.40, 0.98, 0.14], [0.64, 1.08, 0.30]],
  hold: [[0.35, 0.84, 0.16], [0.15, 0.90, 0.40]],
  phone: [[0.36, 0.86, 0.18], [0.17, 1.10, 0.42]],
  chin: [[0.34, 0.86, 0.24], [0.12, 1.17, 0.37]],
  cheer: [[0.47, 1.24, 0.02], [0.52, 1.66, 0.08]],
  fear: [[0.40, 0.96, 0.16], [0.36, 1.26, 0.34]],
  press: [[0.38, 1.00, 0.18], [0.44, 1.14, 0.50]],
  shrug: [[0.38, 0.88, 0.06], [0.62, 1.04, 0.14]],
  nose: [[0.38, 0.98, 0.26], [0.07, 1.42, 0.42]],
  hips: [[0.42, 0.86, 0.0], [0.24, 0.76, 0.14]],
  glass: [[0.34, 1.02, 0.18], [0.33, 1.36, 0.46]],
  clap: [[0.34, 0.88, 0.20], [0.05, 1.04, 0.40]],
  eyes: [[0.40, 1.10, 0.34], [0.13, 1.50, 0.46]],
  torch: [[0.35, 0.88, 0.18], [0.22, 0.98, 0.50]],
  hug: [[0.36, 1.02, 0.24], [-0.06, 1.0, 0.46]],
  head: [[0.46, 1.18, 0.14], [0.30, 1.62, 0.30]],
  reach: [[0.34, 1.10, 0.26], [0.20, 1.32, 0.60]]
};

export class Person extends THREE.Group {
  constructor(who, parent, castId) {
    super(); this.who = who; const c = CAST[castId || who]; if (!c) throw new Error('unknown cast ' + (castId || who)); this.spec = c; if (parent) parent.add(this);
    this.shadowBlob = blob(this, 0, 0.02, 0.42, 0.5);
    this.upper = group(this);
    const black = new THREE.MeshBasicMaterial({ color: '#17131e' });
    const limb = () => { const m = mesh(new THREE.CylinderGeometry(0.024, 0.024, 1, 10), black, this); return m; };
    const joint = (r) => mesh(new THREE.SphereGeometry(r, 14, 10), black, this);
    this.legs = [-1, 1].map(s => ({ s, a: limb(), b: limb(), k: joint(0.024), f: joint(0.05) }));
    for (const l of this.legs) l.f.scale.set(1.35, 0.72, 1.9);
    this.arms = [-1, 1].map(s => { const o = { s, a: limb(), b: limb(), e: joint(0.024), h: joint(0.047) }; return o; });
    const prof = [[0.001, 0.50], [0.12, 0.51], [0.21, 0.555], [0.262, 0.66], [0.272, 0.80], [0.252, 0.95], [0.21, 1.07], [0.15, 1.16], [0.08, 1.21], [0.001, 1.225]];
    const pts = new THREE.SplineCurve(prof.map(p => new THREE.Vector2(...p))).getPoints(48).map(p => new THREE.Vector2(Math.max(0.001, p.x), p.y));
    this.body = mesh(new THREE.LatheGeometry(pts, 56, -Math.PI, Math.PI * 2), toon('#ffffff', { map: coatTex(c), lift: 0.12 }), this.upper); outline(this.body, 0.017);
    this.head = group(this.upper, 0, HY, 0);
    const skull = mesh(new THREE.SphereGeometry(R, 64, 48), toon(c.skin, { lift: 0.06 }), this.head); outline(skull, 0.018);
    this.faceCanvas = canvas(600, 520); this.faceTex = new THREE.CanvasTexture(this.faceCanvas); this.faceTex.colorSpace = THREE.SRGBColorSpace; this.faceTex.anisotropy = 8;
    const fm = new THREE.MeshToonMaterial({ map: this.faceTex, transparent: true, depthWrite: false }); fm.emissive = new THREE.Color('#ffffff'); fm.emissiveMap = this.faceTex; fm.emissiveIntensity = 0.12;
    const a = d2r(75); mesh(new THREE.SphereGeometry(R * 1.006, 64, 48, Math.PI / 2 - a, 2 * a, d2r(25), d2r(130)), fm, this.head, 0, 0, 0, false);
    const tuft = (x, y, z, len, rad, rx, rz) => { const m = mesh(new THREE.ConeGeometry(rad, len, 12), toon(c.hair, { lift: 0.14 }), this.head, x, y, z); m.rotation.set(rx, 0, rz); outline(m, 0.012); return m; };
    const hs = c.hairStyle, hb = (top, jag, per, side, back, lean, o) => hairShell(this.head, c.hair, fringe(top, jag, per, side, back, lean), o);
    if (hs === 'fringe') {
      hb(40, 17, 31, 97, 118, 1.2, { flare: 0.05 });
      tuft(0.06, 0.385, 0.05, 0.2, 0.09, 0.25, -0.55); tuft(-0.12, 0.37, 0.0, 0.17, 0.085, 0.05, 0.7); tuft(0.2, 0.31, -0.06, 0.16, 0.08, -0.2, -1.0); tuft(-0.02, 0.37, -0.16, 0.18, 0.09, -0.7, 0.15);
    } else if (hs === 'spiky') {
      hb(50, 10, 19, 92, 112, -0.6, { flare: 0.04 });
      tuft(0.04, 0.415, 0.03, 0.22, 0.075, 0.1, -0.7); tuft(0.13, 0.38, 0.0, 0.16, 0.06, 0.1, -1.35); tuft(-0.07, 0.405, 0.02, 0.13, 0.06, 0.1, 0.35);
    } else if (hs === 'bun' || hs === 'curly') {
      hb(44, 6, 23, 104, 120, 0, {});
      const r = rng(5); for (let i = 0; i < 40; i++) { const th = 0.15 + r() * 1.5, a = r() * 6.28; if (th > 0.65 && Math.cos(a) > 0.2) continue; const m = ball(this.head, 0.07 + r() * 0.03, toon(c.hair, { lift: 0.1 }), Math.sin(th) * Math.sin(a) * R * 1.07, Math.cos(th) * R * 1.07, Math.sin(th) * Math.cos(a) * R * 1.07); outline(m, 0.012); }
      if (hs === 'bun') { const bun = ball(this.head, 0.13, toon(c.hair, { lift: 0.1 }), 0, 0.4, -0.14); outline(bun, 0.015); }
    } else if (hs === 'neat') {
      hb(36, 5, 60, 82, 106, 2.0, {});
    } else if (hs === 'hood') {
      hairShell(this.head, c.coat, fringe(34, 0, 27, 128, 134), { flare: 0.02, r: R * 1.13 });
    } else if (hs === 'long') {
      hb(42, 9, 27, 120, 108, 0, { flare: 0.18 });
    } else if (hs === 'bald') {
      /* none */
    } else { // short, cap, ponytail
      hb(42, 9, 27, 90, 108, 0, { flare: 0.02 });
      if (hs === 'cap') { const cap = cyl(this.head, 0.23, 0.31, 0.15, toon(c.shade), 0, 0.29, 0, 40); outline(cap, 0.015); ball(this.head, 0.06, toon(c.accent), 0, 0.4, 0); }
      if (hs === 'ponytail') { const b = ball(this.head, 0.15, toon(c.hair, { lift: 0.14 }), 0, 0.3, -0.27); outline(b, 0.015); }
    }
    if (c.accessory === 'headphones') {
      const band = mesh(new THREE.TorusGeometry(0.19, 0.027, 12, 48, Math.PI * 1.35), toon('#2c2c38'), this.upper, 0, 1.17, -0.01); band.rotation.set(Math.PI / 2 + 0.12, 0, -Math.PI * 0.175 + Math.PI); outline(band, 0.012);
      for (const sg of [-1, 1]) { const cup = mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.055, 24), toon('#34d1c4', { lift: 0.2 }), this.upper, sg * 0.165, 1.12, 0.13); cup.rotation.set(Math.PI / 2 - 0.25, 0, -sg * 0.45); outline(cup, 0.012); }
    }
    if (c.headScale !== 1) this.head.scale.setScalar(c.headScale);

    this.faceKey = '';
    this.scale.setScalar(1);
  }
  face(o) {
    const k = JSON.stringify([o.mood, Math.round((o.lx || 0) * 20), Math.round((o.ly || 0) * 20), !!o.blink, Math.round((o.talk || 0) * 8), !!o.wink, o.blush, Math.round((o.tear || 0) * 10), Math.round((o.sweat || 0) * 10)]);
    if (k === this.faceKey) return; this.faceKey = k; drawFace(this.faceCanvas.getContext('2d'), { ...o, talk: Math.round((o.talk || 0) * 8) / 8 }, this.spec); this.faceTex.needsUpdate = true;
  }
  /** t seconds; o: x,y,z,ry,s,mood,look,pose,right,left,walk,talk,tilt,turn,blink,lean,sit */
  set(t, o = {}) {
    this.visible = true;
    const w = o.walk || 0, ph = t * 11, seed = this.who.length;
    // ---- life layer: every character always moves with the words, the mood and the energy of the beat (no stiff stick figures)
    const e = o.energy ?? 1, talking = o.talk ? 1 : 0, v = o.v ?? 9, mm = MOODM[o.mood || 'calm'] || {};
    const act = talking ? 1 : 0.4 + 0.15 * e;                                   // narrated characters still act out the story
    const emph = act * (0.5 + 0.5 * Math.sin(t * 5.4 + seed)) * (0.6 + 0.4 * Math.sin(t * 1.7 + seed * 2)); // slow pulses that follow speech rhythm
    const shk = mm.shake ? Math.abs(Math.sin(t * 17 + seed)) : 0, trem = mm.trem ? Math.sin(t * 43 + seed) : 0;
    const pop = (0.012 + 0.012 * e) * Math.exp(-v * 7) * Math.sin(v * 26);   // squash and stretch when a shot begins
    this.position.set((o.x || 0) + trem * 0.006 * (mm.trem || 0) + Math.sin(t * 0.8 + seed) * 0.012 * (1 + e * 0.3) * (w ? 0 : 1), o.y || 0, o.z || 0); this.rotation.set(0, (o.ry || 0) + Math.sin(t * 0.7 + seed) * 0.03 * (w ? 0 : 1), 0);
    const sc = o.s || 1; this.scale.set(sc * (1 - pop * 0.5), sc * (1 + pop), sc * (1 - pop * 0.5));
    const bob = Math.sin(t * 3.1 + seed) * 0.008 + w * Math.abs(Math.sin(ph)) * 0.045 + shk * 0.03 + emph * 0.012 * e;
    const sit = o.sit ? 0.2 : 0;
    this.upper.position.y = bob - sit; this.upper.position.x = w ? 0 : Math.sin(t * 0.8 + seed) * 0.02 * (1 + e * 0.3);
    this.upper.rotation.set((o.lean || 0) + (mm.lean || 0) + emph * 0.035 * e + Math.sin(t * 0.9 + seed) * 0.01, 0, w * Math.sin(ph) * 0.03 + Math.sin(t * 1.1 + seed) * 0.012 * (1 + e * 0.3) + (mm.tilt || 0) * 0.4 + shk * Math.sin(t * 17) * 0.05 + trem * 0.012 * (mm.trem || 0));
    this.head.rotation.set((o.nod || 0) + (mm.nod || 0) + emph * 0.07 * e - shk * 0.08, (o.turn || 0) + Math.sin(t * 1.3 + seed) * 0.025 + Math.sin(t * 0.6 + seed) * 0.05 * (1 - 0.5 * talking), (o.tilt || 0) + (mm.tilt || 0) + Math.sin(t * 2.2 + seed) * 0.018 + Math.sin(t * 1.6 + seed) * 0.02 * act);
    const talk = o.talk ? Math.max(0, 0.45 + 0.55 * Math.sin(t * 24) * Math.sin(t * 7.3)) : 0;
    const blink = o.blink ?? (((t + seed * 0.43) % 2.9) < 0.1);
    this.face({ mood: o.mood, lx: o.lx, ly: o.ly, talk, blink: blink && !['surprise', 'panic', 'evil'].includes(o.mood), wink: o.wink, blush: o.blush, tear: o.tear, sweat: o.sweat });
    for (const l of this.legs) {
      const sw = Math.sin(ph + (l.s > 0 ? Math.PI : 0)) * w, lift = Math.max(0, Math.cos(ph + (l.s > 0 ? Math.PI : 0))) * w * 0.12;
      const hip = V(l.s * 0.1, 0.58 + bob - sit, 0), foot = V(l.s * 0.125, 0.04 + lift, sw * 0.22);
      let knee = V().addVectors(hip, foot).multiplyScalar(0.5); knee.z += 0.012 + lift * 0.8; knee.x += l.s * 0.006;
      if (o.sit) { knee = V(l.s * 0.14, 0.42, 0.34); foot.set(l.s * 0.15, 0.06, 0.38); }
      stick(l.a, hip, knee); stick(l.b, knee, foot); l.k.position.copy(knee); l.f.position.copy(foot); l.f.position.z += 0.04;
    }
    for (const a of this.arms) {
      const spec = (a.s > 0 ? o.right : o.left) ?? o.pose ?? 'rest';
      const P = typeof spec === 'string' ? POSE[spec] : spec;
      const sw = w * Math.sin(ph + (a.s > 0 ? 0 : Math.PI)) * 0.16;
      const wig = spec === 'wave' ? Math.sin(t * 13) * 0.1 : spec === 'clap' ? Math.abs(Math.sin(t * 14)) * 0.13 : spec === 'cheer' ? Math.sin(t * 12 + a.s) * 0.05 : Math.sin(t * 3.7 + a.s) * 0.008;
      const sh = V(a.s * 0.19, 1.07 + bob - sit, 0.02), el = V(a.s * P[0][0], P[0][1] + bob - sit, P[0][2] + sw * 0.4);
      const hd = V(a.s * (P[1][0] + (spec === 'wave' || spec === 'clap' ? wig : 0)), P[1][1] + bob - sit + (spec === 'wave' || spec === 'clap' ? 0 : wig), P[1][2] + sw);
      if (spec === 'rest' || spec === 'hold') { const k = emph * (0.5 + 0.25 * e) * (talking ? 1 : 0.6); hd.y += 0.2 * k; hd.x += a.s * 0.03 * k * Math.sin(t * 3.1); hd.z += 0.12 * k; el.y += 0.1 * k; el.z += 0.04 * k; }
      if (mm.trem) { hd.x += trem * 0.012 * (mm.trem || 0); hd.y += Math.sin(t * 37 + a.s) * 0.008 * (mm.trem || 0); }
      if (mm.shake) { hd.y += shk * 0.05; el.y += shk * 0.03; }
      stick(a.a, sh, el); stick(a.b, el, hd); a.e.position.copy(el); a.h.position.copy(hd); a.h.scale.setScalar(1); a.a.scale.x = a.a.scale.z = a.b.scale.x = a.b.scale.z = 1;
    }
    return this;
  }
  hand(side = 1) { return this.arms[side > 0 ? 1 : 0].h.position; }
}