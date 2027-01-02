// The café, drawn in code. scene(env) returns one self-contained SVG string.
// Used twice: by scripts/render.mjs (GitHub Action -> README image) and by index.html.
// Story motion is SMIL so it also runs inside GitHub's sandboxed <img>; no scripts, no fonts to load.

import { look, view } from "./sky.mjs";
import { FACE_INK, FACE_SKIN } from "./face.mjs";

const INK = "#141414", W = "#ffffff", RED = "#e8412c", BLUE = "#2b58b8", WOOD = "#f0bf92", WOOD_D = "#d99a68";
const COFFEE = "#4b2417", CREMA = "#b8713c", GREY = "#d9dbe3";
const LW = 4.4;

// ---------------------------------------------------------------- helpers
const r1 = (v) => { const s = (Math.round(v * 10) / 10).toString(); return s === "-0" ? "0" : s; };
const P = (d, fill = "none", stroke = null, sw = 0, extra = "") =>
  `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${r1(sw)}"` : ""}${extra ? " " + extra : ""}/>`;
const L = (d, sw = LW, c = INK, extra = "") => P(d, "none", c, sw, extra);          // a line
const S = (d, fill = W, sw = LW, extra = "") => P(d, fill, INK, sw, extra);         // an outlined shape
const E = (cx, cy, rx, ry, fill, sw = 0, extra = "") =>
  `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${fill}"${sw ? ` stroke="${INK}" stroke-width="${sw}"` : ""}${extra ? " " + extra : ""}/>`;
