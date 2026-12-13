// Per-video world generator. A place with  "world": {...}  gets its own sky, far hills/skyline, ground detail and scattered props,
// so every video can have a different world built from its script (see docs/WorldDesign.md).
import { THREE, tex, rng, std, mesh, plane, group, V } from '../lib.js';

const TAU = Math.PI * 2;
// silhouette profiles: x in [0,1) wraps around the horizon, return height 0..1
const PROFILES = {
  hills: (r) => { const a = [1 + (r() * 3 | 0), 3 + (r() * 3 | 0), 7 + (r() * 4 | 0)], p = [r() * 7, r() * 7, r() * 7]; return (x) => 0.45 + 0.28 * Math.sin(TAU * (a[0] * x) + p[0]) + 0.14 * Math.sin(TAU * (a[1] * x) + p[1]) + 0.06 * Math.sin(TAU * (a[2] * x) + p[2]); },
  mountains: (r) => { const p = [r() * 7, r() * 7, r() * 7]; return (x) => 0.35 + 0.5 * Math.pow(Math.abs(Math.sin(TAU * 2 * x + p[0])), 0.7) * (0.6 + 0.4 * Math.abs(Math.sin(TAU * 3 * x + p[1]))) + 0.12 * Math.abs(Math.sin(TAU * 9 * x + p[2])); },
  dunes: (r) => { const p = [r() * 7, r() * 7]; return (x) => 0.3 + 0.25 * Math.sin(TAU * 3 * x + p[0]) + 0.1 * Math.sin(TAU * 5 * x + p[1]); },
  sea: () => (x) => 0.12 + 0.015 * Math.sin(TAU * 40 * x),
  forest: (r) => { const p = [r() * 7, r() * 7]; return (x) => 0.35 + 0.1 * Math.sin(TAU * 2 * x + p[0]) + 0.09 * Math.abs(Math.sin(TAU * 36 * x + p[1])) + 0.05 * Math.sin(TAU * 61 * x); },
};
function blocks(r, kind) { // skyline: buildings, or an Indian town with domes and spires
  const N = 46, w = 1 / N, hs = Array.from({ length: N }, () => 0.15 + r() * (kind === 'town' ? 0.3 : 0.7)), tp = Array.from({ length: N }, () => r());
  return { N, w, hs, tp };
}
function ring(cfg, i, n, skyBottom) {
  const r = rng((cfg.seed || 7) * 31 + i * 17), W = 2048, H = 512, k = i / Math.max(1, n - 1); // k: 0 far .. 1 near
  const col = (cfg.colors && cfg.colors[i]) || new THREE.Color(skyBottom).lerp(new THREE.Color(cfg.far || '#2a3a50'), 0.35 + 0.55 * k).getStyle();
  const style = cfg.backdrop || 'hills'; const prof = (PROFILES[style] || PROFILES.hills)(r);
  const bl = (style === 'skyline' || style === 'town') ? blocks(r, style) : null, hMax = style === 'mountains' ? 0.95 : 0.7;
  return tex(W, H, (g) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    if (bl) { for (let b = 0; b < bl.N; b++) { const x0 = b * bl.w * W, w = bl.w * W * 0.9, h = bl.hs[b] * H * 0.7, y = H - h; g.rect(x0, y, w, h); if (style === 'town') { if (bl.tp[b] < 0.4) { g.moveTo(x0 + w / 2 + w * 0.3, y); g.arc(x0 + w / 2, y, w * 0.3, 0, Math.PI, true); } else if (bl.tp[b] < 0.65) { g.moveTo(x0 + w * 0.3, y); g.lineTo(x0 + w / 2, y - h * 0.5); g.lineTo(x0 + w * 0.7, y); } } } g.fill(); }
    else { for (let x = 0; x <= W; x += 4) g.lineTo(x, H - prof(x / W) * H * hMax * (0.7 + 0.3 * k) - k * 20); g.lineTo(W, H); g.closePath(); g.fill(); }
    if (cfg.windows && bl) { g.fillStyle = cfg.windows; for (let b = 0; b < bl.N; b++) for (let j = 0; j < 3; j++) if (r() > 0.45) g.fillRect(b * bl.w * W + 8 + j * 14, H - bl.hs[b] * H * 0.7 + 14 + r() * 40, 6, 8); }
  });
}
function skyTexture(cfg) {
  const s = cfg.sky || ['#59b4f0', '#a8dcf8', '#e8f6ff'], r = rng((cfg.seed || 7) + 5), W = 1024, H = 1024;
  return tex(W, H, (g) => {
    const k = g.createLinearGradient(0, 0, 0, H); k.addColorStop(0, s[0]); k.addColorStop(0.55, s[1] || s[0]); k.addColorStop(0.8, s[2] || s[1] || s[0]); k.addColorStop(1, s[2] || s[0]); g.fillStyle = k; g.fillRect(0, 0, W, H);
    if (cfg.stars) { g.fillStyle = '#fff7d0'; for (let i = 0; i < cfg.stars; i++) g.fillRect(r() * W, r() * H * 0.6, 2, 2); }
    const sun = cfg.sun; if (sun) { const x = (sun.x ?? 0.5) * W, y = H * (sun.y ?? 0.62), rad = (sun.r || 0.06) * W; const gl = g.createRadialGradient(x, y, rad * 0.4, x, y, rad * 3.4); gl.addColorStop(0, (sun.color || '#fff3b0') + 'cc'); gl.addColorStop(1, (sun.color || '#fff3b0') + '00'); g.fillStyle = gl; g.fillRect(0, 0, W, H); g.fillStyle = sun.color || '#fff3b0'; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
    g.fillStyle = cfg.cloudColor || 'rgba(255,255,255,.8)'; for (let i = 0; i < (cfg.clouds ?? 5); i++) { const x = r() * W, y = H * (0.25 + r() * 0.4), sc = 0.6 + r() * 0.9; for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(x + j * 34 * sc, y + (j % 2) * 8, 50 * sc, 22 * sc, 0, 0, 7); g.fill(); } }
  });
}
const sk = (m) => { m.fog = false; m.depthWrite = false; return m; };
export function buildWorld(s, S, cfg, place) {
  const r = rng((cfg.seed || 7)), sky = cfg.sky || ['#59b4f0', '#a8dcf8', '#e8f6ff'], horizon = sky[2] || sky[sky.length - 1];
  // sky dome: open cylinder, gradient texture, horizon at ~y=0
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(21, 21, 30, 48, 1, true), sk(new THREE.MeshBasicMaterial({ map: skyTexture(cfg), side: THREE.BackSide }))); dome.position.y = 8.2; dome.renderOrder = -10; s.add(dome);
  const layers = Math.max(1, cfg.layers ?? 3);
  for (let i = 0; i < layers; i++) { const R = 18 - i * 1.6; const m = sk(new THREE.MeshBasicMaterial({ map: ring(cfg, i, layers, horizon), side: THREE.BackSide, transparent: true })); const c = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 7 + i, 64, 1, true), m); c.position.y = (7 + i) / 2 - 0.3; c.renderOrder = -9 + i; s.add(c); }
  s.background = new THREE.Color(horizon); if (cfg.fog !== false) s.fog = new THREE.Fog(cfg.fogColor || horizon, cfg.fogNear ?? 9, cfg.fogFar ?? 26);
  // ground details: dirt path, colour patches, tiny flowers / stones. Kept out of the action zone.
  const keep = cfg.keep || { x: [-2.2, 2.2], z: [-3.2, 3.5] }, inKeep = (x, z) => x > keep.x[0] && x < keep.x[1] && z > keep.z[0] && z < keep.z[1];
  if (cfg.path) { const p = cfg.path; plane(s, p.w || 1.1, p.len || 14, std(p.color || '#a8845a', { rough: 1 }), p.x || 0, 0.012, p.z ?? 2, { rx: -Math.PI / 2 }); }
  const patches = cfg.patches; if (patches) for (let i = 0; i < (patches.n || 10); i++) { const x = (r() - 0.5) * 22, z = -r() * 14 + 2; if (Math.abs(x) < 1.6 && z > -1) continue; const m = plane(s, 1.5 + r() * 2.8, 1 + r() * 1.8, std(patches.color || '#7aa05a', { rough: 1 }), x, 0.008 + i * 0.0004, z, { rx: -Math.PI / 2 }); m.rotation.z = r() * 3; }
  const dots = cfg.dots; if (dots) for (let i = 0; i < (dots.n || 40); i++) { const x = (r() - 0.5) * 18, z = -r() * 11 + 2.5; if (inKeep(x, z)) continue; const m = new THREE.Mesh(new THREE.SphereGeometry(dots.r || 0.05, 8, 6), new THREE.MeshBasicMaterial({ color: (dots.colors || ['#ffd23f'])[i % (dots.colors || [1]).length] })); m.position.set(x, dots.r || 0.05, z); s.add(m); }
  // scattered props with spacing so frames are rich but never crowded: n per rule, min distance, never inside the action zone
  const placed = [], minD = cfg.spacing || 1.5, cap = cfg.maxProps || 26;
  for (const rule of (cfg.scatter || [])) { let n = rule.n || 4, tries = 0; const xr = rule.x || [-7, 7], zr = rule.z || [-9, -2.5];
    while (n > 0 && tries++ < 80 && placed.length < cap) { const x = xr[0] + r() * (xr[1] - xr[0]), z = zr[0] + r() * (zr[1] - zr[0]); if (inKeep(x, z) && !rule.anywhere) continue; if (placed.some((q) => Math.hypot(q[0] - x, q[1] - z) < (rule.gap || minD))) continue; placed.push([x, z]);
      const sc = rule.s ? rule.s[0] + r() * (rule.s[1] - rule.s[0]) : 1; place({ ...rule, p: rule.p, x, z, s: sc, ry: r() * 6, seed: (r() * 99) | 0, color: rule.colors ? rule.colors[(r() * rule.colors.length) | 0] : rule.color }); n--; } }
  S.worldCount = placed.length;
}
