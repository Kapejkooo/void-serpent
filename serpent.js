// Void Serpent – the Anomaly's pet snake, drawn pixel by pixel on a canvas.
// Idea: the head walks along a path, and the body is simply the last N points the head visited.
// Every "form" (coil, knot, cobra rise...) is only a path for the head; nothing is morphed.
(() => {
'use strict';
// ---------- constants ----------
const W = 288, H = 216;          // art pixels
const DS = 0.5;                  // spine point spacing (px)
const L = 460;                   // body length (px)
const N = Math.round(L / DS);    // spine points in the body
const R = 7;                     // body radius (px)
const NEAR = 58;                 // spine points closer than this are "the same strand"
const TAU = Math.PI * 2;

// ---------- palette (10 colours for the snake) ----------
const hex = h => { const n = parseInt(h.slice(1), 16); return (0xff << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16); };
const C = {
  bg: hex('#0a0c14'), bgStar1: hex('#1a2140'), bgStar2: hex('#3b4a7a'),
  tone: [hex('#080b1c'), hex('#0e1430'), hex('#172250'), hex('#263c80')], // deep, base, light, highlight
  crease: hex('#05060f'), starDim: hex('#5f86d6'), starBright: hex('#9fd0ff'),
  white: hex('#eef4ff'), soft: hex('#263c80'), tongue: hex('#8f6fe0')
};

// ---------- form curves ----------
function catmull(pts, per) {
  const out = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3), 0]);
    }
  }
  out.push([pts[n - 1][0], pts[n - 1][1], 0]);
  return out;
}
function polyLen(p, closed) {
  let s = 0;
  for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  if (closed) s += Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]);
  return s;
}
// n evenly spaced points along a polyline
function resample(p, n, closed) {
  const src = closed ? p.concat([p[0]]) : p, total = polyLen(src, false);
  const step = total / (closed ? n : n - 1), out = [];
  let seg = 0, acc = 0, segLen = Math.hypot(src[1][0] - src[0][0], src[1][1] - src[0][1]);
  for (let i = 0; i < n; i++) {
    const target = i * step;
    while (acc + segLen < target && seg < src.length - 2) {
      acc += segLen; seg++;
      segLen = Math.hypot(src[seg + 1][0] - src[seg][0], src[seg + 1][1] - src[seg][1]);
    }
    const f = segLen > 0 ? Math.min(1, (target - acc) / segLen) : 0, a = src[seg], b = src[seg + 1];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
  }
  return out;
}
// centre on bounding box, scale to wanted length, resample at DS
function fit(p, length, closed) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = length / polyLen(p, closed);
  return resample(p.map(q => [(q[0] - cx) * k, (q[1] - cy) * k, q[2]]), Math.round(length / DS), closed);
}
function param(fn, steps, a, b) { const o = []; for (let i = 0; i < steps; i++) o.push(fn(a + (b - a) * i / steps)); return o; }

const spiral = (r0, r1, turns, ys, rise, pw) => param(u => { const th = TAU * turns * u + Math.PI, rr = r0 + (r1 - r0) * Math.pow(u, pw || 1);
  return [rr * Math.cos(th), ys * rr * Math.sin(th) - rise * u, 0]; }, 500, 0, 1);