const B = (x, y, w, h, fill, rx = 0, sw = 0, extra = "") =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${rx ? ` rx="${rx}"` : ""} fill="${fill}"${sw ? ` stroke="${INK}" stroke-width="${sw}"` : ""}${extra ? " " + extra : ""}/>`;
const G = (body, attrs = "") => `<g${attrs ? " " + attrs : ""}>${Array.isArray(body) ? body.join("") : body}</g>`;
const at = (x, y, body, more = "") => G(body, `transform="translate(${r1(x)} ${r1(y)})${more ? " " + more : ""}"`);

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (a, b, t) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const mix = (a, b, u) => a + (b - a) * u;

// ---------------------------------------------------------------- the brew, in real seconds
// 15 g coffee, 250 g water: 50 g bloom, then to 150 g, then to 250 g, dry at 3:00.
export const START = 3, LOOP = 196;
const clock = (t) => clamp(t - START, 0, 180);
const POURS = [
  { a: 0, b: 12, from: 0, to: 50, orbits: 3, r: 16 },
  { a: 45, b: 70, from: 50, to: 150, orbits: 6, r: 25 },
  { a: 86, b: 111, from: 150, to: 250, orbits: 6, r: 22 },
].map((p) => ({ ...p, a: p.a + START, b: p.b + START }));
const LIFT = 1.7;

const over = (t) => Math.max(...POURS.map((p) => ease(p.a - LIFT, p.a - 0.1, t) * (1 - ease(p.b + 0.2, p.b + LIFT + 0.4, t))));
function orbit(t) {
  for (const p of POURS) {
    if (t > p.a && t < p.b) {
      const u = (t - p.a) / (p.b - p.a), rad = p.r * Math.min(1, Math.sin(Math.PI * u) * 1.8) * (0.72 + 0.28 * Math.cos(u * Math.PI * 4));
      const an = 2 * Math.PI * p.orbits * u;
      return [rad * Math.cos(an), rad * 0.26 * Math.sin(an)];
    }
  }
  return [0, 0];
}
function poured(t) {
  let g = 0;
  for (const p of POURS) g = t >= p.b ? p.to : t > p.a ? mix(p.from, p.to, (t - p.a) / (p.b - p.a)) : g;
  return t > LOOP - 1.5 ? 0 : g;
}
// what has run through into the server, 0..1
const DRAIN = [[0, 0], [14, 0], [20, 0.015], [45, 0.08], [70, 0.3], [86, 0.47], [111, 0.74], [140, 0.92], [172, 1], [400, 1]];
function drained(t) {
  const b = t - START;
  for (let i = 1; i < DRAIN.length; i++) if (b <= DRAIN[i][0]) {
    const [a, x] = DRAIN[i - 1], [c, y] = DRAIN[i];
    return b <= 0 ? 0 : mix(x, y, (b - a) / (c - a));
  }
  return 1;
}
const slurry = (t) => (t < START || t > LOOP - 8 ? 0 : clamp((poured(t) / 250 - drained(t) * 0.94) / 0.3));

// ---------------------------------------------------------------- SMIL tracks
const kt = (t) => (t / LOOP).toFixed(4).replace(/^0\./, ".").replace(/\.?0+$/, "") || "0";
function keys(fn, tol, rate = 8) {
  const m = Math.round(LOOP * rate), s = [];
  for (let i = 0; i <= m; i++) s.push([i / rate, fn(i === m ? 0 : i / rate)]);
  const keep = [0];
  for (let i = 0; i < m;) {
    let j = i + 1;
    while (j < m) {
      const c = j + 1;
      let ok = true;
      for (let k = i + 1; k < c && ok; k++) {
        const u = (k - i) / (c - i);
        ok = tol.every((e, q) => Math.abs(mix(s[i][1][q], s[c][1][q], u) - s[k][1][q]) <= e);
      }
      if (!ok) break;
      j = c;
    }
    keep.push(j); i = j;
  }
  return keep.map((k) => s[k]);
}
const timing = `dur="${LOOP}s" repeatCount="indefinite"`;
const times = (ks) => `keyTimes="${ks.map(([t], i) => (i === ks.length - 1 ? "1" : kt(t))).join(";")}"`;
let MOVE = true; // false renders the still frame
const tr = (type, ks, f) => MOVE ? `<animateTransform attributeName="transform" type="${type}" ${timing} ${times(ks)} values="${ks.map(([, v]) => f(v)).join(";")}"/>` : "";
const an = (attr, ks, f, extra = "") => MOVE ? `<animate attributeName="${attr}" ${timing} ${extra}${times(ks)} values="${ks.map(([, v]) => f(v)).join(";")}"/>` : "";
const STILL = START + 58;

/** Group that follows fn(t) -> [x, y, rotation?]. */
function follow(fn, tol, body, spin = true) {
  const ks = keys(fn, tol), [x, y, a = 0] = fn(STILL);
  const xy = ([p, q]) => `${r1(p)} ${r1(q)}`;
  const inner = spin ? `<g transform="rotate(${r1(a)})">${tr("rotate", ks, (v) => r1(v[2]))}${body}</g>` : body;
  return `<g transform="translate(${xy([x, y])})">${tr("translate", ks, xy)}${inner}</g>`;
}
/** Opacity that is on between the given [from, to] spans. */
function during(spans, body, fade = 0.4, still = 1) {
  const ks = [[0, [0]]];
  for (const [a, b] of spans) ks.push([a, [0]], [a + fade, [1]], [b, [1]], [b + fade, [0]]);
  ks.push([LOOP, [0]]);
  return `<g opacity="${still}">${an("opacity", ks, (v) => v[0])}${body}</g>`;
}

// ---------------------------------------------------------------- soft limbs
function spline(ps, per) {
  const p = [ps[0], ...ps, ps[ps.length - 1]], out = [];
  for (let i = 1; i < p.length - 2; i++) for (let k = 0; k < per; k++) {
    const t = k / per, [a, b, c, d] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)));
  }
  out.push(ps[ps.length - 1]);
  return out;
}
const soft = (ps, close = true) => {
  const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f = ([x, y]) => `${half(x)} ${half(y)}`;
  const q = close ? ps : ps.slice(1, -1);
  let d = close ? `M${f(m(ps[ps.length - 1], ps[0]))}` : `M${f(ps[0])}`;
  q.forEach((p, i) => { d += `Q${f(p)} ${f(close ? m(p, ps[(i + 1) % ps.length]) : i === q.length - 1 ? ps[ps.length - 1] : m(p, q[i + 1]))}`; });
  return d + (close ? "Z" : "");
};
/** Arm spine through shoulder, elbow, wrist with a soft but readable elbow. */
function spine(s, e, w) {
  const on = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u)];
  return spline([[mix(s[0], 839, 0.5), s[1] - 8], s, on(s, e, 0.6), on(on(s, e, 0.97), on(e, w, 0.03), 0.5), on(e, w, 0.34), w], 5);
}
function side(sp, u0, u1, n, rad, sgn) {
  const out = [], m = sp.length - 1;
  for (let i = 0; i <= n; i++) {
    const u = mix(u0, u1, i / n), k = Math.min(m - 1, Math.floor(u * m)), f = u * m - k;
    const a = sp[k], b = sp[k + 1], x = mix(a[0], b[0], f), y = mix(a[1], b[1], f);
    const p = sp[Math.max(0, k - 1)], q = sp[Math.min(m, k + 2)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
    const r = rad(u) * sgn;
    out.push([x - (dy / l) * r, y + (dx / l) * r]);
  }
  return out;
}
const tube = (sp, u0, u1, n, rad) => soft([...side(sp, u0, u1, n, rad, 1), ...side(sp, u0, u1, n, rad, -1).reverse()]);

const sleeveR = (u) => 15 + 12 * ease(0, 0.24, u);
const armR = (u) => 18 - 1.5 * ease(0.4, 0.62, u) - 6 * ease(0.64, 0.98, u);
const half = (v) => String(Math.round(v * 2) / 2);
const HEM = 0.47; // where the sleeve ends, along the arm
function armParts(s, e, w) {
  const sp = spine(s, e, w), unit = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const d = unit(e, w), us = unit(e, s), bx = us[0] + d[0], by = us[1] + d[1], bl = Math.hypot(bx, by) || 1, bi = [bx / bl, by / bl];
  const j = (out, over) => `${half(e[0] + bi[0] * out - bi[1] * over)} ${half(e[1] + bi[1] * out + bi[0] * over)}`;
  const on = (u, r, sgn) => side(sp, u, u, 1, () => r, sgn)[0], f = ([x, y]) => `${half(x)} ${half(y)}`;
  return {
    sleeve: tube(sp, 0, HEM, 6, sleeveR),
    arm: tube(sp, 0.38, 1, 12, armR),
    fore: tube(sp, 0.72, 1, 5, armR), elbow: tube(sp, 0.535, 1, 9, armR),
    hem: `M${f(on(HEM - 0.045, 23, 1))}Q${f(on(HEM - 0.005, 0, 1))} ${f(on(HEM - 0.045, 23, -1))}`,
    nick: `M${f(on(0.2, 9, 1))}Q${f(on(0.27, 14, 1))} ${f(on(0.35, 13, 1))}M${f(on(0.24, 12, -1))}Q${f(on(0.3, 8, -1))} ${f(on(0.37, 10, -1))}`,
    fold: `M${j(20, 0)}Q${j(10, 1)} ${j(2, -4)}`,
  };
}

// ---------------------------------------------------------------- layout
const X = 446, RIM = 385;            // dripper centre, rim height
const KS = 0.84, TIP = [-196 * KS, -36 * KS], TILT = -23;
const DX = 20, DY = -36;              // the whole figure, relative to where its paths are drawn
const SH = [782, 364], SH2 = [896, 364];
const REST = [650, 362];

function kettle(t) {
  const p = over(t), [ox, oy] = orbit(t), th = (TILT * Math.PI) / 180;
  const hx = X + ox - (TIP[0] * Math.cos(th) - TIP[1] * Math.sin(th)), hy = RIM - 62 + oy - (TIP[0] * Math.sin(th) + TIP[1] * Math.cos(th));
  const idle = Math.sin((2 * Math.PI * t) / (LOOP / 28));
  return [mix(REST[0], hx, p), mix(REST[1] + 2 * idle, hy, p) - 12 * Math.sin(Math.PI * p), mix(0.8 * idle, TILT, p)];
}
const PALM = [20, 11]; // where the wrist meets the palm, in kettle space
function armPose(t) {
  const [hx, hy, a] = kettle(t), p = over(t), th = (a * Math.PI) / 180;
  const w = [hx + PALM[0] * Math.cos(th) - PALM[1] * Math.sin(th), hy + PALM[0] * Math.sin(th) + PALM[1] * Math.cos(th)];
  const [ox, oy] = orbit(t);
  return [mix(752, 737, p) + ox * 0.3, mix(440, 398, p) + oy * 0.3 + Math.sin((2 * Math.PI * t) / (LOOP / 28)), ...w];
}
const slurryY = (t) => RIM + 15 - 10 * slurry(t);

// ---------------------------------------------------------------- hands
// Small, fingers together, one contour each; only thin lines inside (as in good ink figures).
const RJ = 'stroke-linecap="round" stroke-linejoin="round"';

/** Left hand through a mug handle, seen from the back: knuckles to us, fingers curling away, thumb on top. Origin: middle of the fist. */
const MUG_FIST = "M-4 -21C6 -23 14 -20 19 -12C22 -7 27 -0.5 36 5L24 23C15 18 9 18 4 20C0 22 -5 23 -10 22C-17 21.5 -18.5 14.5 -16 12.500C-21 11 -21.5 4 -18 2.500C-22.5 1 -22.5 -7 -17.500 -8.500C-20 -10 -20 -20 -4 -21Z".replaceAll(".500", ".5");
const MUG_LINES = "M-17.5 -8.5C-12 -9 -7 -8.5 -3 -7M-18 2.5C-12 2 -7 2.5 -3 3.5M-16 12.5C-11 12 -7 12.5 -4 13.5";
const MUG_THUMB = "M19 -12C13 -24 3 -30 -8 -31C-16 -31.5 -20 -28 -19 -24.500C-18 -21 -12 -21.5 -6 -20.500C0 -19.5 5 -16 9 -11Z".replaceAll(".500", ".5");
const MUG_THUMB_EDGE = "M20.5 -13C14 -25 3 -30 -8 -31C-16 -31.5 -20 -28 -19 -24.5C-18 -21 -12 -21.5 -6 -20.5C-2 -19.8 2 -18 5 -15.5";
function mugArm(far) {
  const h = (b) => at(878, 446, b);
  return [
    // the mug, then its handle; the fist closes over the handle
    L("M856 430C880 424 888 434 887 446C886 456 876 460 856 458", 13), L("M856 430C880 424 888 434 887 446C886 456 876 460 856 458", 5.4, BLUE),
    S("M806 412H858L855 466Q854 474 846 474H818Q810 474 809 466Z", BLUE, LW, RJ), S("M806 412C806 405 858 405 858 412C858 419 806 419 806 412Z", W, LW, RJ), P("M811 412.500C813 408.500 851 408.500 853 412.500C850 416 814 416 811 412.500Z".replaceAll(".500", ".5"), COFFEE),
    L("M816 428L818 460", 3.2, W, RJ),
    P(far.fore, INK, INK, 2 * LW, RJ), h(P(MUG_FIST, INK, INK, 2 * LW - 0.6, RJ)), P(far.elbow, W), h(P(MUG_FIST, W) + L(MUG_LINES, 2.7, INK, RJ) + P(MUG_THUMB, W) + L(MUG_THUMB_EDGE, 4, INK, RJ)),
  ].join("");
}

/** Right hand closed round the kettle handle, seen from the palm side. Kettle space, the handle runs at x = 4. */
const PALM_D = "M0 -18C10 -26 25 -27 32 -17C35 -12 36.5 -6 36 0C35 10 27 24 17 31C11 33 5 32 0 28Z";
const FIST = "M-3 -21L8 -20Q15 -19 14.500 -13.500Q14 -8.500 8 -9L12 -8.500Q19 -8 18.500 -2.500Q18 3 11 2.500L11 3Q17.500 3.500 17 8.500Q16.500 14 10 13.500L7 13.500Q12.500 14.500 12 19Q11 24 5 23.500L-5 22.500Q-10.500 21.500 -10 17Q-9.500 13.500 -7 12.500Q-13 11 -13 6.500Q-13 2 -9.500 1Q-14 -1 -14 -5Q-14 -9.500 -10 -10.500Q-12 -12 -11.500 -16Q-10 -21.500 -3 -21Z".replaceAll(".500", ".5");
const FIST_LINES = "M-10 -10.5L8 -9M-9.5 1L11 2.7M-7 12.5L8 13.5";
const THUMB = "M27 -8L29 -21.500C23 -29.500 15 -33.500 5 -34C-4 -34.500 -13 -33 -14 -28C-14 -23.500 -8 -22.500 -2 -23C7 -23.500 14 -20 18 -11C20 -6 26 -2 31 -2Z".replaceAll(".500", ".5");
const THUMB_EDGE = "M29 -21.5C23 -29.5 15 -33.5 5 -34C-4 -34.5 -13 -33 -14 -28C-14 -23.5 -8 -22.5 -2 -23C5 -23.5 11 -22 15 -18";
const grasp = S(FIST, W, 3.8, RJ) + L(FIST_LINES, 2.7, INK, RJ) + P(THUMB, W) + L(THUMB_EDGE, 4.4, INK, RJ);

// ---------------------------------------------------------------- person
/** One lino-cutter mark: a white sliver that swells in the middle. */
const nick = (x1, y1, x2, y2, w = 1.5, bend = 0) => {
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, mx = (x1 + x2) / 2 + nx * bend, my = (y1 + y2) / 2 + ny * bend;
  return `M${r1(x1)} ${r1(y1)}Q${r1(mx + nx * w)} ${r1(my + ny * w)} ${r1(x2)} ${r1(y2)}Q${r1(mx - nx * w)} ${r1(my - ny * w)} ${r1(x1)} ${r1(y1)}Z`;
};

function person() {
  const ks = keys(armPose, [1, 1, 0.9, 0.9], 6), pose = armPose(STILL);
  const part = (name, v) => armParts(SH, [v[0], v[1]], [v[2], v[3]])[name];
  const def = (name) => `<path id="a-${name}" d="${part(name, pose)}">${an("d", ks, (v) => part(name, v))}</path>`, limb = (name, attrs) => `<use href="#a-${name}" ${attrs}/>`;
  const ink = `fill="${INK}" stroke="${INK}" stroke-width="${2 * LW}" stroke-linejoin="round"`, black = `fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"`;
  const line = (w, c = INK) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
  const far = armParts(SH2, [960, 490], [888, 451]);

  // black crew-neck tee, with the folds cut out of it in white
  const torso = "M812 312C804 324 794 333 780 339C770 352 764 394 765 434C768 464 768 504 766 556H912C910 504 910 464 913 434C914 394 908 352 898 339C884 333 874 324 866 312Z";
  const folds = [[802, 350, 796, 428, 1.7, -5], [884, 346, 890, 424, 1.7, 5], [820, 366, 858, 366, 1.6, 6], [812, 352, 819, 362], [868, 354, 861, 366], [781, 392, 787, 432, 1.5, -4], [784, 452, 780, 506, 1.5, 4],
    [806, 484, 812, 522, 1.5, -3], [834, 492, 831, 524, 1.4], [858, 486, 866, 516, 1.5, 4], [890, 486, 884, 528, 1.5, -4], [874, 376, 879, 396, 1.3]].map((a) => nick(...a)).join("");
  const sleeveFolds = [[910, 362, 930, 402, 1.7, -4], [902, 384, 913, 424, 1.6, -3], [930, 412, 940, 434, 1.3]].map((a) => nick(...a)).join("");
  const neck = S("M816 258C819 290 818 306 811 314C814 327 826 335 839 335C852 335 864 327 867 314C860 306 859 290 862 258Z", W, 4, RJ);
  let ribs = "";
  for (let i = 1; i < 20; i++) { // ribbed collar
    const a = Math.PI * (0.06 + (0.88 * i) / 20), c = Math.cos(a), q = Math.sin(a);
    ribs += nick(839 - c * 29.5, 315 + q * 22.5, 839 - c * 32.5, 316 + q * 26.5, 0.8);
  }
  const collar = P(ribs, W) + L("M806 321C809 332 817 340 828 343.5C836 346 842 346 850 343.5C861 340 869 332 872 321", 1.9, W, RJ);

  const body = [
    limb("sleeve", black), P(torso, INK, INK, 4, RJ), P(folds, W), neck, collar,
    P(far.arm, INK, INK, 2 * LW, RJ), P(far.arm, W), P(far.sleeve, INK, INK, 4, RJ), L(far.hem, 1.9, W, RJ), P(sleeveFolds, W), mugArm(far),
  ];
  return { body, limb, line, ink, black, defs: ["sleeve", "arm", "hem", "nick", "fold"].map(def).join("") };
}

