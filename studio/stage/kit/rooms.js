// Places: parametric rooms and outdoor scenes built from film.json "places" entries.
import { THREE, INK, tex, text, speckle, rng, std, glow, flat, toon, outline, mesh, box, cyl, ball, plane, group, halo, V } from '../lib.js';
import { stage, extras, woodTex, checkTex, paperTex } from './world.js';
import { PROPS, WALL_PROPS } from './props.js';
import { buildWorld } from './worldgen.js';

export const MOODS = { // hemi sky, hemi ground, hemi power, key colour, key power, background
  night: ['#c2c8ff', '#5c3a4c', 1.3, '#ffe0bc', 1.25, '#1a1535'], day: ['#fff4e0', '#a8886a', 1.9, '#fff0d0', 1.8, '#9fd0f0'],
  dusk: ['#ffd7b0', '#6a4a5a', 1.5, '#ffb878', 1.5, '#4a3050'], dawn: ['#ffe6d0', '#7a6a8a', 1.6, '#ffd0a0', 1.4, '#e8b090'],
  storm: ['#8794d8', '#2a2346', 1.1, '#c4d2ff', 0.9, '#171c40'], dark: ['#4a4c70', '#1a1626', 0.5, '#8a90c0', 0.4, '#0b0a14'],
  warm: ['#ffe9c0', '#a8704a', 1.8, '#ffd28a', 1.8, '#ffe9c0'], cold: ['#cfe0ff', '#4a5a7a', 1.4, '#dce8ff', 1.3, '#2a3454']
};
const skyCache = {};
function skyTex(time) {
  return (skyCache[time] ||= tex(384, 448, (g, W, H) => {
    const k = g.createLinearGradient(0, 0, 0, H); const r = rng(61);
    const pal = { night: ['#131a4a', '#46549c'], day: ['#59b4f0', '#cfeeff'], dusk: ['#ff9a5a', '#5a3a7a'], dawn: ['#ffb27a', '#ffe6c0'], storm: ['#2a3050', '#5a6488'], dark: ['#0b0a14', '#1a1a30'], warm: ['#ffcf8a', '#fff0d0'], cold: ['#2a3454', '#4a5a8a'] }[time] || ['#131a4a', '#46549c'];
    k.addColorStop(0, pal[0]); k.addColorStop(1, pal[1]); g.fillStyle = k; g.fillRect(0, 0, W, H);
    if (time === 'night' || time === 'dark' || time === 'cold') { g.fillStyle = '#fff7d0'; for (let i = 0; i < 46; i++) g.fillRect(r() * W, r() * H * 0.7, 2, 2); g.beginPath(); g.arc(W * 0.7, H * 0.28, 42, 0, 7); g.fill(); g.fillStyle = pal[0]; g.beginPath(); g.arc(W * 0.7 + 18, H * 0.28 - 8, 38, 0, 7); g.fill(); }
    if (time === 'day' || time === 'dawn' || time === 'dusk' || time === 'warm') { g.fillStyle = time === 'day' ? '#fff3b0' : '#ffe08a'; g.beginPath(); g.arc(W * 0.7, H * (time === 'day' ? 0.25 : 0.6), 46, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 4; i++) { const x = r() * W, y = 60 + r() * 160; for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(x + j * 28, y + (j % 2) * 8, 26 + r() * 10, 0, 7); g.fill(); } } }
    if (time === 'storm') { g.fillStyle = 'rgba(20,24,44,.7)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(r() * W, 40 + r() * 200, 90, 40, 0, 0, 7); g.fill(); } g.strokeStyle = 'rgba(190,210,255,.5)'; g.lineWidth = 2; for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 26); g.stroke(); } }
    // skyline
    g.fillStyle = time === 'day' ? '#7a96b8' : 'rgba(10,12,30,.8)'; for (let i = 0; i < 9; i++) { const w = 30 + r() * 30, h = 60 + r() * 120; g.fillRect(i * 44, H - h, w, h); }
  }));
}
// default palette per kind
const KIND = {
  bedroom: { wall: '#5a77a8', motif: '#b9d4f0', floor: '#a86d4c', floorKind: 'wood', door: true, window: true, time: 'night', props: [{ p: 'bed', x: -1.85, z: -0.85 }, { p: 'lamp', x: -0.9, z: -1.4 }, { p: 'rug', x: 0, z: 0.4 }, { p: 'wardrobe', x: 2.15, z: -1.45 }] },
  kitchen: { wall: '#e8d9a0', motif: '#f6eec0', floor: '#d8c8a8', floor2: '#f0e6cc', floorKind: 'check', window: true, time: 'day', props: [{ p: 'counter', x: -1.2, z: -1.5, w: 2.6 }, { p: 'fridge', x: 1.5, z: -1.45 }, { p: 'table', x: 0.4, z: 0.4, w: 1.3, d: 0.9 }, { p: 'chair', x: -0.5, z: 0.5 }, { p: 'chair', x: 1.2, z: 0.5 }] },
  livingroom: { wall: '#8a5f78', motif: '#d6a8c0', floor: '#9a6a45', floorKind: 'wood', window: true, time: 'night', props: [{ p: 'sofa', x: 0.2, z: -1.2 }, { p: 'tv', x: -2.3, z: -1.5 }, { p: 'rug', x: 0.2, z: 0.4, r: 1.5 }, { p: 'plant', x: 2.6, z: -1.4 }, { p: 'lamp', x: 1.9, z: -1.3 }] },
  hallway: { wall: '#6a5a88', motif: '#c4b4e8', floor: '#7a5238', floorKind: 'wood', door: true, time: 'night', props: [{ p: 'door', x: -1.9, z: -1.75, text: '' }, { p: 'door', x: 1.9, z: -1.75 }, { p: 'plant', x: 0.2, z: -1.5, k: 1 }, { p: 'ceilinglight', x: 0, z: 0 }] },
  bathroom: { wall: '#8ad0d0', motif: '#e8fafa', floor: '#c8dfe0', floor2: '#f2fafa', floorKind: 'check', time: 'day', props: [{ p: 'bathtub', x: -1.8, z: -1.4 }, { p: 'sink', x: 0.8, z: -1.5 }, { p: 'mirror', x: 0.8, z: -1.78, y: 1.9 }] },
  classroom: { wall: '#d8d0b0', motif: '#f0ead0', floor: '#a89878', floorKind: 'wood', window: true, time: 'day', props: [{ p: 'board', x: 0, z: -1.78, y: 2.2 }, { p: 'desk', x: -1.5, z: 0 }, { p: 'desk', x: 1.5, z: 0 }, { p: 'chair', x: -1.5, z: 0.7 }, { p: 'chair', x: 1.5, z: 0.7 }, { p: 'clock', x: 2.4, z: -1.78 }] },
  office: { wall: '#7a8ca8', motif: '#c4d4ec', floor: '#4a4a58', floorKind: 'carpet', window: true, time: 'night', props: [{ p: 'desk', x: 0, z: -1.0 }, { p: 'monitor', x: 0, z: -1.0, y: 0.04 }, { p: 'chair', x: 0, z: 0.1 }, { p: 'shelf', x: 2.4, z: -1.5 }, { p: 'plant', x: -2.5, z: -1.4 }] },
  attic: { wall: '#6a4a3a', motif: '#9a7a5a', floor: '#5a3a2a', floorKind: 'wood', window: true, time: 'dusk', props: [{ p: 'trunk', x: -1.8, z: -1.2 }, { p: 'box', x: 1.8, z: -1.3, n: 3 }, { p: 'box', x: 2.5, z: -0.8, n: 2 }, { p: 'lantern', x: 0, z: 0.4, y: 0 }] },
  shop: { wall: '#b8683a', motif: '#e8a878', floor: '#8a6a4a', floorKind: 'wood', window: true, time: 'day', props: [{ p: 'counter', x: 0, z: -1.2, w: 3.0 }, { p: 'shelf', x: -2.4, z: -1.5 }, { p: 'shelf', x: 2.4, z: -1.5 }, { p: 'clock', x: 0, z: -1.78 }] }
};
const OUT = {
  street: { ground: '#2c3052', sky: 'night', props: [{ p: 'house', x: -6, z: -3.7, color: '#8a4a62' }, { p: 'house', x: -4, z: -3.7, color: '#4d6a8c' }, { p: 'house', x: -2, z: -3.7, color: '#a06a48' }, { p: 'house', x: 0, z: -3.7, color: '#5c4a80' }, { p: 'house', x: 2, z: -3.7, color: '#3f7468' }, { p: 'house', x: 4, z: -3.7, color: '#8a4a62' }, { p: 'house', x: 6, z: -3.7, color: '#4d6a8c' }, { p: 'streetlamp', x: -2.2, z: -2.0 }, { p: 'streetlamp', x: 2.5, z: -2.1 }, { p: 'tree', x: -3.6, z: -2.4 }, { p: 'tree', x: 4.3, z: -2.4 }] },
  park: { ground: '#4a8a4a', sky: 'day', props: [{ p: 'tree', x: -3.4, z: -2.6, color: '#3f9a55', color2: '#2f7d4f' }, { p: 'tree', x: 3.2, z: -3.0, color: '#3f9a55', color2: '#2f7d4f' }, { p: 'bench', x: 0.4, z: -1.2 }, { p: 'bush', x: -1.8, z: -2.0 }, { p: 'bush', x: 2.0, z: -2.1 }, { p: 'swing', x: -3.0, z: -1.0 }] },
  roof: { ground: '#4a4a58', sky: 'dusk', props: [{ p: 'house', x: -5, z: -6, h: 5 }, { p: 'house', x: -2, z: -7, h: 6, color: '#4d6a8c' }, { p: 'house', x: 1.5, z: -6.5, h: 4.5, color: '#a06a48' }, { p: 'house', x: 5, z: -7, h: 6.5, color: '#5c4a80' }, { p: 'fence', x: 0, z: -1.8, n: 20 }] },
  yard: { ground: '#5a9a52', sky: 'day', props: [{ p: 'house', x: 0, z: -3.5, h: 3.2, w: 3.4 }, { p: 'fence', x: 0, z: -1.5, n: 18 }, { p: 'tree', x: -3.5, z: -2.5, color: '#3f9a55', color2: '#2f7d4f' }, { p: 'mailbox', x: 2.8, z: -1.0 }, { p: 'bush', x: -1.3, z: -2.0 }] },
  busstop: { ground: '#2c3052', sky: 'night', props: [{ p: 'busstop', x: -0.8, z: -1.0 }, { p: 'bench', x: 0.8, z: -1.1 }, { p: 'streetlamp', x: 2.4, z: -1.8 }, { p: 'house', x: -3, z: -4.0 }, { p: 'house', x: 1.5, z: -4.0, color: '#4d6a8c' }, { p: 'house', x: 5, z: -4.0, color: '#a06a48' }] },
  vista: { ground: '#5f6b4c', sky: 'day', props: [] },
  woods: { ground: '#274a3a', sky: 'dark', props: [{ p: 'tree', x: -3, z: -1.5 }, { p: 'tree', x: -1, z: -3.0 }, { p: 'tree', x: 1.4, z: -2.0 }, { p: 'tree', x: 3.3, z: -3.4 }, { p: 'tree', x: -4.5, z: -4.0 }, { p: 'tree', x: 5, z: -5.0 }, { p: 'lantern', x: 0.2, z: 0.2 }] }
};
const dk = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const wallTex = (def) => def.wallStyle === 'stripes' ? tex(256, 256, (g) => { g.fillStyle = def.wall; g.fillRect(0, 0, 256, 256); g.fillStyle = def.motif; g.globalAlpha = 0.45; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 32, 256); }, [3.4, 2.2]) : def.wallStyle === 'plain' ? tex(64, 64, (g) => { g.fillStyle = def.wall; g.fillRect(0, 0, 64, 64); speckle(g, 64, 64, 80, 3, 0.05); }, [2, 2]) : paperTex(def.wall, def.motif, [3.4, 2.2]);

