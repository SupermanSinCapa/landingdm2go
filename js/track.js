/** Conversion events. Pushes to dataLayer only: connect GA4/Meta/Ads in the tag manager, nothing is sent from here. */
window.dataLayer = window.dataLayer || [];
const seen = new Set();
export function track(event, data = {}) { window.dataLayer.push({ event, ...data }); }
export function trackOnce(event, data = {}) { const k = event + JSON.stringify(data); if (!seen.has(k)) { seen.add(k); track(event, data); } }

export function initTracking() {
  // Campaign parameters travel with the visitor to the sign-up page.
  const keep = new URLSearchParams();
  for (const [k, v] of new URLSearchParams(location.search)) if (/^(utm_\w+|gclid|fbclid|ref)$/.test(k)) keep.set(k, v);
  if ([...keep].length) document.querySelectorAll('[data-cta]').forEach((a) => { const u = new URL(a.href); keep.forEach((v, k) => u.searchParams.set(k, v)); a.href = u; });

  document.addEventListener('click', (e) => { const el = e.target.closest('[data-track]'); if (el) track(el.dataset.track, { location: el.dataset.loc || '' }); });
}