// ---------------------------------------------------------------- head
// Mridul's portrait is a flat, front-on drawing. To turn it, every traced point is treated as lying on a
// rounded head: the nearer it is to us, the further it slides towards the dripper (left) and down.
const YAW = 135, PITCH = 50;
function turnPoint([x, y], u) {
  const a = clamp((x - 966) / 520, -1, 1), v = clamp((y - 730) / 600, -1, 1);
  const nx = 966 + (x - 966) * (1 - 0.05 * u) - u * YAW * (1 - a * a) * (v < 0 ? 1 - 0.75 * v * v : 1 - 0.15 * v * v);
  return [nx, y + u * PITCH * (1 - v * v) * (1 - 0.35 * a * a)];
}
/** Re-emit a traced path (M x y l dx dy ... z) at turn u; same commands every time, so it can morph. */
const turnTrace = (d, u) => d.replace(/M(-?\d+) (-?\d+)l([^z]*)z/g, (_, x, y, rest) => {
  let px = +x, py = +y, [qx, qy] = turnPoint([px, py], u).map(Math.round);
  let out = `M${qx} ${qy}l`;
  const n = rest.match(/-?\d+/g).map(Number);
  for (let i = 0; i < n.length; i += 2) {
    px += n[i]; py += n[i + 1];
    const [tx, ty] = turnPoint([px, py], u).map(Math.round);
    out += `${i ? " " : ""}${tx - qx} ${ty - qy}`; qx = tx; qy = ty;
  }
  return out + "z";
});
/** Same for short hand-written paths with absolute M/L/C coordinates. */
const turnLine = (d, u) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => turnPoint([+x, +y], u).map(Math.round).join(" "));

