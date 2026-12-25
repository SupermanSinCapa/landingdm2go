import { createWorld } from './world.js';
import { createScroll } from './scroll.js';
import { createDesk } from './desk.js';
import { initTracking, trackOnce } from './track.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)'), native = matchMedia('(hover: none) and (pointer: coarse)').matches; if (native) root.classList.add('touch');
const stops = $$('.stop'), copies = stops.map((s) => $('.copy', s)), parts = copies.map((c) => [...c.children].map((el) => ({ el, far: +el.dataset.far })));
const canvas = $('#world'), world = createWorld(canvas, { small: native && Math.min(screen.width, screen.height) < 600 }), scroll = createScroll({ native });
let rests = stops.map((_, i) => i), W = 0, H = 0, shown = -1, last = performance.now(), drawn = '', dirty = true, live = -1, bolt = -1e4;
history.scrollRestoration = 'manual';

/** Which part of the trip a scroll position is: 0, 1, 2… with everything in between. */
const place = (y) => { for (let i = 1; i < rests.length; i++) if (y < rests[i]) return i - 1 + (y - rests[i - 1]) / (rests[i] - rests[i - 1]); return rests.length - 1; };

function size() {
  const w = root.clientWidth, h = canvas.parentElement.clientHeight; const turned = w !== W; if (!turned && Math.abs(h - H) < 2) return; W = w; H = h; rests = stops.map((s) => s.offsetTop); scroll.size(rests, root.scrollHeight - innerHeight);
  desk.size(w, h); world?.size(w, h, Math.min(devicePixelRatio || 1, w < 900 ? 2 : 1.5)); dirty = true;
}

const miles = $('#h-miles'), stage = $('#h-stage'), pay = $('#h-pay'), way = $('#h-way'), dot = $('#h-dot'), length = way.getTotalLength(), GONE = [0.015, 0.05, 0.2, 0.55, 0.9, 0.95, 1], MILES = [0, 0, 44, 880, 1197], bar = $('.hud'), shade = $('.shade');
const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };
function hud(t) {
  const i = Math.min(stops.length - 1, Math.round(t)); set(stage, stops[i].dataset.stage); const m = Math.min(MILES.length - 1.001, t), k = Math.floor(m); set(miles, Math.round(MILES[k] + (MILES[k + 1] - MILES[k]) * ease(0.05, 0.95, m - k)).toLocaleString('en-US')); shade.style.opacity = (1 - 0.85 * ease(4.2, 4.42, t) * (1 - ease(4.58, 4.84, t))).toFixed(3); bar.style.opacity = (1 - ease(5.95, 6.3, t)).toFixed(3); bar.style.visibility = t > 6.3 ? 'hidden' : ''; const p = ease(1.45, 1.98, t); set(pay, p > 0 ? `$${(desk.rate * p).toFixed(2)}` : '\u2013');
  const a = Math.floor(clamp(t, 0, GONE.length - 1.001)), g = GONE[a] + (GONE[a + 1] - GONE[a]) * clamp(t - a); way.style.strokeDasharray = `${g} 1`; const q = way.getPointAtLength(g * length); dot.setAttribute('cx', q.x.toFixed(1)); dot.setAttribute('cy', q.y.toFixed(1));
}
/** The copy hangs in the same air as the truck: it comes from far away and goes past the lens. */
function words(t) {
  parts.forEach((list, i) => { const d = t - i, on = d > -0.55 && d < 0.22; copies[i].classList.toggle('on', on); if (!on) return;
    list.forEach(({ el, far }, n) => { const o = d < 0 ? ease(-0.46 + n * 0.05, -0.1 + n * 0.025, d) : 1 - ease(0.03, 0.2, d), s = calm.matches ? 1 : Math.exp(d < 0 ? d * 0.55 * far : d * 1.5); el.style.opacity = o.toFixed(3); el.style.transform = Math.abs(s - 1) < 0.0005 ? '' : `scale(${s.toFixed(4)})`; }); });
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; let t = place(scroll.tick(dt, now)); if (calm.matches) t = Math.round(t);
  const turned = desk.tick(dt), age = now - bolt, flash = age < 900 ? Math.exp(-age / 60) + 0.7 * Math.exp(-(((age - 210) / 90) ** 2)) : 0; if (flash) dirty = true;
  if (turned && t === shown && !dirty) desk.place(t);
  if (t !== shown || dirty) { world?.render(t, { flash }); words(t); desk.place(t); hud(t); if (Math.abs(t - Math.round(t)) < 0.12) { if (Math.round(t) === 3 && shown !== t && Math.abs(shown - 3) >= 0.12 && !calm.matches) bolt = now; desk.play(Math.round(t)); } shown = t; dirty = false; const i = Math.round(t); if (i !== live) { live = i; trackOnce('scene_view', { scene: stops[i].dataset.stage }); } }
}

let painted = 0; const desk = createDesk({ calm: calm.matches, world, onRate: () => { cancelAnimationFrame(painted); painted = requestAnimationFrame(() => { letters(); dirty = true; }); } });
/** The rate per mile, painted on the road. */
function letters() { world?.sign((g, w) => { g.fillStyle = '#f4efe2'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '700 330px Sora, Arial'; g.fillText(`$${desk.rate.toFixed(2)}`, w / 2, 560, w * 0.96); g.font = '700 150px Sora, Arial'; g.fillText('A MILE', w / 2, 860, w * 0.7); }); }
initTracking(); size(); addEventListener('resize', size); addEventListener('orientationchange', size); words(0); hud(0);
$('.logo').addEventListener('click', (e) => { e.preventDefault(); scroll.to(0); });
$$('a[href="#pricing"], a[href="#questions"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); scroll.to(stops.indexOf($(a.hash))); }));
addEventListener('focusin', (e) => { const i = copies.findIndex((c) => c.contains(e.target)); if (i >= 0 && Math.round(place(scrollY)) !== i && e.target.matches(':focus-visible')) scroll.to(i); });
if (world) {
  document.fonts.load('700 100px Sora', '$0123456789. A MILE').catch(() => {}).then(() => { letters(); dirty = true; });
  world.ready[0].then(() => { world.render(Math.max(0, shown)); dirty = true; canvas.classList.add('on'); }).catch((e) => console.warn('photo', e.message)); world.ready.slice(1).forEach((r, i) => r.then(() => { for (const t of [[0.6, 1], [1.3, 1.7, 2]][i] || [i + 0.35, i + 0.7, i + 1]) world.render(t); world.render(Math.max(0, shown)); dirty = true; }, () => {}));
  // (each place is drawn once beforehand, so the first turn of the wheel doesn't stumble)
  world.ready[3].then(desk.pictures, desk.pictures);
  world.ready.at(-1).then(() => { root.classList.add('all'); }).catch((e) => console.warn('photo', e.message));
} else desk.pictures();
document.fonts.ready.then(() => { desk.size(W, H); desk.warm(); });
requestAnimationFrame(frame);
