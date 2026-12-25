/** From the storm to the last picture. Every change of place goes through something that's really there:
 *  headlights far down the road, headlights that turn out to be the windows of two dock doors, a door that opens, daylight, and a frame. */
import { REST, STORM, DOCK, AISLE, YARD, DUSK, FRAMED } from './scenes.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix2 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
/** Put the point `at` of a photo on the spot `on` of a w by h screen, without leaving any of it bare (unless `loose`). */
const hang = (s, w, h, k, at, on, loose) => { let o = [on[0] - at[0] * k, on[1] - at[1] * k]; if (!loose) o = [clamp(o[0], Math.min(0, w - s.w * k), 0), clamp(o[1], Math.min(0, h - s.h * k), 0)]; return { k, o }; };

export function createLater({ gl, T, M, PHOTO, mesh, land, body, draw, common, seen, glow, target, only, all, screen, leave }) {
  const NIGHT = [7 / 255, 21 / 255, 32 / 255];
  M.storm = land(STORM); M.stormTruck = body(STORM, [24, 28]); M.dock = land(DOCK); M.aisle = land(AISLE); M.yard = land(YARD); M.dusk = land(DUSK); M.door = mesh(DOCK.door[0], DOCK.door[1], DOCK.door[0] + DOCK.door[2], DOCK.door[1] + DOCK.door[3], 1, 1, () => 1 / DOCK.wall);
  const load = (get) => { const m = { mirror: true }; return [() => Promise.all([get('storm-place', m), get('storm-truck')]), () => Promise.all([get('dock-place', m), get('dock-door'), get('aisle', m)]), () => get('yard', m), null, null, () => get('dusk', m), null, null].map((g) => g || (() => {})); };
  const put = (m, s, eye, view, tex, crop, alpha, gain, soft) => { gl.useProgram(PHOTO.p); if (alpha < 1 || crop !== true) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND); common(PHOTO, s, eye, view, T[tex], crop === true ? all(s) : crop, alpha, gain); if (soft) gl.uniform1f(PHOTO.u.soft, soft); draw(m); };

  /* ---- how each photo hangs on this screen when it stands still ---- */
  const views = {
    storm: (w, h, tall) => (tall ? hang(STORM, w, h, Math.max(h / STORM.h * 1.04, (w * 0.5) / 1700), STORM.base, [w * 0.5, h * 0.62], true) : hang(STORM, w, h, Math.max((w / STORM.w) * 1.1, (h / STORM.h) * 1.02), STORM.base, [w * 0.5, h * 0.925])),
    dock: (w, h, tall) => hang(DOCK, w, h, tall ? Math.max((w * 0.84) / 2515, (h / DOCK.h) * 0.6) : Math.max(w / DOCK.w, h / DOCK.h) * 1.03, [2712, 2342], [w * 0.5, h * 0.52], tall),
    aisle: (w, h, tall) => hang(AISLE, w, h, Math.max(w / AISLE.w, h / AISLE.h) * (tall ? 1.02 : 1.05), AISLE.c, [w * 0.5, h * (tall ? 0.55 : 0.5)]),
    yard: (w, h, tall) => hang(YARD, w, h, Math.max(w / YARD.w, h / YARD.h) * (tall ? 1.12 : 1.06), tall ? [1590, 1700] : [0, 1030], tall ? [w * 0.5, h * 0.62] : [0, h * 0.3]),
    dusk: (w, h, tall) => hang(DUSK, w, h, Math.max(w / DUSK.w, h / DUSK.h) * (tall ? 1.1 : 1.12), tall ? [2820, 2500] : [2820, 2620], tall ? [w * 0.5, h * 0.66] : [w * 0.69, h * 0.66]),
  };
  const NEAR = () => (screen().tall ? 0.72 : 1); // on a phone the truck stops a little further down the road
  const horizon = (s, v) => [s.c[0] * v.k + v.o[0], s.c[1] * v.k + v.o[1]];

  /* ---- 2 to 3: two lights far down the road, and it's our truck ---- */
  function toStorm(u, { flash = 0 }) {
    const { W, H, tall } = screen(), v = views.storm(W, H, tall), hz = horizon(STORM, v), over = ease(0.34, 0.6, u); if (over < 1) leave(u, hz);
    const day = mix(0.22, 1, ease(0.36, 0.86, u)); if (over > 0) put(M.storm, STORM, [0, 0, mix(-1.1, 0, ease(0.3, 1, u))], v, 'storm-place', true, over, day * (1 + flash * 0.75));
    const p = clamp((u - 0.1) / 0.9), s = NEAR() * Math.pow(0.07 / NEAR(), Math.pow(1 - p, 1.25)), eye = [0, 0, STORM.front * (1 - 1 / s)], seenAt = ease(0.1, 0.2, u); if (seenAt <= 0) return;
    put(M.stormTruck, STORM, eye, v, 'storm-truck', STORM.crop, ease(0.16, 0.34, u), mix(0.12, 1.12, ease(0.3, 0.9, u)) * (1 + flash * 0.4)); const L = STORM.lamps.map(([x, y]) => seen(STORM, eye, v, x, y, STORM.front));
    glow(L, seenAt * mix(0.95, 0.1, ease(0.45, 1, u)), 0, 0.03 + 0.2 * Math.pow(s, 0.8));
  }

  /* ---- 3 to 4: the headlights come at us, and they're the windows of doors seven and eight ---- */
  const MEET = 0.34, DEEP = 1.3; // DEEP: how far into the aisle we come to rest
  function toDock(u, { flash = 0 }) {
    const { W, H, tall } = screen(), sv = views.storm(W, H, tall), dv = views.dock(W, H, tall), win = DOCK.windows.map(([x, y]) => [x * dv.k + dv.o[0], y * dv.k + dv.o[1]]), over = ease(0.25, 0.39, u);
    let L = null;
    if (over < 1) {
      const m = [(STORM.lamps[0][0] + STORM.lamps[1][0]) / 2, STORM.lamps[0][1]], wide = (STORM.lamps[1][0] - STORM.lamps[0][0]) * sv.k, big = (win[1][0] - win[0][0]) / wide, p = clamp(u / MEET), S = NEAR(), s = S * Math.exp(Math.log(big / S) * Math.pow(p, 1.35) * (u > MEET ? 1 + (u - MEET) * 2 : 1)), g = 1 - 1 / s, g0 = 1 - 1 / S, G = (g - g0) / (1 - g0);
      const at = [((m[0] - STORM.c[0]) * STORM.front) / STORM.f, ((m[1] - STORM.c[1]) * STORM.front) / STORM.f], eye = [at[0] * G, at[1] * G, STORM.front * g], from = seen(STORM, [0, 0, STORM.front * g0], sv, m[0], m[1], STORM.front), now = seen(STORM, eye, sv, m[0], m[1], STORM.front), to = [(win[0][0] + win[1][0]) / 2, win[0][1]], q = Math.pow(p, 1.35), v = { k: sv.k, o: [sv.o[0] + mix(from[0], to[0], q) - now[0], sv.o[1] + mix(from[1], to[1], q) - now[1]] }, dim = 1 - 0.5 * ease(0.1, 0.36, u);
      put(M.storm, STORM, eye, v, 'storm-place', true, 1, dim * (1 + flash * 0.75)); put(M.stormTruck, STORM, eye, v, 'storm-truck', STORM.crop, 1, 1.12 * dim * (1 + flash * 0.4)); L = STORM.lamps.map(([x, y]) => seen(STORM, eye, v, x, y, STORM.front));
    }
    const av = views.aisle(W, H, tall), D0 = DOCK.wall, w = clamp((u - 0.34) / 0.6), D = D0 * Math.exp(-(0.35 * w + 3.3 * w * w * w)), g = 1 - D / D0, c = [DOCK.door[0] + DOCK.door[2] / 2, DOCK.door[1] + DOCK.door[3] * 0.52], at = [((c[0] - DOCK.c[0]) * D0) / DOCK.f, ((c[1] - DOCK.c[1]) * D0) / DOCK.f], eye = [at[0] * g, at[1] * g, D0 - D];
    const w0 = [c[0] * dv.k + dv.o[0], c[1] * dv.k + dv.o[1]], mid = mix2(w0, [W / 2, H / 2], ease(0.1, 0.8, w)), w1 = seen(DOCK, eye, dv, ...c, D0), v = { k: dv.k, o: [dv.o[0] + mid[0] - w1[0], dv.o[1] + mid[1] - w1[1]] };
    if (over > 0) {
      const A = seen(DOCK, eye, v, DOCK.door[0], DOCK.door[1], D0), B = seen(DOCK, eye, v, DOCK.door[0] + DOCK.door[2], DOCK.door[1] + DOCK.door[3], D0), open = ease(0.37, 0.66, u), filled = A[0] <= 0 && A[1] <= 0 && B[0] >= W && B[1] >= H, lit = mix(0.5, 0.86, ease(0.3, 0.55, u));
      if (!filled) put(M.dock, DOCK, eye, v, 'dock-place', true, over, lit);
      if (open > 0) { const hx = Math.min(B[0] - A[0], W) / 2, hy = Math.min(B[1] - A[1], H) / 2, back = 0.82 * Math.max(0, Math.min(2 * ((AISLE.w - AISLE.c[0]) * av.k / hx - 1), 3.6 * ((AISLE.h - AISLE.c[1]) * av.k / hy - 1))) * (1 - ease(0.62, 0.86, u)); only(filled ? null : [...A, ...B]); put(M.aisle, AISLE, [0, 0, DEEP * ease(0.5, 1, u) - back], { k: av.k, o: [mid[0] + av.o[0] - W / 2, mid[1] + av.o[1] - H / 2] }, 'aisle', true, 1, mix(0.45, 0.72, ease(0.45, 0.9, u))); only(); }
      if (open < 1 && !filled) { const [x, y, dw, dh] = DOCK.door; only([...A, ...B]); put(M.door, DOCK, eye, v, 'dock-door', [x, y - dh * open, dw, dh], over, lit); only(); }
      if (!L) L = DOCK.windows.map(([x, y], i) => seen(DOCK, eye, v, x, i ? y : y - DOCK.door[3] * open, D0));
    }
    const f = u < MEET ? mix(0.1, 1.1, ease(0.02, MEET, u)) : 1.1 * (1 - ease(MEET, 0.62, u)); if (f > 0.004) glow(L, f, f * 0.05, mix(0.23, 0.5, ease(0, MEET, u)));
  }

  /* ---- 4 to 5: down the aisle and out into the daylight ---- */
  let yardNow = null; const lift = (u) => ({ eye: [0, mix(11, 0, ease(0.36, 1, u)), mix(-6, 0, ease(0.36, 1, u))] });
  function toYard(u) {
    const { W, H, tall } = screen(), over = ease(0.44, 0.62, u), av = views.aisle(W, H, tall), go = clamp(u / 0.62), D = (AISLE.end - DEEP) * Math.exp(-(0.35 * go + 1.75 * go * go)), hz = horizon(AISLE, av);
    if (over < 1) put(M.aisle, AISLE, [0, 0, AISLE.end - D], av, 'aisle', true, 1, 0.72);
    if (over > 0) { const v = views.yard(W, H, tall), { eye } = lift(u); put(M.yard, YARD, eye, v, 'yard', true, over, mix(1.7, 1, ease(0.44, 0.9, u))); }
    const f = u < 0.5 ? ease(0.08, 0.5, u) : 1 - ease(0.5, 0.74, u); if (f > 0.004) glow([hz, hz], f * 0.95, f * f * 0.16, mix(0.1, 0.8, ease(0.05, 0.56, u)), [0.9, 0.97, 1.08]);
  }

  /* ---- 5 to 7: the trip ends up as a picture ---- */
  let rects = { wide: [0, 0, 1, 1], card: [0, 0, 1, 1] };
  const crop = ([x, y, bw, bh], w, h) => { const k = Math.max(w / bw, h / bh); return { k, o: [w / 2 - (x + bw / 2) * k, h / 2 - (y + bh / 2) * k] }; };
  const where = (t) => { const { W, H } = screen(), u = t - 5; return u <= 1 ? mix2([0, 0, W, H], rects.wide, ease(0.02, 0.96, u)) : mix2(rects.wide, rects.card, ease(0, 0.66, u - 1)); };
  function toFrame(t) {
    const { W, H, tall } = screen(), u = t - 5, [x, y, w, h] = where(t), over = ease(0.26, 0.6, u), box = u <= 1 ? FRAMED.wide : mix2(FRAMED.wide, FRAMED.card, ease(0, 0.66, u - 1));
    gl.clearColor(...NIGHT, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    const haze = ease(0.1, 0.8, u) * 0.26; put(M.restPlace, REST, [0, 0, 0], crop(FRAMED.wide, W * 1.25, H * 1.25), 'rest-place', true, haze, 1, 6.5); // the light of the picture on the wall
    if (u > 1.72) return; // from here on it's a card
    target(x, y, w, h);
    if (over < 1) { const yv = views.yard(W, H, tall), f = Math.max(w / W, h / H), v = { k: yv.k * f, o: [(yv.o[0] - W / 2) * f + w / 2, (yv.o[1] - H / 2) * f + h / 2] }; put(M.yard, YARD, [0, 0, 5 * u], v, 'yard', true, 1, 1); }
    if (over > 0) { const v = crop(box, w, h); put(M.restPlace, REST, [0, 0, 0], v, 'rest-place', true, over, 1); put(M.restTruck, REST, [0, 0, 0], v, 'rest-truck', REST.crop, over, 1); }
    target();
  }

  /* ---- 7 to the end: the same road, at the end of the day ---- */
  function toDusk(t) {
    const { W, H, tall } = screen(), u = t - 7, over = ease(0.06, 0.46, u), v = views.dusk(W, H, tall), gain = t < 8 ? mix(0.35, 0.72, ease(0.06, 0.44, u)) - 0.32 * ease(0.5, 0.96, u) : t < 9 ? mix(0.4, 0.26, ease(0, 1, t - 8)) + 0.2 * ease(0.1, 0.45, t - 8) * (1 - ease(0.5, 0.95, t - 8)) : mix(0.26, 1.04, ease(0.1, 1, t - 9));
    gl.clearColor(...NIGHT, 1); gl.clear(gl.COLOR_BUFFER_BIT); if (over < 1) { put(M.restPlace, REST, [0, 0, 0], crop(FRAMED.wide, W * 1.25, H * 1.25), 'rest-place', true, 0.26 * (1 - over), 1, 6.5); }
    const z = 9 * (1 - Math.exp(-0.45 * u)), at = seen(DUSK, [0, 0, z], v, 2820, 2620, 51), was = [2820 * v.k + v.o[0], 2620 * v.k + v.o[1]]; put(M.dusk, DUSK, [0, 0, z], { k: v.k, o: [v.o[0] + was[0] - at[0], v.o[1]] }, 'dusk', true, over, gain);
  }

  return {
    load,
    render(t, fx) { target(); only(); if (t <= 3) toStorm(t - 2, fx); else if (t <= 4) toDock(t - 3, fx); else if (t <= 5) toYard(t - 4); else if (t <= 7) toFrame(t); else toDusk(t); },
    /** Where the picture hangs: beside the last words of the trip, and as the first of the cards. */
    frame(wide, card) { if (wide) rects = { wide, card }; return where; },
    /** A spot of the yard photo, on the screen. */
    spot(x, y, t) { const { W, H, tall } = screen(), v = views.yard(W, H, tall), z = 1 / YARD.place(x, y), { eye } = lift(clamp(t - 4)); return seen(YARD, eye, v, x, y, z); },
  };
}