// he watches the pour, and turns to us for a few seconds once the coffee is ready
const FACE_US = [176, 177.1, 186, 187.1].map((b) => b + START);
const turned = (t) => 1 - ease(FACE_US[0], FACE_US[1], t) + ease(FACE_US[2], FACE_US[3], t);
function turning(d, bend, attrs) {
  const side = bend(d, 1), front = bend(d, 0);
  const go = MOVE ? `<animate attributeName="d" ${timing} calcMode="spline" keyTimes="0;${FACE_US.map(kt).join(";")};1" keySplines="0 0 1 1;.4 0 .6 1;0 0 1 1;.4 0 .6 1;0 0 1 1" values="${[side, side, front, front, side, side].join(";")}"/>` : "";
  return `<path d="${side}" ${attrs}>${go}</path>`;
}
function head() {
  const gaze = (t) => {
    const p = over(t), b = t - START, away = ease(22, 23, b) * (1 - ease(31, 32, b)) + ease(128, 129, b) * (1 - ease(141, 142, b)), us = 1 - turned(t);
    const at = (q) => mix(mix(mix([-20, 20][q], [-29, 27][q], p), [-28, -10][q], away), 0, us);
    return [at(0), at(1)];
  };
  const eye = (x, y, id, lid) => `<clipPath id="${id}">${turning(lid, turnLine, "")}</clipPath><g clip-path="url(#${id})">`
    + follow((t) => { const [a, b] = gaze(t), [ex, ey] = turnPoint([x, y], turned(t)); return [ex + a, ey + b]; }, [1, 1], G(E(0, 0, 53, 60, INK) + E(16, -21, 16, 16, W) + E(-15, 24, 8, 8, W), 'class="blink"'), false) + "</g>";
  return `<g transform="translate(0 13) scale(.147) translate(-966 -1300)">`
    + turning(FACE_SKIN, turnTrace, `fill="${W}"`)
    + eye(780, 818, "eyeL", "M630 862L676 832C694 776 728 752 768 752C797 754 820 768 842 782L868 910L630 910Z")
    + eye(1151, 818, "eyeR", "M1254 832C1236 776 1206 752 1162 752C1133 754 1112 768 1090 782L1046 806L1046 910L1254 910Z")
    + turning("M685 823C697 782 724 761 768 760C797 762 818 774 835 784M1245 823C1234 782 1206 761 1162 760C1133 762 1114 772 1097 784", turnLine, `fill="none" stroke="${INK}" stroke-width="21" ${RJ}`)
    + turning(FACE_INK, turnTrace, `fill="${INK}" fill-rule="evenodd"`) + "</g>";
}
function headPose(t) {
  const p = over(t), b = t - START, u = turned(t);
  // between pours he glances up at the window, then back
  const away = ease(22, 24, b) * (1 - ease(31, 33, b)) + ease(128, 130, b) * (1 - ease(141, 143, b));
  const nod = ease(179, 179.6, b) - ease(179.6, 180.3, b) + ease(180.3, 180.8, b) - ease(180.8, 181.8, b);
  return [838 - 5 * u - 6 * p + 2 * away, 286 + 2 * u + 4 * p - 3 * away + 3 * nod + 0.9 * Math.sin((2 * Math.PI * t) / (LOOP / 42)), -2 - 5 * u - 5 * p + 6 * away];
}

// ---------------------------------------------------------------- things
function buono() {
  const q = 'stroke-linecap="round" stroke-linejoin="round"';
  const sp = "M-112 34C-150 42 -148 -4 -158 -26C-166 -44 -182 -46 -196 -36";
  const hd = "M-50 -18C-30 -46 0 -48 5 -28L3 34C1 48 -18 46 -26 36";
  return [
    L(sp, 17), L(sp, 8.6, W), L(hd, 15, INK, q),
    S("M-124 54C-130 46 -126 36 -122 32C-126 22 -122 12 -117 8C-120 -4 -114 -16 -106 -26H-50C-42 -16 -36 -4 -39 8C-34 12 -30 22 -34 32C-30 36 -26 46 -32 54Z", W, 5.2, 'stroke-linejoin="round"'),
    P("M-54 -24C-48 -14 -45 -4 -48 8C-43 14 -40 22 -44 32C-40 38 -38 46 -42 52H-34C-29 46 -32 38 -36 32C-32 24 -35 14 -41 8C-38 -4 -43 -16 -50 -24Z", GREY),
    L("M-120 32C-100 40 -56 40 -36 32M-116 8C-98 15 -58 15 -40 8", 3.6, INK, q),
    S("M-108 -26C-104 -38 -52 -38 -48 -26Z", W, 5.2, 'stroke-linejoin="round"'), E(-78, -42, 8.5, 6.5, INK),
  ].join("");
}

