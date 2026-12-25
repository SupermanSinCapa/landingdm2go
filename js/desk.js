/** Everything on the page that answers to the visitor: the rate, the rate con, the paperwork, the trucks, the cards, the price and the answers. */
import { track, trackOnce } from './track.js';

const $ = (id) => document.getElementById(id), $$ = (s, r = document) => [...r.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const usd = (n, d = 0) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const LOAD = { miles: 1197, offer: 3900, mpg: 6.5, diesel: 5.015 }, PLANS = { starter: { month: 59, year: 590, name: 'Starter' }, pro: { month: 99, year: 990, name: 'Pro' } };

export function createDesk({ calm, world, onRate }) {
  /* ---- 3. the rate con fills in the load ---- */
  const box = $('extract'), pdf = $('pdf'), scan = box.querySelector('.scan'), msg = $('x-msg'), rows = $$('[data-t]', box).map((to) => ({ to, text: to.textContent, from: box.querySelector(`[data-f=${to.dataset.t}]`) })); let run = 0;
  async function extract() {
    const me = ++run; if (calm) { msg.textContent = 'Filled in. Check it and save.'; rows.forEach((r) => r.from.classList.add('hit')); return; }
    rows.forEach((r) => { r.to.textContent = ''; r.from.classList.remove('hit'); }); msg.textContent = 'Reading the PDF'; await wait(260); if (me !== run) return;
    scan.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${pdf.clientHeight}px)`, opacity: 1 }], { duration: 1700, easing: 'linear' });
    for (const r of rows) {
      await wait(230); if (me !== run) return; r.from.classList.add('hit'); const b = box.getBoundingClientRect(), z = b.width / box.offsetWidth || 1, a = r.from.getBoundingClientRect(), c = r.to.getBoundingClientRect(), chip = document.createElement('span'); chip.className = 'fly'; chip.textContent = r.text; box.append(chip);
      const at = (p, y = 0) => `translate(${(p.left - b.left) / z}px, ${(p.top - b.top) / z + y}px)`;
      chip.animate([{ transform: at(a) }, { transform: at({ left: (a.left + c.left) / 2, top: Math.min(a.top, c.top) }, -34), offset: 0.5 }, { transform: at(c) }], { duration: 520, easing: 'cubic-bezier(.4,0,.3,1)' }).finished.catch(() => {}).then(() => { chip.remove(); if (me === run) { r.to.textContent = r.text; r.to.animate([{ color: '#FF9126' }, { color: '#fff' }], 700); } });
    }
    await wait(620); if (me === run) msg.textContent = 'Filled in. Check it and save.';
  }

  /* ---- 2. your number, on the road ---- */
  const bid = $('bid'); let rate = +bid.value;
  function price() {
    rate = +bid.value; const over = rate - LOAD.offer, left = Math.round(rate - (LOAD.miles / LOAD.mpg) * LOAD.diesel);
    bid.style.setProperty('--v', `${((rate - bid.min) / (bid.max - bid.min)) * 100}%`); bid.setAttribute('aria-valuetext', `${usd(rate)}, ${usd(rate / LOAD.miles, 2)} a mile`);
    $('bid-v').textContent = usd(rate); $('bid-d').textContent = `${over ? `${usd(Math.abs(over))} ${over > 0 ? 'over' : 'under'} the offer.` : "That's the opening offer."} About ${usd(left)} left after fuel.`;
    $('s-pay').textContent = usd(rate); const row = rows.find((r) => r.to.dataset.t === 'rate'); row.text = usd(rate); if (row.to.textContent) row.to.textContent = row.text; row.from.textContent = usd(rate, 2); $('r-pm').textContent = usd(rate / LOAD.miles, 2); $('r-cut').textContent = usd(Math.round(rate * 0.05)); onRate(rate / LOAD.miles);
  }
  bid.addEventListener('input', () => { trackOnce('demo_bid'); price(); });

  /* ---- 5. a name on every truck ---- */
  const pins = $('pins'), wires = document.createElement('div'); wires.className = 'wires'; wires.setAttribute('aria-hidden', 'true'); pins.before(wires); const marks = $$('li', pins).map((li) => { const nums = (k) => (li.dataset[k] || '').split(',').map(Number); const line = document.createElement('i'); wires.append(line); return { li, line, at: nums('at'), mat: li.dataset.mat ? nums('mat') : nums('at'), to: nums('to'), m: nums('m') }; });
  function hangPins(t) {
    const on = t > 4.7 && t < 5.2; pins.classList.toggle('on', on); wires.classList.toggle('on', on); if (!on || !world) return; const tall = H > W * 1.05, o = ease(4.8, 4.98, t) * (1 - ease(5.03, 5.17, t));
    marks.forEach(({ li, line, at, mat, to, m, w, h }, i) => {
      const [x, y] = world.yard(...(tall ? mat : at), Math.min(5, t)), px = tall ? (m[0] * W) / 100 : clamp(x + (to[0] * W) / 100, 20, W - 270), py = tall ? (m[1] * H) / 100 : y + (to[1] * H) / 100, k = ease(i * 0.12, 0.6 + i * 0.12, o);
      const ly = py + (1 - k) * 18; li.style.transform = `translate(${px.toFixed(1)}px, ${ly.toFixed(1)}px)`; li.style.opacity = k.toFixed(3);
      const up = py < y, ax = clamp(x - px, 14, w - 14), ay = up ? h : 0, dx = x - px - ax, dy = y - ly - ay; line.style.cssText = `opacity:${k.toFixed(3)};left:${(px + ax).toFixed(1)}px;top:${(ly + ay).toFixed(1)}px;width:${Math.hypot(dx, dy).toFixed(1)}px;transform:rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`;
    });
  }

  /* ---- 6 and 7. the picture, and the cards behind it ---- */
  const ring = $('ring'), cards = $$('.card', ring), N = cards.length; let W = 1, H = 1, cw = 1, turn = 0, goal = 0, speed = 0, drag = null, last = -1;
  const front = () => ((Math.round(goal) % N) + N) % N;
  function hangCards(t) {
    const on = t > 6.55 && t < 7.4; ring.classList.toggle('on', on); if (!on) return;
    const fan = ease(6.68, 6.98, t), away = ease(7.03, 7.36, t), step = W > H * 1.05 ? 0.52 : 0.62, far = cw * (W > H * 1.05 ? 2.25 : 1.75);
    ring.style.opacity = (1 - away).toFixed(3); ring.lastElementChild.style.opacity = fan.toFixed(3); $('drum').style.transform = away ? `scale(${Math.exp(away * 0.9).toFixed(3)})` : '';
    cards.forEach((el, i) => {
      let d = (((i - turn) % N) + N) % N; if (d > N / 2) d -= N; const a = d * step * fan, shown = Math.abs(d) < 0.5 ? ease(6.56, 6.68, t) : t > 6.68 ? clamp(2.9 - Math.abs(d)) : 0;
      el.style.transform = `translate3d(${(Math.sin(a) * far).toFixed(1)}px, 0, ${((Math.cos(a) - 1) * far).toFixed(1)}px) rotateY(${(a * 0.72).toFixed(4)}rad)`; el.style.opacity = shown.toFixed(3); el.style.zIndex = 20 - Math.round(Math.abs(d) * 4); el.style.setProperty('--dim', (Math.min(1, Math.abs(d)) * 0.5).toFixed(3));
    });
    if (front() !== last) { last = front(); cards.forEach((el, i) => el.setAttribute('aria-hidden', i !== last)); }
  }
  const spin = (by) => { goal = Math.round(goal) + by; trackOnce('cards_turn'); if (calm) turn = goal; };
  $$('[data-turn]').forEach((b) => b.addEventListener('click', () => spin(+b.dataset.turn)));
  ring.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; drag = { x: e.clientX, y: e.clientY, from: turn, moved: 0 }; });
  addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) { drag.moved = 1; turn = goal = drag.from - dx / (cw * 0.95); } });
  const drop = (e) => { if (!drag) return; const was = drag; drag = null; if (was.moved) { goal = Math.round(goal); trackOnce('cards_turn'); return; } const i = cards.indexOf(e.target.closest?.('.card')); if (i < 0) return; let d = (((i - goal) % N) + N) % N; if (d > N / 2) d -= N; if (d) spin(d); };
  addEventListener('pointerup', drop); addEventListener('pointercancel', () => { if (drag) { drag = null; goal = Math.round(goal); } });

  /* ---- 8. what it costs with the trucks you run ---- */
  const range = $('trucks'), lot = $('lot'); let bill = 'month', n = 3; lot.innerHTML = '<img data-src="assets/photo/truck-s.webp" alt="" width="349" height="306" decoding="async">'.repeat(10);
  const many = (k) => `${k}${k === 10 ? '+' : ''} ${k === 1 ? 'truck' : 'trucks'}`, WHO = [[1, 'One truck, and you dispatch it yourself. Know what an offer pays before you give up the morning for it.'], [4, 'Independent dispatcher. Enough trucks to lose track of, not enough to hire help.'], [7, 'Growing dispatch company or small carrier. Every truck, driver and pending payment on one screen.'], [10, 'More trucks, same four stages, and the price stays at Pro.']];
  function plans() {
    const id = n <= 3 ? 'starter' : 'pro', plan = PLANS[id], per = bill === 'year' ? 'a year' : 'a month'; range.value = n; range.style.setProperty('--v', `${((n - 1) / 9) * 100}%`); range.setAttribute('aria-valuetext', `${many(n)}, ${plan.name}`);
    $('p-n').textContent = n + (n === 10 ? '+' : ''); $('p-w').textContent = n === 1 ? 'truck' : 'trucks'; $('who').textContent = WHO.find((w) => n <= w[0])[1]; [...lot.children].forEach((el, i) => el.classList.toggle('in', i < n));
    $$('.plan').forEach((el) => { const p = PLANS[el.dataset.plan], mine = el.dataset.plan === id; el.classList.toggle('pick', mine); el.querySelector('.amt b').textContent = usd(p[bill]); el.querySelector('.amt span').textContent = per; el.querySelector('.per').textContent = mine ? (n === 1 ? "That's the whole bill." : `${usd((bill === 'year' ? p.year / 12 : p.month) / n, 2)} per truck, per month, with ${n} trucks.`) : el.dataset.plan === 'pro' ? 'You move here at your fourth truck.' : 'Covers up to three trucks.'; });
    $('roi').textContent = usd(plan[bill] / 0.05); $('roi-t').textContent = `in freight at a 5% commission covers ${plan.name} for the ${bill}.`; $('fin').textContent = `${many(n)}, ${plan.name}, ${usd(plan[bill])} ${per}`;
  }
  range.addEventListener('input', () => { n = +range.value; trackOnce('pricing_trucks'); plans(); });
  $$('[data-bill]').forEach((b) => b.addEventListener('click', () => { bill = b.dataset.bill; $$('[data-bill]').forEach((x) => x.setAttribute('aria-pressed', x === b)); track('pricing_billing', { period: bill }); plans(); }));

  /* ---- 9. one answer at a time ---- */
  const signs = $$('.sign'), asks = $$('#index button'); let open = 0;
  function answer(i, quiet) { open = (i + signs.length) % signs.length; signs.forEach((el, k) => { el.classList.toggle('on', k === open); el.setAttribute('aria-hidden', k !== open); }); asks.forEach((b, k) => (k === open ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'))); if (!quiet) track('faq_open', { question: open }); }
  asks.forEach((b, i) => b.addEventListener('click', () => answer(i))); $('q-next').addEventListener('click', () => answer(open + 1));

  price(); plans(); answer(0, true);
  const played = new Set();
  return {
    /** The visitor has arrived somewhere: whatever happens there happens once. */
    play(i) { if (played.has(i)) return; played.add(i); if (i === 3) extract(); if (i === 4) $('slips').classList.add('in'); if (i === 8) lot.classList.add('in'); },
    /** The small pictures wait until the big ones are in. */
    pictures() { $$('img[data-src]').forEach((el) => { el.src = el.dataset.src; el.removeAttribute('data-src'); }); },
    /** Lay the labels and the cards out once, unseen, so they don't make the first visit stumble. */
    warm() { const all = [pins, wires, ring]; all.forEach((el) => { el.style.opacity = 0.001; el.classList.add('on'); }); setTimeout(() => { all.forEach((el) => { el.style.opacity = ''; }); hangPins(0); hangCards(0); }, 120); },
    size(w, h) {
      marks.forEach((p) => { p.w = p.li.offsetWidth; p.h = p.li.offsetHeight; });
      W = w; H = h; const tall = h > w * 1.05, ch = tall ? Math.min(h * 0.52, (w * 0.7) / 0.75) : Math.min(h * 0.6, w * 0.32); cw = ch * 0.75; ring.style.setProperty('--cw', `${cw.toFixed(1)}px`); ring.style.setProperty('--ch', `${ch.toFixed(1)}px`);
      const gut = clamp(w * 0.044, 20, 84), fw = tall ? w - 2 * gut : Math.min(w * 0.5, h * 1.06), fh = fw / 1.6, card = [(w - cw) / 2, h * 0.54 - ch / 2, cw, ch]; world?.frame(tall ? [gut, h * 0.5, fw, fh] : [w - gut - fw, (h - fh) / 2, fw, fh], card);
    },
    place(t) { hangPins(t); hangCards(t); },
    /** The cards keep turning on their own for a moment. Says whether they moved. */
    tick(dt) { if (drag || Math.abs(turn - goal) + Math.abs(speed) < 0.0008) { if (!drag && turn !== goal) { turn = goal; speed = 0; return true; } return !!drag; } const x = turn - goal, q = (speed + 9 * x) * dt, e = Math.exp(-9 * dt); speed = (speed - 9 * q) * e; turn = goal + (x + q) * e; return true; },
    get rate() { return rate / LOAD.miles; },
  };
}
