// What is outside the window: Gurugram, right now.
// env = { time, sunrise, sunset (ms), code (WMO), cloud %, rain mm, wind km/h, visibility m, temp °C }

const URL_ = "https://api.open-meteo.com/v1/forecast?latitude=28.4595&longitude=77.0266"
  + "&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,visibility"
  + "&daily=sunrise,sunset&timezone=Asia%2FKolkata&forecast_days=1";
const ist = (s) => Date.parse(s + ":00+05:30");

/** Live weather from Open-Meteo (free, no key). */
export async function gurugram(now = Date.now()) {
  const res = await fetch(URL_, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Open-Meteo answered ${res.status}`);
  const { current: c, daily: d } = await res.json();
  return { time: now, sunrise: ist(d.sunrise[0]), sunset: ist(d.sunset[0]), code: c.weather_code, cloud: c.cloud_cover, rain: c.precipitation, wind: c.wind_speed_10m, visibility: c.visibility, temp: c.temperature_2m };
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const blend = (a, b, u) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * u).toString(16).padStart(2, "0")).join("");
const MIN = 60000;

//            wall       skirting   lamplight  sky top    sky low    buildings  lit windows
const PHASE = {
  night:  ["#a3a6dc", "#8488c4", "#ffe7a0", "#141a42", "#303a7c", "#39417f", 0.55],
  dawn:   ["#f7d3cf", "#e9b5b4", "#ffe9b8", "#7d8fd0", "#ffcdb0", "#a79fce", 0.25],
  day:    ["#ffe5a8", "#f5cd7c", "#fff6d6", "#6fbdf3", "#d5eefd", "#ffffff", 0],
  golden: ["#ffcda6", "#f3ab7d", "#fff0bf", "#ff9a6c", "#ffdf95", "#ffd9bd", 0.12],
  dusk:   ["#d9b4dc", "#bb8fc2", "#ffe7a0", "#3f4593", "#f59384", "#5f5a9c", 0.5],
};

function phase(e) {
  const { time: t, sunrise: a, sunset: b } = e;
  if (t < a - 35 * MIN || t > b + 40 * MIN) return "night";
  if (t < a + 30 * MIN) return "dawn";
  if (t < b - 70 * MIN) return "day";
  return t < b ? "golden" : "dusk";
}
export function kind(e) {
  const c = e.code;
  if (c >= 95) return "storm";
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "snow";
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return "rain";
  if (c >= 51 && c <= 57) return "drizzle";
  if (c === 45 || c === 48) return "fog";
  if (e.visibility < 3500) return "haze"; // Delhi NCR winter smog is not a WMO "fog" code
  return c === 3 || e.cloud > 84 ? "overcast" : c === 2 || e.cloud > 35 ? "cloudy" : "clear";
}
const WORDS = { storm: "a thunderstorm", snow: "snow", rain: "rain", drizzle: "a drizzle", fog: "fog", haze: "haze", overcast: "overcast", cloudy: "partly cloudy", clear: "clear" };
const WHEN = { night: "at night", dawn: "at sunrise", day: "by day", golden: "before sunset", dusk: "at dusk" };

/** Colours and room light for this moment. */
export function look(env) {
  const ph = phase(env), k = kind(env), dark = ph === "night" || ph === "dusk";
  let [wall, skirt, glow, top, low, bld, lit] = PHASE[ph];
  const grey = { storm: 0.75, rain: 0.6, drizzle: 0.5, snow: 0.45, fog: 0.55, haze: 0.7, overcast: 0.5, cloudy: 0.12, clear: 0 }[k];
  const sky = dark ? (ph === "dusk" ? "#4a4c78" : "#2a3054") : k === "haze" ? "#dcc9a8" : k === "storm" ? "#66748c" : "#a9b8c6";
  top = blend(top, sky, grey); low = blend(low, dark ? "#4b5280" : k === "haze" ? "#f0dfbe" : "#d4dde4", grey);
  bld = blend(bld, dark ? "#3a4170" : "#cfd8df", grey * 0.7);
  if (!dark) { wall = blend(wall, "#cfd6dc", grey * 0.55); skirt = blend(skirt, "#aab4bd", grey * 0.55); }
  const gloomy = ["storm", "rain", "fog"].includes(k);
  if (gloomy && !dark) lit = Math.max(lit, 0.3);
  return {
    ph, k, dark, wall, skirt, glow, top, low, bld, lit,
    lamp: dark || gloomy || ph === "dawn",
    sunbeam: !dark && (k === "clear" || k === "cloudy") ? (ph === "golden" ? 0.55 : 0.5) : 0,
    dim: { night: 0.5, dusk: 0.34, dawn: 0.12, day: 0, golden: 0.06 }[ph] + (gloomy && !dark ? 0.14 : 0),
    words: `${WORDS[k]} ${WHEN[ph]}`,
    defs: `<linearGradient id="sky" x1="0" y1="124" x2="0" y2="400" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient>`,
    css: `@keyframes drift{from{transform:translate(0,0)}to{transform:translate(360px,0)}}@keyframes fall{to{transform:translate(var(--dx),330px)}}@keyframes twinkle{50%{opacity:.25}}`
      + `@keyframes metro{0%,6%{transform:translate(-330px,0)}44%,100%{transform:translate(360px,0)}}@keyframes flash{0%,91%,93.5%,96%,100%{opacity:0}92%,95%{opacity:.85}}@keyframes bank{from{transform:translate(-26px,0)}to{transform:translate(26px,0)}}`
      + `@keyframes bead{0%{transform:translate(0,0);opacity:0}8%{opacity:1}55%{transform:translate(0,30px)}92%{opacity:1}100%{transform:translate(0,150px);opacity:0}}`,
  };
}

const INK = "#141414";
const n = (v) => String(Math.round(v * 10) / 10);

/** Share of the moon lit tonight, and whether it is growing. */
function moon(t) {
  const age = ((((t / 86400000 - 10962.76) % 29.530589) + 29.530589) % 29.530589) / 29.530589;
  return { lit: (1 - Math.cos(2 * Math.PI * age)) / 2, waxing: age < 0.5 };
}

/** The view itself, drawn inside x 58..338, y 124..432. */
export function view(env, m, { rnd, MOVE }) {
  const o = [`<rect x="58" y="124" width="280" height="308" fill="url(#sky)"/>`], k = m.k;
  const run = (css) => (MOVE ? ` style="animation:${css}"` : "");
  const veil = ["rain", "storm", "overcast", "fog", "snow"].includes(k);

  // sun or moon, where it really is between rising and setting
  const day = env.time >= env.sunrise - 10 * MIN && env.time <= env.sunset + 10 * MIN;
  if (day && !veil) {
    const p = (env.time - env.sunrise) / (env.sunset - env.sunrise), x = 76 + p * 196, y = 258 - Math.sin(Math.PI * Math.min(1, Math.max(0, p))) * 100;
    o.push(`<circle cx="${n(x)}" cy="${n(y)}" r="21" fill="${m.ph === "day" ? "#ffd23f" : "#ff6b3d"}"${k === "haze" ? ' opacity=".7"' : ` stroke="${INK}" stroke-width="3.400"`}/>`.replace(".400", ".4"));
    if (k !== "haze" && m.ph === "day") {
      let d = "";
      for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; d += `M${n(x + 28 * Math.cos(a))} ${n(y + 28 * Math.sin(a))}L${n(x + 36 * Math.cos(a))} ${n(y + 36 * Math.sin(a))}`; }
      o.push(`<path d="${d}" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`);
    }
  }
  if (!day && !veil && k !== "drizzle") {
    for (let i = 0; i < 22; i++) o.push(`<circle cx="${n(64 + rnd() * 268)}" cy="${n(130 + rnd() * 140)}" r="${n(1 + rnd() * 1.1)}" fill="#fff"${i % 3 ? "" : run(`twinkle ${n(2 + rnd() * 3)}s ease-in-out infinite`)}/>`);
    const { lit, waxing } = moon(env.time), r = 19, rx = r * Math.abs(1 - 2 * lit), s = waxing ? 1 : 0, inner = lit > 0.5 ? s : 1 - s;
    o.push(`<circle cx="268" cy="178" r="${r}" fill="${m.top}" opacity=".6"/><path d="M268 ${178 - r}A${r} ${r} 0 0 ${s} 268 ${178 + r}A${n(rx)} ${r} 0 0 ${inner} 268 ${178 - r}Z" fill="#fff3c4"/>`);
  }

  // clouds: as many as the real cloud cover
  const cloud = (x, y, s, fill, dur) => {
    const d = "M-44 12C-60 12 -60 -8 -42 -8C-40 -26 -14 -30 -6 -16C4 -26 24 -20 24 -7C44 -10 48 12 32 12Z";
    const one = (dx) => `<path transform="translate(${n(x + dx)} ${n(y)}) scale(${s})" d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${n(3.2 / s)}" stroke-linejoin="round"/>`;
    return `<g${run(`drift ${dur}s linear infinite`)}>${one(-360)}${one(0)}</g>`;
  };
  const many = { clear: 0, haze: 0, fog: 0, cloudy: 3, overcast: 6, drizzle: 5, rain: 6, storm: 7, snow: 5 }[k] || (env.cloud > 15 && k === "clear" ? 1 : 0);
  const cf = m.dark ? "#6e76ab" : k === "storm" ? "#8793a6" : ["rain", "drizzle", "overcast"].includes(k) ? "#eef2f5" : "#ffffff";
  for (let i = 0; i < many; i++) o.push(cloud(70 + ((i * 137) % 290), 152 + ((i * 53) % 84), 0.72 + ((i * 7) % 5) / 8, cf, Math.round(Math.max(60, 260 - env.wind * 7) + i * 23)));
  if (k === "storm") o.push(`<g opacity="0"${run("flash 7s linear infinite")}><rect x="58" y="124" width="280" height="308" fill="#fff" opacity=".5"/><path d="M250 196L226 242H244L230 286L272 230H252L268 196Z" fill="#ffe45c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>`);

  // Gurugram: glass towers, the Gateway Tower prow, and the Rapid Metro on its viaduct
  const tower = (x, y, w, c = m.bld, cols = 3, rows = 8) => {
    let win = "", on = "";
    const gx = w / (cols + 0.6), gy = 15;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const r = `M${n(x + gx * (i + 0.42))} ${n(y + 11 + j * gy)}h${n(gx * 0.55)}v7h${n(-gx * 0.55)}z`;
      if (rnd() < m.lit) on += r; else win += r;
    }
    return `<path d="M${x} ${y}h${w}V440h${-w}z" fill="${c}" stroke="${INK}" stroke-width="3.2"/>${win ? `<path d="${win}" fill="${m.dark ? "#232a5c" : "#9fc6e6"}"/>` : ""}${on ? `<path d="${on}" fill="#ffd766"/>` : ""}`;
  };
  o.push(tower(62, 268, 40), tower(98, 236, 44, m.bld, 3, 9), tower(214, 250, 38, m.bld, 3, 8), tower(296, 262, 46, m.bld, 3, 8));
  o.push(`<path d="M146 440V232C168 236 186 262 190 300V440Z" fill="${m.dark ? "#4a55a0" : "#8cc4ec"}" stroke="${INK}" stroke-width="3.200" stroke-linejoin="round"/><path d="M146 256C164 259 178 278 184 298M146 280C162 283 178 294 188 312M146 304H190M146 326H190" fill="none" stroke="${INK}" stroke-width="2"/>`.replace(".200", ".2"));
  o.push(tower(252, 214, 38, m.bld, 2, 11), `<path d="M271 214v-20" stroke="${INK}" stroke-width="3"/>`);
  o.push(`<g${run("metro 26s linear infinite")}><rect x="70" y="336" width="190" height="25" rx="6" fill="#fff" stroke="${INK}" stroke-width="3.2"/><path d="M78 342h22v9h-22zM106 342h22v9h-22zM140 342h22v9h-22zM168 342h22v9h-22zM202 342h22v9h-22zM230 342h22v9h-22z" fill="${m.dark ? "#ffd766" : "#9fc6e6"}"/><path d="M70 355H260M134 336v25M196 336v25" stroke="#e8412c" stroke-width="3"/></g>`);
  o.push(`<path d="M50 362H346V373H50Z" fill="#fff" stroke="${INK}" stroke-width="3.2"/><path d="M84 374h13l-2 66h-9zM178 374h13l-2 66h-9zM272 374h13l-2 66h-9z" fill="#fff" stroke="${INK}" stroke-width="3"/>`);
  const leaf = m.dark ? "#2f6b57" : "#57ad72";
  for (const [x, y, r] of [[70, 420, 24], [124, 426, 20], [156, 420, 22], [222, 424, 23], [252, 430, 18], [312, 420, 25], [338, 428, 20]])
    o.push(`<path d="M${x - r} ${y + 6}C${x - r - 8} ${y - 8} ${x - r + 4} ${y - r} ${x - 4} ${y - r + 2}C${x + 8} ${y - r - 6} ${x + r + 4} ${y - 10} ${x + r} ${y + 6}V444H${x - r}Z" fill="${leaf}" stroke="${INK}" stroke-width="3"/>`);

  // air and water
  if (k === "fog" || k === "haze") {
    const c = k === "fog" ? (m.dark ? "#8d94bd" : "#f2f5f7") : m.dark ? "#8b82a0" : "#f0dcb4";
    o.push(`<rect x="58" y="124" width="280" height="308" fill="${c}" opacity="${k === "fog" ? 0.45 : 0.32}"/>`);
    (k === "fog" ? [250, 296, 340, 388, 424] : [300, 372]).forEach((y, i) => o.push(`<rect x="20" y="${y}" width="360" height="${18 + (i % 2) * 8}" rx="13" fill="${c}" opacity="${k === "fog" ? 0.78 : 0.5}"${run(`bank ${9 + i * 2}s ease-in-out ${-i * 3}s infinite alternate`)}/>`));
  }
  const falling = (cnt, draw, dur, dx, attrs) => {
    let d = "";
    for (let i = 0; i < cnt; i++) { const x = 40 + rnd() * 340, y = rnd() * 330; for (const q of [-1, 0]) d += draw(x + (q ? -dx : 0), 110 + y + q * 330); }
    return `<path d="${d}" ${attrs}${MOVE ? ` style="--dx:${n(dx)}px;animation:fall ${dur}s linear infinite"` : ""}/>`;
  };
  if (["rain", "drizzle", "storm"].includes(k)) {
    const heavy = k === "storm" || env.rain > 2.5 || env.code === 65 || env.code === 82, dx = -Math.min(120, 14 + env.wind * 2.4), q = k === "drizzle" ? 10 : heavy ? 24 : 17;
    const drop = (x, y) => `M${n(x)} ${n(y)}l${n((dx / 330) * q)} ${q}`, c = m.dark ? "#c9d6ff" : "#2b58b8";
    o.push(falling(k === "drizzle" ? 26 : heavy ? 62 : 42, drop, k === "drizzle" ? 1.5 : heavy ? 0.62 : 0.85, dx, `stroke="${c}" stroke-width="${heavy ? 2.8 : 2.3}" stroke-linecap="round" fill="none"`));
    [[88, 150], [150, 236], [176, 142], [240, 196], [296, 148], [322, 240], [118, 300]].forEach(([x, y], i) => o.push(`<path d="M${x} ${y}c3 5 4 7 4 9a4 4 0 0 1-8 0c0-2 1-4 4-9z" fill="#fff" stroke="${INK}" stroke-width="1.6"${run(`bead ${7 + (i % 3) * 2}s cubic-bezier(.5,0,.8,.6) ${n(-i * 1.37)}s infinite`)}/>`));
  }
  if (k === "snow") o.push(falling(46, (x, y) => `M${n(x)} ${n(y)}h.1`, 6, -40, `stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"`));
  return o.join("");
}