/** Timemore C3: slim black barrel, cross-cut grip, catch cup, folding crank. */
function timemore() {
  let grip = "";
  for (let i = -4; i <= 9; i++) grip += `M${-29 + i * 9} -118l${36} 46M${29 - i * 9} -118l${-36} 46`;
  return [
    E(0, 1, 42, 6, INK, 0, 'opacity=".16"'),
    // barrel + cup
    S("M-27 -150H27L29 -58H-29Z", "#2b2d33", 4, 'stroke-linejoin="round"'),
    `<g clip-path="url(#grip)">${B(-32, -119, 64, 48, "#17181a")}${L(grip, 1.7, "#85888f")}</g>` + L("M-28 -119H28M-28.600 -71H28.600", 2.4, "#85888f"),
    S("M-29 -56H29L27 -4Q27 0 22 0H-22Q-27 0 -27 -4Z", "#2b2d33", 4, 'stroke-linejoin="round"'),
    L("M-29 -57H29", 3, W), L("M-20 -144V-124M-21 -48L-20 -10", 3, W, 'stroke-linecap="round" opacity=".85"'),
    `<text x="3" y="-25" font-family="Inter,Segoe UI,Helvetica,Arial,sans-serif" font-size="6.600" font-weight="700" letter-spacing=".6" text-anchor="middle" fill="${W}">TIMEMORE</text>`,
    // lid, axle and crank
    S("M-29 -151Q-28 -163 -18 -164H18Q28 -163 29 -151Z", "#2b2d33", 4, 'stroke-linejoin="round"'), B(-6, -174, 12, 11, W, 2, 3.4),
    S("M-11 -183H84Q91 -183 91 -178Q91 -173 84 -173H-11Q-17 -173 -17 -178Q-17 -183 -11 -183Z", W, 3.6),
    S("M74 -184C66 -194 68 -214 81 -215C94 -214 96 -194 88 -184Z", "#6d717c", 3.6, 'stroke-linejoin="round"') + L("M77 -207Q74 -200 76 -194", 2.4, W, 'stroke-linecap="round"'),
  ].join("").replaceAll(".600", ".6");
}

const cup = (x, y, c = W, s = 1, flip = 1) => at(x, y, [
  G([L("M16 -21c14 -3 15 13 -1 13", 9.5), L("M16 -21c14 -3 15 13 -1 13", 3, W)], `transform="scale(${flip} 1)"`),
  E(0, -2, 27, 4.4, W, 3.2), S("M-19 -28H19C19 -12 12 -4 7 -3H-7C-12 -4 -19 -12 -19 -28Z", c, 3.4, 'stroke-linejoin="round"')], `scale(${s})`);

function shelves(rnd) {
  const out = [], board = (y) => B(962, y, 250, 10, WOOD, 0, 3.8) + S(`M982 ${y + 11}v15l15-15z`, WOOD_D, 3, 'stroke-linejoin="round"');
  out.push(board(232), cup(996, 231), cup(1052, 231, RED), cup(1108, 231), cup(1164, 231, BLUE));
  const jar = (x, w, h, fill) => {
    const top = 338 - h * fill, l = x + 2, r = x + w - 2, id = `jar${x}`;
    const heap = `M${l} ${r1(top + 3)}Q${r1(x + w * 0.3)} ${r1(top - 3)} ${r1(x + w * 0.55)} ${r1(top)}T${r} ${r1(top + 2)}V333Q${r} 337 ${r - 4} 337H${l + 4}Q${l} 337 ${l} 333Z`;
    let beans = "", seams = "";
    for (let row = 0, y = top + 1; y < 340; y += 5.4, row++) for (let bx = l + (row % 2) * 3.8 - 1; bx < r + 4; bx += 7.6) {
      const a = Math.round(rnd() * 70 - 35), t = `transform="translate(${r1(bx + rnd())} ${r1(y + rnd())}) rotate(${a})"`;
      beans += `<ellipse rx="3.9" ry="2.7" ${t}/>`; seams += `<path d="M-2.6 .3Q0 -1 2.6 .1" ${t}/>`;
    }
    return B(x, 338 - h, w, h, W, 6, 0) + `<clipPath id="${id}"><path d="${heap}"/></clipPath>` + P(heap, "#2c130b")
      + `<g clip-path="url(#${id})"><g fill="#74412a">${beans}</g><g fill="none" stroke="#2c130b" stroke-width=".9">${seams}</g></g>`
      + B(x, 338 - h, w, h, "none", 6, 3.6) + L(`M${x + 6} ${338 - h + 9}V${r1(338 - h * 0.45)}`, 2.4, W, 'stroke-linecap="round" opacity=".85"') + B(x + 3, 338 - h - 9, w - 6, 11, INK, 3);
  };
  out.push(board(338), jar(974, 38, 56, 0.84), jar(1020, 38, 68, 0.78));
  // siphon
  out.push(at(1092, 338, [B(-22, -7, 52, 7, INK), L("M25 -4V-84H6", 4.6), E(0, -28, 19, 18, W, 3.4), P("M-18.9 -30A19 18 0 1 0 18.9 -30Z", COFFEE) + L("M-18.5 -29H18.5", 2.2, CREMA) + E(0, -28, 19, 18, "none", 3.4) + L("M-12 -37Q-10 -41 -6 -42.5", 2.4, W, RJ),
    S("M-5 -46h10v-10h-10z", RED, 3), S("M-17 -88H17V-66Q17 -56 5 -56H-5Q-17 -56 -17 -66Z", W, 3.4)]));
  for (const [x, w, h, c] of [[1132, 32, 50, BLUE], [1170, 34, 62, INK]])
    out.push(B(x, 338 - h, w, h, c, 3, 3.4), B(x + 6, 338 - h + 15, w - 12, 17, W), E(x + w / 2, 338 - h + 23.5, 3, 5, COFFEE));
  // record player
  out.push(B(962, 452, 250, 100, WOOD_D, 0, 3.8), at(1098, 408, [
    S("M-92 20L-80 -14H80L92 20Z", W, LW, 'stroke-linejoin="round"'), B(-92, 20, 184, 23, WOOD, 3, LW),
    `<g transform="translate(-14 2) scale(1 .25)">${E(0, 0, 62, 62, INK)}<g class="spin">${L("M-50 -10A51 51 0 0 1 -14 -49M-40 -9A41 41 0 0 1 -11 -39M50 10A51 51 0 0 1 14 49M40 9A41 41 0 0 1 11 39", 3, "#9a9aa4")}${E(0, 0, 22, 22, RED)}${P("M-12 -4h15v9h-15z", W)}</g></g>`,
    L("M72 -6L68 6L36 9", 4.4, INK, 'stroke-linejoin="round" stroke-linecap="round"'), E(73, -6, 6, 4, W, 3), E(-74, 32, 4, 4, INK)]));
  return out.join("");
}

