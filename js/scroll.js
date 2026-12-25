/** One gesture, one place. A turn of the wheel sets the page going and it doesn't stop until the next place has arrived, so nothing is ever left halfway.
 *  With a finger the browser does the same by itself (scroll-snap). The scrollbar, the keyboard and links work as always, and also end at a place. */
const PACE = 4.6, QUIET = 140; // how briskly it gets there; ms without a turn of the wheel that make it a new gesture

export function createScroll({ native }) {
  let rests = [0], max = 0, y = 0, v = 0, goal = null, set = 0, held = false, turned = 0, last = 0, way = 0, usual = 0, sum = 0;
  const end = () => rests.at(-1), nearest = (at) => rests.reduce((b, r, i) => (Math.abs(r - at) < Math.abs(rests[b] - at) ? i : b), 0);
  const beyond = (at, dir) => (dir > 0 ? rests.find((r) => r > at + 2) ?? Math.min(max, end()) : rests.findLast((r) => r < at - 2) ?? 0);
  const go = (to) => { if (goal === null) { y = scrollY; v = 0; } goal = Math.min(max, Math.max(0, to)); set = scrollY; };
  /** A box that scrolls by itself keeps its wheel. */
  const own = (el) => { for (; el && el !== document.body; el = el.parentElement) if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true; return false; };

  function step(dir, again) {
    const at = goal ?? scrollY;
    if (goal === null) return go(beyond(scrollY, dir));
    if (dir !== Math.sign(goal - y || dir)) return go(beyond(y, dir)); // changed their mind: back to where it came from
    const i = nearest(goal), gap = Math.abs(goal - (rests[i - dir] ?? y)) || 1; if (Math.abs(goal - y) < gap * (again ? 0.5 : 0.2)) go(beyond(at, dir));
  }
  if (!native) {
    addEventListener('wheel', (e) => {
      if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || own(e.target)) return; e.preventDefault(); if (held) return;
      const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1), a = Math.abs(d), dir = Math.sign(d), gap = e.timeStamp - last, again = gap > 500 || dir !== way || (gap > QUIET && a >= usual * 0.96); // a touchpad's last turns can come far apart
      const meant = again || (a >= 12 && a >= usual * 0.96); usual = again ? a : usual * 0.7 + a * 0.3; last = e.timeStamp; way = dir; if (again) sum = 0; // a touchpad keeps sending ever smaller turns after the fingers leave: those don't count
      const at = goal ?? scrollY; if (at > end() + 1 || (dir > 0 && at >= end() - 1)) return go(Math.max(end(), at + d)); // the footer scrolls freely
      if (!meant) return; sum += d; if (Math.abs(sum) < 24) return; step(dir, again); sum = 0;
    }, { passive: false });
    addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || held || e.target.closest?.('input, select, textarea') || (e.key === ' ' && e.target.closest?.('button, a, summary'))) return;
      const dir = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key], at = goal ?? scrollY; if (!dir && e.key !== 'Home' && e.key !== 'End') return; e.preventDefault();
      if (e.key === 'Home') go(0); else if (e.key === 'End') go(end()); else if (at > end() + 1 || (dir > 0 && at >= end() - 1)) go(Math.max(end(), at + dir * innerHeight * 0.4)); else step(dir, true);
    });
    addEventListener('scroll', () => { if (goal === null && Math.abs(scrollY - y) > 1) turned = performance.now(); }, { passive: true });
  }
  return {
    size(list, full) { const i = nearest(y), rest = Math.abs(rests[i] - y) < 2 && y > 0; rests = list; max = full; if (rest && !native) { y = rests[i]; goal = null; scrollTo({ top: y, behavior: 'instant' }); } },
    to(i) { native ? scrollTo({ top: rests[i], behavior: 'smooth' }) : go(rests[i]); },
    jump(i) { goal = null; v = 0; y = rests[i]; scrollTo({ top: y, behavior: 'instant' }); },
    hold(on) { held = on; },
    /** Where the page is now, in pixels. */
    tick(dt, now) {
      if (goal !== null && Math.abs(scrollY - set) > 60) { goal = null; turned = now; } // someone took the scrollbar
      if (goal === null) {
        y = scrollY; if (!native && turned && now - turned > 170) { turned = 0; const r = rests[nearest(y)]; if (y < end() && Math.abs(r - y) > 2) go(r); }
        if (goal === null) return y;
      }
      const x = y - goal, q = (v + PACE * x) * dt, e = Math.exp(-PACE * dt); v = (v - PACE * q) * e; y = goal + (x + q) * e; // a spring: it takes over at the speed it already had
      if (Math.abs(y - goal) < 0.5 && Math.abs(v) < 6) { y = goal; goal = null; v = 0; turned = 0; }
      scrollTo({ top: y, behavior: 'instant' }); set = scrollY; return y;
    },
    get heading() { return goal === null ? 0 : Math.sign(goal - y); },
  };
}