const CATS = [['move', 'Movement forms'], ['idle', 'Idle forms'], ['talk', 'Interactive forms (talked to with F)'], ['other', 'Galaxy forms (free in space only)']];
const FORMS = [
  { name: 'Infinity Cross', cat: 'idle', hint: 'keeps circling', kind: 'loop', speed: 68,
    pts: fit(param(t => [Math.sin(t), 0.56 * Math.sin(2 * t), 0], 400, 0, TAU), L * 1.07, true) },
  { name: 'Pyramid Stack', cat: 'idle', hint: 'sits, head faces right', kind: 'static', bob: 4, wag: 0,
    pts: fit(spiral(42, 8, 3, 0.42, 40, 0.85).concat(catmull([[-8,-37],[-8,-40],[-8.5,-46],[-7,-52],[-2,-56],[5,-57],[12,-56.5]], 10).slice(10)), L, false) },
  { name: 'Flat Coil', cat: 'idle', hint: 'curled up, tail tip sways', kind: 'static', bob: 1.5, wag: 3,
    pts: fit(spiral(48, 7, 2.7, 0.9, 0, 1), L, false) },
  { name: 'Looped Knot', cat: 'idle', hint: 'circles in a double ring', kind: 'loop', speed: 66,
    pts: fit(param(t => { const rr = 1 + 0.4 * Math.cos(t / 2); return [rr * Math.cos(t), 0.86 * rr * Math.sin(t), 0]; }, 500, 0, 2 * TAU), L * 1.05, true) },
  { name: 'Overlap Knot', cat: 'idle', hint: 'weaves over and under', kind: 'loop', speed: 66,
    pts: fit(param(t => [Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t), -6 * Math.sin(3 * t)], 600, 0, TAU), L * 1.05, true) },
  { name: 'Dynamic Wave', cat: 'move', hint: 'smooth slither forward', kind: 'wave', speed: 84, amp: 1.5, len: 112, sharp: 0 },
  { name: 'Zigzag Wave', cat: 'move', hint: 'sharp zigzag forward', kind: 'wave', speed: 96, amp: 1.22, len: 100, sharp: 3.2 },
  { name: 'S-Curve Sway', cat: 'talk', hint: 'looks at the player, tail sways', kind: 'static', bob: 3.5, wag: 4,
    pts: fit(catmull([[38,84],[28,79],[19,87],[23,98],[38,103],[55,99],[70,91],[79,77],[72,62],[57,50],[46,38],[45,24],[54,13],[68,9],[81,14],[88,22]], 24), L, false) },
  { name: 'Snaking S', cat: 'talk', hint: 'listens, deep tail sway', kind: 'static', bob: 3, wag: 7,
    pts: fit(catmull([[45,101],[31,99],[23,89],[32,80],[53,79],[70,72],[75,58],[64,46],[54,35],[57,21],[48,10],[34,11],[22,22],[13,35],[5,42]], 24), L, false) },
  { name: 'Cobra Rise', cat: 'talk', hint: 'rears up, watches the player', kind: 'static', bob: 4.5, wag: 2,
    pts: fit(spiral(36, 21, 2, 0.4, 0, 1).concat(catmull([[-21,3],[-21,0],[-21,-12],[-16,-27],[-7,-38],[-4,-50],[-9,-60],[-6,-69],[1,-74],[10,-75.5],[18,-75]], 10).slice(10)), L, false) },
  { name: 'Ouroboros Ring', cat: 'other', hint: 'chases its own tail', kind: 'loop', speed: 72,
    pts: fit(param(t => [Math.cos(t), 0.92 * Math.sin(t), 0], 400, 0, TAU), L * 1.04, true) },
  { name: 'Heart', cat: 'other', hint: 'happy to see you', kind: 'static', bob: 2, wag: 2.5,
    pts: fit(param(t => [16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)), 0], 400, 0.2, TAU - 0.2), L, false) }
];

// ---------- snake state ----------
let trail = [];                  // world points [x,y,z]; the last N are the body, last one is the head
let route = [], ri = 0;          // points the head will visit next
let cur = 0;                     // form the snake is in / heading to
let loopPts = null, loopI = 0, loopCx = 0, loopCy = 0;
let wave = null;
let state = 'hold';              // hold | think | travel
let arrived = true, thinkT = 0, pending = -1;
let speed = 0, adv = 0, time = 0, holdT = 0;
let idleAmt = 0, lookAmt = 0;
let camX = 0, camY = 0;
let lookAng = 0, playerX = W * 0.82, playerY = H * 0.3;   // player marker, in stage pixels