function cat() {
  const q = 'stroke-linecap="round" stroke-linejoin="round"';
  return at(1083, 574, [
    E(4, 3, 82, 7, INK, 0, 'opacity=".16"'),
    at(66, -12, G(L("M-8 0C22 4 30 24 24 46C21 60 30 70 42 65", 15, INK, q), 'class="tail"')),
    G([P("M-64 3C-80 -10 -72 -42 -42 -52C-8 -66 46 -64 66 -42C84 -22 82 -2 70 3Z", INK, INK, 3, q),
      L("M12 -14C26 -20 38 -18 48 -10M-4 -46C8 -52 22 -52 32 -48", 2.6, W, q)], 'class="purr"'),
    at(-26, -20, G(P("M-8 2L5 -25L19 2Z", INK, INK, 4, q) + P("M1 -4L5 -15L11 -3Z", "#f2a7a0"), 'class="ear"')),
    P("M-76 -18L-70 -46L-50 -32Z", INK, INK, 4, q) + P("M-70 -24L-67 -37L-58 -30Z", "#f2a7a0"),
    P("M-84 -10C-86 -30 -66 -38 -47 -38C-25 -38 -9 -28 -11 -8C-13 8 -29 12 -47 12C-65 12 -82 6 -84 -10Z", INK, INK, 3),
    L("M-72 -10q7 7 14 0M-39 -10q7 7 14 0M-48 2q-4 4 -8 1M-48 2q4 4 8 1", 3, W, q), P("M-51 -3h6l-3 4z", "#f2a7a0"),
    L("M-98 -5L-80 -3M-96 4L-79 1M-16 -3L2 -6M-16 1L0 4", 1.9, W, q)]);
}

// ---------------------------------------------------------------- V60, server, scale
function brewer() {
  const q = 'stroke-linecap="round" stroke-linejoin="round"', out = [];
  out.push(E(X, 591, 92, 6, INK, 0, 'opacity=".16"'), S(`M${X - 70} 546H${X + 70}L${X + 82} 564H${X - 82}Z`, GREY, LW, q), B(X - 82, 563, 164, 28, INK, 5, LW), B(X - 73, 567.5, 146, 19, "#0c2b2a", 2));
  // read-outs: one strip for the clock (a step every real second), one for the weight
  const Y0 = 583.5, H = 30, clockRows = [], tv = [], tk = [];
  for (let s = 0; s <= 180; s++) clockRows.push(`<text y="${r1(s * H)}">${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</text>`);
  for (let s = 0; s <= 180; s++) { tk.push(s === 0 ? "0" : kt(START + s)); tv.push(`0 ${-s * H}`); }
  tk.push(kt(LOOP - 1.5)); tv.push("0 0");
  const gs = [0], gk = ["0"], gv = ["0 0"];
  for (let t = START; t < START + 115; t += 0.5) { const g = Math.round(poured(t)); if (g !== gs[gs.length - 1]) { gs.push(g); gk.push(kt(t)); gv.push(`0 ${-(gs.length - 1) * H}`); } }
  gk.push(kt(LOOP - 1.5)); gv.push("0 0");
  const strip = (x, anchor, rows, k, v, still) => `<g transform="translate(${x} ${Y0})" text-anchor="${anchor}"><g transform="translate(${still})">${MOVE ? `<animateTransform attributeName="transform" type="translate" calcMode="discrete" ${timing} keyTimes="${k.join(";")}" values="${v.join(";")}"/>` : ""}${rows}</g></g>`;
  const sg = gs.findIndex((g) => g >= Math.round(poured(STILL)));
  out.push(`<g clip-path="url(#lcd)" fill="#7ff0c8" font-family="ui-monospace,Consolas,Menlo,monospace" font-weight="700" font-size="18">`
    + strip(X - 66, "start", clockRows.join(""), tk, tv, `0 ${-Math.floor(clock(STILL)) * H}`) + strip(X + 66, "end", gs.map((g, i) => `<text y="${i * H}">${g} g</text>`).join(""), gk, gv, `0 ${-sg * H}`) + "</g>");
  // server
  const top = 486, bot = 562, hd = `M${X + 46} 480C${X + 86} 464 ${X + 90} 536 ${X + 56} 536`;
  out.push(L(hd, 14), L(hd, 5.6, W), P(SERVER, W, null, 0, 'opacity=".55"'));
  const lvl = (t) => [mix(bot, top, t > LOOP - 6 ? 1 - ease(LOOP - 6, LOOP - 2, t) : drained(t) * 0.95)];
  const ks = keys(lvl, [0.35], 2);
  out.push(`<g clip-path="url(#srv)">`
    + during([[START + 15, START + 171]], L(`M${X} 458V562`, 3.2, COFFEE) + L(`M${X} 458V562`, 1.6, CREMA, 'stroke-dasharray="7 27" class="flow"'))
    + `<g transform="translate(${X} ${r1(lvl(STILL)[0])})">${tr("translate", ks, (v) => `${X} ${r1(v[0])}`)}${B(-64, 0, 128, 100, COFFEE)}${E(0, 0, 62, 6.5, "#7a3f22")}${E(-10, 0, 34, 3, CREMA)}</g></g>`);
  out.push(P(SERVER, "none", INK, LW, q), L(`M${X - 46} 502C${X - 51} 516 ${X - 50} 530 ${X - 45} 541`, 4, W, q), L(`M${X - 16} 507h20M${X - 16} 523h12M${X - 16} 539h20`, 2.2, W), B(X - 38, 454, 76, 12, INK, 4));
  // dripper: handle, paper, rim
  const h2 = `M${X - 58} ${RIM + 12}C${X - 102} ${RIM + 2} ${X - 98} ${RIM + 52} ${X - 44} ${RIM + 44}`;
  out.push(L(h2, 16, INK, q), L(h2, 7.4, RED, q));
  out.push(S(`M${X - 60} ${RIM}C${X - 58} ${RIM - 40} ${X - 20} ${RIM - 38} ${X + 8} ${RIM - 34}C${X + 34} ${RIM - 32} ${X + 58} ${RIM - 28} ${X + 62} ${RIM - 2}V${RIM + 6}H${X - 60}Z`, W, 3.8, q));
  out.push(E(X, RIM, 66, 20, RED, LW), E(X, RIM + 1, 59, 16, "#f4efe2", 2.4));
  const sl = (t) => [X, slurryY(t)], sks = keys(sl, [1, 0.25], 3), bed = E(0, 0, 53, 14, COFFEE, 2.4);
  const foam = P("M-40 2C-34 -8 -14 -11 4 -10C26 -10 42 -4 42 2C34 -4 20 -4 8 -2C-8 1 -24 -3 -40 2Z", CREMA) + P("M-26 7C-12 11 14 11 28 6C18 13 -14 14 -26 7Z", "#d6985a")
    + [[-20, -3, 4], [14, 4, 3.4], [28, -2, 3], [-4, 6, 2.6], [-32, 3, 2.4]].map(([x, y, r], i) => G(E(x, y, r, r * 0.6, "#ecc08a"), `class="pop" style="animation-delay:${-i * 0.7}s"`)).join("");
  out.push(`<g clip-path="url(#bowl)"><g transform="translate(${X} ${r1(slurryY(STILL))})">${tr("translate", sks, (v) => `${X} ${r1(v[1])}`)}${bed}${L("M-36 -3h5M-20 4h5M-8 -6h5M6 3h5M18 -5h5M30 2h5M-28 7h4M14 8h5M-2 0h4", 2, "#8a5436")}${during([[START + 0.6, START + 176]], foam, 1.6)}</g>`
    + during(POURS.map((p) => [p.a + 0.2, p.b]), follow((t) => { const [a, b] = orbit(t); return [X + a, slurryY(t) + b]; }, [1.2, 0.6], E(0, 0, 22, 6, "none", 0, `class="ring" stroke="#ffe9c4" stroke-width="2.2"`) + E(0, 0, 22, 6, "none", 0, `class="ring" style="animation-delay:-.45s" stroke="#ffe9c4" stroke-width="2.2"`), false), 0.2) + "</g>");
  return out.join("");
}
const SERVER = `M${X - 34} 460C${X - 36} 472 ${X - 60} 486 ${X - 60} 512C${X - 60} 536 ${X - 56} 550 ${X - 48} 556H${X + 48}C${X + 56} 550 ${X + 60} 536 ${X + 60} 512C${X + 60} 486 ${X + 36} 472 ${X + 34} 460Z`;