export function buildPlace(name, def = {}) {
  const outdoor = !!OUT[def.kind];
  const base = outdoor ? OUT[def.kind] : (KIND[def.kind || 'bedroom'] || KIND.bedroom);
  const time = def.time || base.time || base.sky || 'night';
  const M = MOODS[time] || MOODS.night;
  const S = stage(M[5]); extras(S); const s = S.scene; S.time = time; S.clocks = []; S.items = {}; S.centers = {}; S.sizes = {}; S.name = name; S.skyTex = skyTex; S.outdoor = outdoor;
  S.clock = (h, m) => S.clocks.forEach((f) => f(h, m));
  S.setLight = (t) => { const m = MOODS[t] || M; S.mood(m); };
  const place = (o) => {
    const b = PROPS[o.p]; if (!b) throw new Error(`unknown prop "${o.p}" in place ${name}`);
    const g = group(s, o.x || 0, o.y || 0, o.z || 0); g.rotation.y = o.ry || 0; if (o.s) g.scale.setScalar(o.s);
    b(g, o, S); if (o.id) { S.items[o.id] = g; g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(g); S.centers[o.id] = bb.getCenter(V()); S.sizes[o.id] = Math.max(...bb.getSize(V()).toArray()); if (o.frameAt) S.centers[o.id] = V(...o.frameAt); if (o.frame) S.sizes[o.id] = o.frame; } return g;
  };
  if (outdoor) {
    const ground = def.ground || base.ground; s.fog = time === 'day' ? new THREE.Fog(M[5], 12, 30) : new THREE.Fog(M[5], 7, 19);
    const road = tex(512, 512, (g) => { g.fillStyle = ground; g.fillRect(0, 0, 512, 512); const r = rng(40); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(150,180,255,${r() * 0.1})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 30 + r() * 70, 6 + r() * 12, 0, 0, 7); g.fill(); } speckle(g, 512, 512, 4000, 3, 0.08); }, [4, 4]);
    plane(s, def.world ? 46 : 24, def.world ? 46 : 24, std('#ffffff', { map: road, rough: 0.5 }), 0, 0, 0, { rx: -Math.PI / 2 });
    if (def.kind === 'street' || def.kind === 'busstop') box(s, 16, 0.12, 1.2, '#6c6a88', 0, 0.02, -2.5);
    if (def.world) buildWorld(s, S, def.world, place);
    for (const o of (def.props || base.props)) place(o);
    if (def.rain || time === 'storm') { // rain streaks, driven by S.rain(t)
      const N = 650, bs = new Float32Array(N * 3), pos = new Float32Array(N * 6); const r = rng(91);
      for (let i = 0; i < N; i++) { bs[i * 3] = r() * 11 - 5.5; bs[i * 3 + 1] = r() * 6; bs[i * 3 + 2] = r() * 7 - 3.2; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const rain = S.prop(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#b9d2ff', transparent: true, opacity: 0.45, depthWrite: false }))); rain.frustumCulled = false; s.add(rain);
      S.rain = (t, wind = 0.12) => { rain.visible = true; for (let i = 0; i < N; i++) { const y = ((bs[i * 3 + 1] - t * 8.5) % 6 + 6) % 6, x = bs[i * 3] + (6 - y) * wind - 0.4, z = bs[i * 3 + 2]; pos.set([x, y, z, x - wind * 0.22, y + 0.22, z], i * 6); } geo.attributes.position.needsUpdate = true; };
    }
  } else {
    const P = { ...base, ...(def.palette || {}) }; const wall = P.wall, motif = P.motif || dk(wall, 1.4);
    const fk = P.floorKind || 'wood';
    const floorMap = fk === 'check' ? checkTex(P.floor, P.floor2 || dk(P.floor, 1.2), 8, [3, 3]) : fk === 'carpet' ? tex(128, 128, (g) => { g.fillStyle = P.floor; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 700, 6, 0.08); }, [4, 4]) : woodTex(P.floor, dk(P.floor, 0.55), dk(P.floor, 1.3), 14, 33, [2, 2]);
    plane(s, 9, 8, std('#ffffff', { map: floorMap, rough: 0.55 }), 0, 0, 1.5, { rx: -Math.PI / 2 });
    const wm = std('#ffffff', { map: wallTex({ wall, motif, wallStyle: def.wallStyle }) });
    box(s, 8, 4.4, 0.2, wm, 0, 2.2, -1.9); for (const sg of [-1, 1]) box(s, 0.2, 4.4, 6, wm, sg * 3.4, 2.2, 1);
    box(s, 8, 0.14, 0.08, P.trim || '#f4e6c6', 0, 0.07, -1.78);
    const hasWin = def.window ?? base.window; if (hasWin) place({ p: 'window', x: (typeof hasWin === 'object' ? hasWin.x : -0.55), z: -1.78, sky: time });
    if ((def.door ?? base.door) && !(def.props || base.props).some((q) => q.p === 'door')) place({ p: 'door', x: 0.98, z: -1.78, color: P.accent || '#c4603f', text: def.doorSign });
    for (const o of (def.props || base.props)) place({ ...o, z: WALL_PROPS.has(o.p) && o.z == null ? -1.78 : o.z });
    for (const o of (def.extra || [])) place({ ...o, z: WALL_PROPS.has(o.p) && o.z == null ? -1.78 : o.z });
    S.light(M[0], 2.0, -0.5, 2.5, -0.6, s, 4.5); S.light('#ffd2a8', 1.6, 1.6, 2.4, 1.2, s, 5);
  }
  if (outdoor) for (const o of (def.extra || [])) place(o);
  S.setLight(time);
  const reset0 = S.reset; S.reset = () => { reset0(); S.setLight(S.curLight || time); };
  S.light$ = (t) => { S.curLight = t; S.setLight(t); };
  return S;
}
export const PLACE_KINDS = [...Object.keys(KIND), ...Object.keys(OUT)];