function boot() {
  const f = FORMS[0];
  trail = f.pts.slice(0, N).map(p => p.slice());
  loopPts = f.pts; loopI = N; loopCx = 0; loopCy = 0; speed = f.speed;
}
function headDir() {
  const a = trail[trail.length - 1], b = trail[trail.length - 9];
  const dx = a[0] - b[0], dy = a[1] - b[1], d = Math.hypot(dx, dy) || 1;
  return [dx / d, dy / d];
}
function planRoute(id) {
  const f = FORMS[id], h = trail[trail.length - 1], d = headDir();
  cur = id; route = []; ri = 0; loopPts = null; wave = null; arrived = false;
  if (f.kind === 'wave') { wave = { x: h[0], y: h[1], s: 0, err: Math.atan2(d[1], d[0]), f }; return; }
  // Rule: do not crawl through your own body. Try the form in place first, then shifted
  // to the side, and take the way in whose path touches the body the least.
  const P = f.pts, len = trail.length;
  let best = null;
  const tryAt = (cx, cy, kf) => {
    const p0 = [P[0][0] + cx, P[0][1] + cy];
    let tx = P[6][0] - P[0][0], ty = P[6][1] - P[0][1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const dist = Math.hypot(p0[0] - h[0], p0[1] - h[1]), k = Math.max(26, Math.min(120, dist * kf));
    const c1 = [h[0] + d[0] * k, h[1] + d[1] * k], c2 = [p0[0] - tx * k, p0[1] - ty * k], bez = [];
    for (let i = 0; i <= 160; i++) {
      const t = i / 160, m = 1 - t;
      bez.push([m*m*m*h[0] + 3*m*m*t*c1[0] + 3*m*t*t*c2[0] + t*t*t*p0[0], m*m*m*h[1] + 3*m*m*t*c1[1] + 3*m*t*t*c2[1] + t*t*t*p0[1], 0]);
    }
    const r = resample(bez, Math.max(2, Math.round(polyLen(bez, false) / DS)), false).slice(1), bezLen = r.length;
    for (let i = 0; i < N; i++) { const q = P[i % P.length]; r.push([q[0] + cx, q[1] + cy, q[2]]); }
    // walk the head along this path and count how often it runs into body that is still lying there
    const at = i => i < len ? trail[i] : r[i - len], lim = len + bezLen, touch2 = (R * 1.8) * (R * 1.8);
    let hits = 0;
    for (let s = 0; s < r.length; s += 3) {
      const hp = r[s], hi = len + s, from = Math.max(len - N, hi - N), to = Math.min(lim, hi - NEAR * 2);
      for (let i = from; i < to; i += 5) { const q = at(i), ex = q[0] - hp[0], ey = q[1] - hp[1]; if (ex * ex + ey * ey < touch2) { hits++; break; } }
    }
    const cost = hits * 10 + Math.hypot(cx - camX, cy - camY) * 0.05 + bezLen * 0.004;
    if (!best || cost < best.cost) best = { cost, r, bezLen, cx, cy };
  };
  for (const kf of [0.55, 0.95]) {
    tryAt(camX, camY, kf);
    for (const rad of [70, 130]) for (let a = 0; a < 8; a++) tryAt(camX + Math.cos(a * TAU / 8) * rad, camY + Math.sin(a * TAU / 8) * rad * 0.8, kf);
  }
  if (f.kind === 'static') route = best.r;
  else { route = best.r.slice(0, best.bezLen); loopPts = P; loopI = 0; loopCx = best.cx; loopCy = best.cy; }
}
function nextPoint() {
  if (ri < route.length) return route[ri++];
  if (loopPts) { const p = loopPts[loopI++ % loopPts.length]; arrived = true; return [p[0] + loopCx, p[1] + loopCy, p[2]]; }
  if (wave) {
    wave.s += DS; const e = Math.exp(-wave.s / 45);
    const w = Math.sin(TAU * wave.s / wave.f.len);
    const hd = wave.err * e + wave.f.amp * (wave.f.sharp ? Math.tanh(wave.f.sharp * w) : w) * (1 - e);
    wave.x += Math.cos(hd) * DS; wave.y += Math.sin(hd) * DS;
    if (wave.s > 120) arrived = true;
    return [wave.x, wave.y, 0];
  }
  arrived = true; return null;
}
function setForm(id) {
  if (id === cur && state !== 'think') return;
  pending = id; state = 'think'; thinkT = 0.45 + Math.random() * 0.25; holdT = 0;
  paintUI();
}

function step(dt) {
  time += dt;
  const f = FORMS[cur];
  let want = 0;
  if (state === 'think') {
    thinkT -= dt;
    if (thinkT <= 0 && speed < 8) { planRoute(pending); state = 'travel'; paintUI(); }
  } else if (state === 'travel') {
    want = 66 * parseFloat(optSpeed.value);
    if (arrived) { state = 'hold'; holdT = 0; paintUI(); }
  }
  if (state === 'hold') { want = f.kind === 'static' ? 0 : f.speed; holdT += dt; }
  speed += (want - speed) * Math.min(1, dt * (want < speed ? 9 : 7));
  adv += speed * dt / DS;
  while (adv >= 1) { adv -= 1; const p = nextPoint(); if (!p) { adv = 0; break; } trail.push(p); }
  if (trail.length > N * 4) trail = trail.slice(-N - 16);

  const resting = f.kind === 'static' && arrived && state !== 'travel';
  idleAmt += ((resting ? 1 : 0) - idleAmt) * Math.min(1, dt * 3);
  lookAmt += ((state === 'think' ? 1 : 0) - lookAmt) * Math.min(1, dt * 4);

  if (auto.checked && state === 'hold' && holdT > (f.kind === 'static' ? 6 : 8)) {
    let n; do { n = Math.floor(Math.random() * FORMS.length); } while (n === cur);
    setForm(n);
  }
}

// ---------- rendering ----------
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const img = ctx.createImageData(W, H), px = new Uint32Array(img.data.buffer);
const own = new Int16Array(W * H), dist = new Float32Array(W * H), lit = new Float32Array(W * H);
const bx = new Float32Array(N), by = new Float32Array(N), bd = new Float32Array(N), br = new Float32Array(N);

function lerpKeys(x, xs, ys) {
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
}
for (let j = 0; j < N; j++) {
  const a = j * DS, d = (N - 1 - j) * DS;
  let r = a < 120 ? R * (0.2 + 0.8 * Math.pow(a / 120, 0.6)) : R;
  if (d < 34) r = R * lerpKeys(d, [0, 3, 8, 14, 22, 34], [0.62, 0.95, 1.2, 1.18, 0.9, 1]);
  br[j] = r;
}
// stars painted on the skin: [position along body, side offset, bright?, twinkle phase]
const skin = [];
{ let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 44; i++) skin.push([0.06 + 0.88 * rnd(), (rnd() * 2 - 1) * 0.62, rnd() < 0.4, rnd() * TAU]); }
const sky = [];
{ let s = 99; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 52; i++) sky.push([rnd() * W, rnd() * H, rnd() < 0.3 ? 1 : 0]); }