function water() {
  const ks = [[0, [100]]];
  for (const p of POURS) ks.push([p.a, [100]], [p.a + 0.22, [0]], [p.b, [0]], [p.b + 0.24, [-100]], [p.b + 0.25, [100]]);
  ks.push([LOOP, [100]]);
  const st = (c, w) => `<path d="M0 0C-3 14 -4 36 -4 76" fill="none" stroke="${c}" stroke-width="${w}" pathLength="100" stroke-dasharray="100 100" stroke-dashoffset="0">${an("stroke-dashoffset", ks, (v) => v[0])}</path>`;
  return follow((t) => { const [a, b] = orbit(t); return [X + a, RIM - 62 + b]; }, [0.6, 0.4], st(INK, 9) + st("#a9dcf5", 4.6), false);
}
function dripperFront() {
  const q = 'stroke-linecap="round" stroke-linejoin="round"';
  return S(`M${X - 66} ${RIM}C${X - 66} ${RIM + 4} ${X - 62} ${RIM + 12} ${X - 56} ${RIM + 20}L${X - 26} ${RIM + 62}H${X + 26}L${X + 56} ${RIM + 20}C${X + 62} ${RIM + 12} ${X + 66} ${RIM + 4} ${X + 66} ${RIM}C${X + 60} ${RIM + 27} ${X - 60} ${RIM + 27} ${X - 66} ${RIM}Z`, RED, LW, q)
    + L(`M${X - 41} ${RIM + 28}L${X - 21} ${RIM + 54}M${X - 27} ${RIM + 32}L${X - 12} ${RIM + 54}`, 3.4, W, q) + E(X, RIM + 66, 54, 8.5, RED, LW);
}

// ---------------------------------------------------------------- noren
function noren() {
  const sign = { 1: "M62 32H132V94H60", 2: "M58 64C82 61 112 61 140 65", 3: "M70 28V78C70 92 78 94 92 94H134M72 62C94 58 112 52 128 42", 4: "M58 64C82 61 112 61 140 65" };
  let out = "";
  for (let i = 0; i < 6; i++) {
    const art = sign[i] ? L(sign[i], 16, W, 'stroke-linejoin="round" stroke-linecap="round"')
      : E(100, 62, 33, 33, "none", 0, `stroke="${W}" stroke-width="6"`) + `<g transform="rotate(28 100 62)">${E(100, 62, 14, 21, W)}${L("M100 41C93 52 107 70 100 83", 4.4, BLUE)}</g>`;
    out += at(i * 200, 14, G(S("M3 0H197L198 90C140 97 70 87 2 94Z", BLUE, LW, RJ) + `<g transform="translate(20 -4) scale(.8)">${art}</g>`, `class="sway" style="animation-delay:${r1(-i * 0.55)}s"`));
  }
  return out + B(-10, 5, 1220, 14, WOOD, 0, LW);
}

// ---------------------------------------------------------------- everything together
export function scene(env, { animate = true } = {}) {
  MOVE = animate;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const mood = look(env), p = person();
  const lampOn = mood.lamp, out = [];

  // room
  out.push(B(0, 0, 1200, 675, mood.wall));
  if (lampOn) out.push(E(600, 176, 330, 330, mood.glow, 0, 'opacity=".55"') + E(600, 176, 210, 210, mood.glow, 0, 'opacity=".6"') + E(1086, 168, 150, 150, mood.glow, 0, 'opacity=".5"'));
  else if (mood.sunbeam) out.push(P("M470 540L640 150H790L640 540Z", mood.glow, null, 0, `opacity="${mood.sunbeam}"`) + P("M680 540L830 150H880L740 540Z", mood.glow, null, 0, `opacity="${mood.sunbeam}"`));
  out.push(B(-10, 472, 1220, 80, mood.skirt, 0, 3.4));
  // window
  out.push(B(44, 110, 308, 336, W, 0, LW), G(view(env, mood, { rnd, MOVE }), 'clip-path="url(#pane)"'), L("M58 124H338V432H58Z", 3.6), B(192, 124, 12, 308, W, 0, 3.4), B(58, 262, 280, 11, W, 0, 3.4), B(28, 444, 340, 15, W, 2, LW));
  // plant
  out.push(at(96, 446, [[-60, 46], [-36, 62], [-12, 72], [14, 68], [38, 58], [62, 44]].map(([a, l]) => `<g transform="translate(0 -26) rotate(${a})">${S(`M0 0C-12 ${-l * 0.4} -8 ${-l * 0.8} 0 ${-l}C8 ${-l * 0.8} 12 ${-l * 0.4} 0 0Z`, "#3f9a63", 3.2)}${L(`M0 -4V${-l * 0.72}`, 2)}</g>`).join("") + S("M-19 0L-23 -30H23L19 0Z", W, 3.8, 'stroke-linejoin="round"') + L("M-21 -18H21", 3)));
  out.push(shelves(rnd));
  // lamps
  const lamp = (x, s) => `<g transform="translate(${x} 40)"><g class="lamp"><g transform="translate(0 80) scale(${s})">${L("M0 -90V2", 3.6)}${B(-9, 0, 18, 10, INK)}${E(0, 49, 19, 14, lampOn ? "#fff3c0" : W, 3)}${S("M-10 9H10C24 14 52 28 58 50H-58C-52 28 -24 14 -10 9Z", INK, LW, 'stroke-linejoin="round"')}${L("M-40 40C-36 32 -28 25 -20 21", 3, W, 'stroke-linecap="round"')}</g></g></g>`;
  out.push(lamp(600, 1), lamp(1086, 0.8));

  // him
  out.push(G(p.body, 'class="breath"'));
  out.push(follow(headPose, [0.5, 0.4, 0.35], head()));

  // counter
  out.push(S("M-10 540H1210V596H-10Z", W), B(-10, 596, 1220, 90, WOOD, 0, LW), L([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => `M${60 + i * 100} 600V680`).join(""), 2.6, WOOD_D));
  out.push(at(226, 578, timemore(), "scale(.92)"));
  out.push(E(311, 581, 46, 6, INK, 0, 'opacity=".16"') + cup(311, 580, W, 1.45, -1));
  out.push(brewer(), water(), dripperFront());

  // steam from the cone while it brews, and from the cup once it is served
  const steam = (list) => list.map(([d, delay, w]) => L(d, w, W, `class="steam" pathLength="100" stroke-linecap="round" style="animation-delay:${delay}s"`)).join("");
  out.push(during([[START + 2, START + 178]], steam([["M430 350C412 328 454 306 430 282C412 262 440 244 426 220", 0, 5], ["M474 348C494 326 458 304 482 280C498 262 472 242 486 218", -2.1, 4.4]]), 2));
  out.push(during([[LOOP - 6, LOOP - 0.5]], steam([["M311 528C299 512 325 498 311 480C301 466 317 454 309 440", -1, 4]]), 0.45, 0));


  // pouring arm: forearm and palm share one outline, then the kettle, then the fingers in front of the handle
  const grip = (b) => follow(kettle, [0.5, 0.5, 0.3], `<g transform="scale(${KS})">${b}</g>`);
  out.push(p.limb("arm", p.ink), grip(P(PALM_D, INK, INK, 10, RJ)), p.limb("arm", `fill="${W}"`), grip(P(PALM_D, W)), p.limb("fold", p.line(3)),
    p.limb("sleeve", `${p.black} clip-path="url(#near)"`), p.limb("hem", p.line(1.9, W)), p.limb("nick", p.line(1.9, W)));
  out.push(grip(buono() + grasp));
  out.push(cat());

  out.push(noren());
  if (mood.dim) out.push(B(0, 0, 1200, 675, "url(#dim)"));

  const css = `.sway{animation:sway 4s ease-in-out infinite alternate}@keyframes sway{from{transform:skewX(-1.2deg)}to{transform:skewX(1.4deg)}}
.lamp{animation:lamp 6s ease-in-out infinite alternate}@keyframes lamp{from{transform:rotate(-.8deg)}to{transform:rotate(.8deg)}}
.spin{animation:spin 1.8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
.flow{animation:flow .35s linear infinite}@keyframes flow{to{stroke-dashoffset:-34}}
.ring{animation:ring .9s ease-out infinite}@keyframes ring{from{transform:scale(.2);opacity:1}to{transform:scale(1);opacity:0}}
.pop{animation:pop 3.5s ease-in-out infinite}@keyframes pop{0%,100%{opacity:1}50%{opacity:.25}}
.steam{stroke-dasharray:56 104;stroke-dashoffset:-14;animation:steam 5.2s linear infinite}@keyframes steam{0%{stroke-dashoffset:60;opacity:0}20%{opacity:.95}70%{opacity:.7}100%{stroke-dashoffset:-96;opacity:0}}
.blink{animation:blink 5.3s linear infinite}@keyframes blink{0%,95%,98.5%,100%{transform:scale(1,1)}96.5%,97%{transform:scale(1.25,.12)}}
.purr{animation:purr 2s ease-in-out infinite alternate}@keyframes purr{from{transform:scale(1,1)}to{transform:scale(1.012,1.045)}}
.tail{animation:tail 6s ease-in-out infinite}@keyframes tail{0%,60%,100%{transform:rotate(0)}68%{transform:rotate(13deg)}78%{transform:rotate(-7deg)}88%{transform:rotate(5deg)}}
.ear{animation:ear 8s linear infinite}@keyframes ear{0%,90%,96%,100%{transform:rotate(0)}93%{transform:rotate(-16deg)}}
.breath{animation:breath 3.2s ease-in-out infinite alternate}@keyframes breath{from{transform:translate(0,0)}to{transform:translate(0,-1.3px)}}${mood.css}`.replace(/\n/g, "");
  const defs = `<clipPath id="near"><rect width="794" height="675"/></clipPath><clipPath id="room"><rect width="1200" height="675" rx="24"/></clipPath><clipPath id="pane"><rect x="58" y="124" width="280" height="308"/></clipPath><clipPath id="grip"><path d="M-27.800 -119H27.800L28.800 -71H-28.800Z"/></clipPath>
<clipPath id="lcd"><rect x="${X - 73}" y="567.5" width="146" height="19"/></clipPath><clipPath id="srv"><path d="${SERVER}"/></clipPath><clipPath id="bowl"><ellipse cx="${X}" cy="${RIM + 1}" rx="58" ry="15"/></clipPath>
<radialGradient id="dim" cx="620" cy="320" r="700" gradientUnits="userSpaceOnUse"><stop offset=".3" stop-color="#1a1f55" stop-opacity="0"/><stop offset="1" stop-color="#1a1f55" stop-opacity="${mood.dim}"/></radialGradient>${mood.defs}${p.defs}`.replace(/\n/g, "").replaceAll(".800", ".8");
  const title = `Brewing a Hario V60 in a Japanese café. Outside it is ${mood.words} in Gurugram, ${Math.round(env.temp)}°C.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675" role="img" aria-label="${title}">`
    + `${animate ? `<style>${css}</style>` : ""}<defs>${defs}</defs><g clip-path="url(#room)">${out.join("")}</g></svg>`;
}