function render() {
  const base = trail.length - N, f = FORMS[cur];
  // body points = trail + small living offsets near head and tail
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  for (let j = 0; j < N; j++) {
    const p = trail[base + j]; let x = p[0], y = p[1];
    const d = (N - 1 - j) * DS, a = j * DS;
    if (d < 64) {
      const k = (1 - d / 64) * (1 - d / 64);
      y -= k * ((f.bob || 0) * idleAmt * (0.5 + 0.5 * Math.sin(time * 1.7)) + 2.5 * lookAmt);
      x += k * (4.5 * lookAmt * Math.sin(time * 2.4) + 1.2 * idleAmt * Math.sin(time * 0.9));
    }
    if (a < 80 && f.wag) { const k = (1 - a / 80) * (1 - a / 80); x += k * f.wag * idleAmt * Math.sin(time * 2.1 - a * 0.045); }
    bx[j] = x; by[j] = y; bd[j] = p[2] + j * 0.002; if (p[0] < mnx) mnx = p[0]; if (p[0] > mxx) mxx = p[0]; if (p[1] < mny) mny = p[1]; if (p[1] > mxy) mxy = p[1];
  }
  const sx = (mnx + mxx) / 2, sy = (mny + mxy) / 2;
  const ox = Math.round(camX) - W / 2, oy = Math.round(camY) - H / 2;
  // talked to: the head point and the points right behind it turn to face the player
  {
    const jp = N - 1 - Math.round(40 / DS), hx0 = bx[N - 1], hy0 = by[N - 1];
    let want = 0;
    if (f.cat === 'talk' && idleAmt > 0.5) {
      const cur = Math.atan2(hy0 - by[N - 17], hx0 - bx[N - 17]), to = Math.atan2(playerY + oy - hy0, playerX + ox - hx0);
      want = Math.atan2(Math.sin(to - cur), Math.cos(to - cur));
      want = Math.max(-1.5, Math.min(1.5, want));
    }
    lookAng += (want - lookAng) * 0.07;
    if (Math.abs(lookAng) > 0.01) for (let j = jp + 1; j < N; j++) {
      const k = (j - jp) / (N - 1 - jp), a = lookAng * k, ca = Math.cos(a), sa = Math.sin(a);
      const rx = bx[j] - bx[jp], ry = by[j] - by[jp];
      bx[j] = bx[jp] + rx * ca - ry * sa; by[j] = by[jp] + rx * sa + ry * ca;
    }
  }

  // sky
  px.fill(C.bg);
  for (const s of sky) {
    const par = s[2] ? 0.55 : 0.3;
    const x = ((Math.round(s[0] - camX * par) % W) + W) % W, y = ((Math.round(s[1] - camY * par) % H) + H) % H;
    px[y * W + x] = s[2] ? C.bgStar2 : C.bgStar1;
  }

  if (f.cat === 'talk') {
    const mx = Math.round(playerX), my = Math.round(playerY);
    for (const [ax, ay, col] of [[0,-2,C.white],[-1,-1,C.starBright],[1,-1,C.starBright],[-2,0,C.white],[2,0,C.white],[-1,1,C.starBright],[1,1,C.starBright],[0,2,C.white],[0,0,C.tongue]]) {
      const x = mx + ax, y = my + ay; if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = col;
    }
  }
  // stamp the body: per pixel remember which spine point owns it
  own.fill(-1);
  for (let j = 0; j < N; j++) {
    const cx = bx[j] - ox, cy = by[j] - oy, r = br[j], r2 = r * r;
    const x0 = Math.max(0, Math.ceil(cx - r)), x1 = Math.min(W - 1, Math.floor(cx + r));
    const y0 = Math.max(0, Math.ceil(cy - r)), y1 = Math.min(H - 1, Math.floor(cy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const i = y * W + x, o = own[i];
      if (o < 0 || (j - o < NEAR ? d2 < dist[i] : bd[j] > bd[o])) { own[i] = j; dist[i] = d2; lit[i] = (-0.6 * dx - 0.8 * dy) / r; }
    }
  }
  // colour
  const outline = optOutline.checked ? C.white : C.soft;
  const above = (i, o) => { const q = own[i]; return q >= 0 && Math.abs(q - o) >= NEAR && bd[q] > bd[o]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = own[i];
    if (o < 0) {
      if ((x > 0 && own[i - 1] >= 0) || (x < W - 1 && own[i + 1] >= 0) || (y > 0 && own[i - W] >= 0) || (y < H - 1 && own[i + W] >= 0)) px[i] = outline;
      continue;
    }
    const l = lit[i];
    let tone = l > 0.78 ? 3 : l > 0.4 ? 2 : l > -0.45 ? 1 : 0;
    if (x > 0 && x < W - 1 && y > 0 && y < H - 1 && (above(i - 1, o) || above(i + 1, o) || above(i - W, o) || above(i + W, o))) { px[i] = C.tone[3]; continue; }
    if (x > 2 && y > 2 && (above(i - W - 1, o) || above(i - 2 * W - 2, o) || above(i - 2, o) || above(i - 2 * W, o) || above(i - 3 * W - 2, o) || above(i - 2 * W - 3, o))) tone = 0;
    px[i] = C.tone[tone];
  }
  const put = (wx, wy, col, minOwner) => {
    const x = Math.round(wx - ox), y = Math.round(wy - oy);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x;
    if (minOwner === undefined || (own[i] >= 0 && Math.abs(own[i] - minOwner) < NEAR)) px[i] = col;
  };
  // skin stars travel with the body
  for (const s of skin) {
    const j = Math.round(s[0] * (N - 1)), a = Math.max(0, j - 4), b = Math.min(N - 1, j + 4);
    let nx = -(by[b] - by[a]), ny = bx[b] - bx[a]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const tw = Math.sin(time * 1.3 + s[3]);
    put(bx[j] + nx * s[1] * br[j], by[j] + ny * s[1] * br[j], s[2] ? (tw > 0.6 ? C.white : C.starBright) : (tw > -0.5 ? C.starDim : C.tone[3]), j);
  }
  // head: eyes + tongue
  const hx = bx[N - 1], hy = by[N - 1];
  let dx = hx - bx[N - 13], dy = hy - by[N - 13]; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const je = N - 1 - Math.round(6 / DS), blink = (time % 4.3) < 0.13;
  if (!blink) for (const side of [-1, 1]) {
    const ex = bx[je] - dy * side * 0.56 * br[je], ey = by[je] + dx * side * 0.56 * br[je];
    put(ex - dx * 2.2, ey - dy * 2.2, C.starBright, N - 1);
    put(ex - dx * 1.1, ey - dy * 1.1, C.white, N - 1);
    put(ex, ey, C.white, N - 1);
    put(ex - dy * side * 0.9, ey + dx * side * 0.9, C.white, N - 1);
  }
  const flick = (state === 'think' || (time % 5.7) < 0.45) && Math.sin(time * 26) > -0.2;
  if (flick) {
    const tr = br[N - 1] + 1;
    for (let k = 0; k < 3; k++) put(hx + dx * (tr + k), hy + dy * (tr + k), C.tongue);
    put(hx + dx * (tr + 3) - dy, hy + dy * (tr + 3) + dx, C.tongue);
    put(hx + dx * (tr + 3) + dy, hy + dy * (tr + 3) - dx, C.tongue);
  }
  if (optPath.checked) for (let j = 0; j < N; j += 24) put(bx[j], by[j], C.tongue);
  ctx.putImageData(img, 0, 0);
  return [sx, sy];
}

// ---------- UI ----------
const auto = document.getElementById('optAuto'), optOutline = document.getElementById('optOutline'), optPath = document.getElementById('optPath');
const formsEl = document.getElementById('forms'), stForm = document.getElementById('stForm'), stState = document.getElementById('stState'), dot = document.getElementById('dot');
const optSpeed = document.getElementById('optSpeed'), speedVal = document.getElementById('speedVal');
optSpeed.addEventListener('input', () => { speedVal.textContent = optSpeed.value + 'x'; });
for (const [cat, label] of CATS) {
  const g = document.createElement('section'); g.className = 'group';
  const h = document.createElement('h2'); h.textContent = label; g.appendChild(h);
  const grid = document.createElement('div'); grid.className = 'forms'; g.appendChild(grid);
  FORMS.forEach((f, i) => {
    if (f.cat !== cat) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'form' + i;
    b.innerHTML = f.name + '<small>' + f.hint + '</small>';
    b.addEventListener('click', () => setForm(i));
    grid.appendChild(b);
  });
  formsEl.appendChild(g);
}
function paintUI() {
  const shown = state === 'think' ? pending : cur, f = FORMS[shown];
  FORMS.forEach((_, i) => document.getElementById('form' + i).setAttribute('aria-pressed', i === shown ? 'true' : 'false'));
  stForm.textContent = f.name;
  stState.textContent = state === 'think' ? 'thinking how to get there…' : state === 'travel' ? 'crawling into shape' :
    f.kind === 'static' ? 'resting, only head and tail move' : f.kind === 'wave' ? 'moving forward' : 'circling';
  dot.className = 'dot' + (state === 'think' ? ' think' : '');
}

const movePlayer = e => { const r = cv.getBoundingClientRect(); playerX = (e.clientX - r.left) / r.width * W; playerY = (e.clientY - r.top) / r.height * H; };
cv.addEventListener('pointermove', movePlayer); cv.addEventListener('pointerdown', movePlayer);
addEventListener('keydown', e => {
  if (e.key !== 'f' && e.key !== 'F') return;
  const talk = FORMS.map((f, i) => f.cat === 'talk' ? i : -1).filter(i => i >= 0 && i !== cur);
  setForm(talk[Math.floor(Math.random() * talk.length)]);
});
// ---------- loop ----------
function frame(dt) {
  step(dt);
  const c = render();
  const k = Math.min(1, dt * 7); camX += (c[0] - camX) * k; camY += (c[1] - camY) * k;
}
boot(); paintUI();
let last = performance.now();
function tick(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame(dt); requestAnimationFrame(tick); }
requestAnimationFrame(tick);
window.voidSerpent = { setForm, frame, FORMS, player: (x, y) => { playerX = x; playerY = y; } };
})();
