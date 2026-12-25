/** The camera travels inside the photos. Each photo is laid over its own depth, the truck is a layer of its own, and one lens looks at everything. */
import { REST, FACE, SEAT, GRID } from './scenes.js';
import { createLater } from './later.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const VS = `#version 300 es
in vec2 p; in float n; in vec2 p2; in float n2; uniform vec4 lens, eye, lens2, eye2, view, view2; uniform float bend; out vec3 P;
vec3 look(vec3 X, vec4 l, vec4 e, vec4 v){ float w = X.z - e.z; return vec3((l.xy * w + l.z * (X.xy - e.xy)) * v.xy + v.zw * w, w); } // what is behind the lens gets clipped, not folded over
void main(){ float Z = 1. / n; P = vec3((p - lens.xy) * Z / lens.z, Z); vec3 s = look(P, lens, eye, view);
  if (bend > 0.) { float Z2 = 1. / n2; vec3 q = look(vec3((p2 - lens2.xy) * Z2 / lens2.z, Z2), lens2, eye2, view2); s.xy = mix(s.xy / s.z, q.xy / q.z, bend) * s.z; }
  gl_Position = vec4(s.xy, 0., s.z); }`;
const HEAD = `#version 300 es
precision highp float; in vec3 P; uniform vec4 lens, crop; uniform sampler2D pic, cut; uniform float alpha, gain, soft; uniform vec4 hole, frame; uniform vec4 open; out vec4 o;
float through(){ if (open.x < 0.) return 1.; vec2 q = (gl_FragCoord.xy * hole.xy + hole.zw - frame.xy) / frame.zw; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return open.w; float m = texture(cut, q).r; return mix(smoothstep(.5 - open.y, .5 + open.y, m) * open.x * mix(1., smoothstep(.45, 1., m), open.z), 1., open.w); }`;
const FS = { photo: `${HEAD}
void main(){ vec2 uv = (lens.z * P.xy / P.z + lens.xy - crop.xy) / crop.zw; o = texture(pic, uv, soft); o.rgb *= gain; o *= alpha * through(); }`,
paint: `${HEAD} uniform vec4 patch_; uniform sampler2D under;
void main(){ vec2 uv = (P.xz - patch_.xy) / patch_.zw; if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) discard; vec4 t = texture(pic, vec2(uv.x, 1. - uv.y)); vec2 g = (lens.z * P.xy / P.z + lens.xy) / crop.zw; float l = dot(texture(under, g).rgb, vec3(.33)), f = texture(under, g * 1.0, -2.).g;
  float a = t.a * alpha * smoothstep(.0, .09, f + .02) * (.72 + .28 * smoothstep(-.05, .06, f - l)); o = vec4(t.rgb * (.5 + l * 1.35) * gain, 1.) * a * through(); }`,
glow: `#version 300 es
precision highp float; uniform vec4 lamps[2]; uniform vec3 power, hue; out vec4 o;
void main(){ vec3 c = vec3(0.); for (int i = 0; i < 2; i++) { vec2 d = (gl_FragCoord.xy - lamps[i].xy) / lamps[i].z; float r = length(d); c += vec3(1., .86, .66) * exp(-r * r * 5.) * 1.1 + vec3(1., .66, .36) * exp(-r * 1.7) * .55 + vec3(1., .74, .5) * exp(-abs(d.y) * 26. - abs(d.x) * .9) * .5; } o = vec4((c * power.x + vec3(1., .8, .62) * power.y) * hue, 0.); }` };

export function createWorld(canvas, { small }) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) return null;
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const program = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs)); ['p', 'n', 'p2', 'n2'].forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(p, i); u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); } return { p, u }; };
  const PHOTO = program(VS, FS.photo), PAINT = program(VS, FS.paint), GLOW = program('#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }', FS.glow);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  function mesh(x0, y0, x1, y1, nx, ny, far, to, then) {
    const v = [], idx = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = mix(x0, x1, i / nx), y = mix(y0, y1, j / ny), e = (j * (nx + 1) + i) * 2, q = to ? [to[e] / 4, to[e + 1] / 4] : [0, 0]; v.push(x, y, far(x, y), q[0], q[1], to ? then(q[0], q[1]) : 1); if (i < nx && j < ny) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    [[2, 0], [1, 8], [2, 12], [1, 20]].forEach(([n, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, at); }); gl.bindVertexArray(null); return { vao, n: idx.length };
  }
  const land = (s) => mesh(-s.w * 0.3, -s.h * 0.5, s.w * 1.3, s.h * 1.5, 48, 120, s.place), body = (s, g, to, then) => { const [x, y, w, h] = s.crop; return mesh(x, y, x + w, y + h, ...g, s.truck, to, then); };
  const quad = (() => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return vao; })();
  const M = { restPlace: land(REST), facePlace: land(FACE), seatPlace: land(SEAT), hood: mesh(...((c) => [c[0], c[1], c[0] + c[2], c[1] + c[3]])(SEAT.crop), 1, 1, () => 1) };
  const road = (X, Z) => [SEAT.c[0] + (SEAT.f * X) / Z, SEAT.c[1] + SEAT.tall / Z]; // a spot on the asphalt, in the photo
  const SIGN = { x: -1.95, z: 13.6, w: 3.9, d: 17 }; M.sign = (() => { const a = road(SIGN.x - 9, SIGN.z), b = road(SIGN.x + 9, SIGN.z + SIGN.d); return mesh(Math.min(a[0], b[0]) - 3000, b[1] - 4, Math.max(a[0], b[0]) + 3000, a[1] + 4, 1, 1, (x, y) => (y - SEAT.c[1]) / SEAT.tall); })();

  const T = {}; function texture(src, { mirror, clampY } = {}) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !(src instanceof ImageBitmap)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mirror ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, mirror ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
  }
  const load = async (name, o) => { const r = await fetch(`assets/photo/${name}${small ? '-m' : ''}.webp`); if (!r.ok) throw Error(name); T[name] = texture(await createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }), o); };
  const bend = fetch('assets/photo/bend.bin').then((r) => r.arrayBuffer()).then((b) => { const n = (GRID.rest[0] + 1) * (GRID.rest[1] + 1) * 2, v = new Int16Array(b); M.restTruck = body(REST, GRID.rest, v.subarray(0, n), FACE.truck); M.faceTruck = body(FACE, GRID.face, v.subarray(n), REST.truck); });
  const ready = [Promise.all([bend, load('rest-place', { mirror: true }), load('rest-truck')])]; ready[1] = ready[0].then(() => Promise.all([load('face-place', { mirror: true }), load('face-truck')])); ready[2] = ready[1].then(() => Promise.all([load('glass'), load('seat-place', { mirror: true }), load('seat-truck')]));

  let W = 1, H = 1, R = 1, vw = 1, vh = 1, at = {}; // lay everything out for this screen
  function size(w, h, dpr) {
    R = dpr; W = vw = w; H = vh = h; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height); const tall = h > w * 1.05, s = {};
    s.ka = Math.max((w * (tall ? 1 : 1.12)) / REST.w, h / REST.h); s.oa = [tall ? -(REST.w * s.ka - w) * 0.4 : 0, -(REST.h * s.ka - h) * 0.42];
    s.sa = tall ? Math.min((w * 0.95) / (1979 * s.ka), (h * 0.42) / (1775 * s.ka), 1) : 1; // on a phone the whole truck waits below the words
    s.kb = Math.max(w / FACE.w, h / FACE.h); s.sb = Math.min((tall ? 0.95 : 0.6) * w / (FACE.span * s.kb), (h * (tall ? 0.56 : 0.86)) / (2090 * s.kb), 1.05); s.foot = h * (tall ? 0.86 : 0.955); s.mid = w * 0.5;
    s.kc = Math.max(w / SEAT.w, h / SEAT.h) * (tall ? 1 : 1.02); s.oc = [w * 0.5 - 3360 * s.kc, tall ? h - SEAT.h * s.kc : h * 0.52 - 2420 * s.kc]; s.tall = tall; at = s;
  }

  const ndc = (k, o) => [(2 * k) / vw, (-2 * k) / vh, (2 * o[0]) / vw - 1, 1 - (2 * o[1]) / vh];
  const seen = (s, eye, view, x, y, z) => { const X = ((x - s.c[0]) * z) / s.f, Y = ((y - s.c[1]) * z) / s.f; return [(s.c[0] + (s.f * (X - eye[0])) / (z - eye[2])) * view.k + view.o[0], (s.c[1] + (s.f * (Y - eye[1])) / (z - eye[2])) * view.k + view.o[1]]; };

  function camera(t) {
    const c = {}, s = at, e = clamp(t - 1), grow = (980 * s.ka * s.sa) / (1565 * s.kb * s.sb), up = Math.log(1 / grow); // A closes in until its headlights are as far apart as B's
    const za = REST.front * (1 - Math.exp(-up * Math.min(t, 1.2)) / s.sa), za0 = REST.front * (1 - 1 / s.sa), fa = [2170, 1760]; c.a = { eye: [(za * (fa[0] - REST.c[0])) / REST.f, (za * (fa[1] - REST.c[1])) / REST.f, za], view: { k: s.ka, o: [...s.oa] } };
    if (s.tall) { const e0 = [(za0 * (fa[0] - REST.c[0])) / REST.f, (za0 * (fa[1] - REST.c[1])) / REST.f, za0], a = seen(REST, e0, { k: s.ka, o: [0, 0] }, 1536, 2365, REST.front); c.a.view.o = [W * 0.035 - a[0], H * 0.875 - a[1]]; }
    const z0 = FACE.front * (1 - 1 / s.sb), sb = s.sb * Math.exp(up * Math.min(0, t - 1)), zb = FACE.front * (1 - 1 / sb), D0 = FACE.glass - z0, D = D0 * Math.exp(-(1.7 * e + 3.9 * e * e)), dz = t < 1 ? zb : FACE.glass - D, g = t < 1 ? 0 : 1 - D / D0;
    const win = [((FACE.eye[0] - FACE.c[0]) * FACE.glass) / FACE.f, ((FACE.eye[1] - FACE.c[1]) * FACE.glass) / FACE.f]; c.b = { eye: [win[0] * g, win[1] * g, Math.min(dz, FACE.glass - 0.02)], view: { k: s.kb, o: [0, 0] }, D };
    const f0 = seen(FACE, [0, 0, Math.min(zb, z0)], c.b.view, ...FACE.base, FACE.front); let o = [s.mid - f0[0], s.foot - f0[1]]; c.b.view.o = o;
    if (t > 1) { const w0 = seen(FACE, [0, 0, z0], c.b.view, ...FACE.eye, FACE.glass), m = ease(0, 0.62, e); c.eye0 = [mix(w0[0], W / 2, m), mix(w0[1], H / 2, m)]; const w1 = seen(FACE, c.b.eye, c.b.view, ...FACE.eye, FACE.glass); c.b.view.o = [o[0] + c.eye0[0] - w1[0], o[1] + c.eye0[1] - w1[1]]; }
    const move = [c.b.view.o[0] - o[0], c.b.view.o[1] - o[1]], z1 = s.tall ? z0 : 0.8, zp = t < 1 ? s.tall ? zb : z1 * clamp((t - 0.35) / 0.65) : FACE.glass - (FACE.glass - z1) * (D / D0); // the ground keeps its own size, and the truck stands on its shadow
    const v = { k: s.kb, o: [0, 0] }, h0 = seen(FACE, [0, 0, 0], v, ...FACE.base, FACE.front), left = Math.min(0, Math.max(W - FACE.w * s.kb, s.mid - h0[0])); v.o = [left + move[0], s.foot - h0[1] + move[1]]; if (s.tall) v.o = [...c.b.view.o]; c.ground = { k: s.ka, o: [...c.a.view.o] };
    if (t < 1) { const ha = REST.c[1] * s.ka + c.ground.o[1], hb = FACE.c[1] * s.kb + v.o[1], m = mix(ha, hb, ease(0.12, 0.94, t)); c.ground.o[1] += m - ha; v.o[1] += m - hb; } // one horizon for both skies while they change over
    c.p = { eye: [win[0] * g, win[1] * g, zp], view: v };
    c.t = t; c.e = e; return c;
  }

  const common = (g, s, eye, view, tex, crop, alpha, gain = 1) => { const { u } = g; gl.uniform4f(u.lens, s.c[0], s.c[1], s.f, 0); gl.uniform4f(u.eye, ...eye, 0); gl.uniform4f(u.view, ...ndc(view.k, view.o)); gl.uniform4f(u.crop, ...crop); gl.uniform1f(u.alpha, alpha); gl.uniform1f(u.gain, gain); gl.uniform1f(u.soft, -0.35); gl.uniform1f(u.bend, 0); gl.uniform4f(u.open, -1, 0, 0, 0); gl.uniform1i(u.pic, 0); gl.uniform1i(u.cut, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); };
  const draw = (m) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
  const all = (s) => [0, 0, s.w, s.h];
  /** Light that reaches the lens, from two spots of the screen. */
  function glow(L, power, haze = 0, size = 0.3, hue = [1, 1, 1]) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(GLOW.p); gl.uniform4fv(GLOW.u.lamps, L.flatMap(([x, y]) => [x * R, (H - y) * R, H * size * R, 0])); gl.uniform3f(GLOW.u.power, power, haze, 0); gl.uniform3f(GLOW.u.hue, ...hue); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  /** Draw into a rectangle of the screen, as if it were a whole one. */
  function target(x = 0, y = 0, w = W, h = H) { vw = w; vh = h; const b = [Math.round(x * R), Math.round((H - y - h) * R), Math.round(w * R), Math.round(h * R)]; gl.viewport(...b); if (w === W && h === H) gl.disable(gl.SCISSOR_TEST); else { gl.enable(gl.SCISSOR_TEST); gl.scissor(...b); } }
  /** Only this rectangle gets painted. */
  function only(box) { if (!box) return gl.disable(gl.SCISSOR_TEST); const x0 = clamp(box[0], 0, W), y0 = clamp(box[1], 0, H), x1 = clamp(box[2], 0, W), y1 = clamp(box[3], 0, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(x0 * R), Math.round((H - y1) * R), Math.max(0, Math.round((x1 - x0) * R)), Math.max(0, Math.round((y1 - y0) * R))); }

  let done = 0; ready.forEach((r, i) => r.then(() => { done = i + 1; }, () => {})); // how many places have arrived
  const later = createLater({ gl, T, M, PHOTO, mesh, land, body, draw, common, seen, glow, target, only, all, screen: () => ({ W, H, tall: at.tall }), leave: (u, to) => seat(camera(2), true, u, to) });
  later.load(load).forEach((get) => { const r = ready.at(-1).then(get); ready.push(r); r.then(() => { done = ready.indexOf(r) + 1; }, () => {}); });
  function render(t, fx = {}) {
    if (!done) return; t = Math.min(t, done - 1); if (t > 2) { gl.disable(gl.BLEND); later.render(t, fx); gl.bindVertexArray(null); return; } const c = camera(t), { e } = c; gl.disable(gl.BLEND); gl.useProgram(PHOTO.p);
    const inside = e > 0 && c.b.D < 0.3, turn = ease(0.12, 0.94, t), fadeB = ease(0.4, 0.52, t), fadeA = 1 - ease(0.5, 0.7, t), wide = ease(0.38, 0.74, t);
    const bend = (m, s2, c2) => { const { u } = PHOTO; if (m <= 0) return; gl.uniform1f(u.bend, m); gl.uniform4f(u.lens2, s2.c[0], s2.c[1], s2.f, 0); gl.uniform4f(u.eye2, ...c2.eye, 0); gl.uniform4f(u.view2, ...ndc(c2.view.k, c2.view.o)); };
    if (!inside) {
      if (wide < 1) { common(PHOTO, REST, c.a.eye, c.ground, T['rest-place'], all(REST), 1); draw(M.restPlace); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (wide > 0) { common(PHOTO, FACE, c.p.eye, c.p.view, T['face-place'], all(FACE), wide); draw(M.facePlace); }
      if (fadeB > 0) { common(PHOTO, FACE, c.b.eye, c.b.view, T['face-truck'], FACE.crop, fadeB); bend(1 - turn, REST, c.a); draw(M.faceTruck); }
      if (fadeA > 0) { common(PHOTO, REST, c.a.eye, c.a.view, T['rest-truck'], REST.crop, fadeA); bend(turn, FACE, c.b); draw(M.restTruck); }
    }
    if (e > 0) seat(c, inside);
    const flash = Math.sin(Math.PI * ease(0.3, 1, t)) * (t < 1 ? 1 : 0); if (flash > 0.004) { // its headlights sweep over the lens as it turns to face us
      const L = [[1490, 1850, 1683, 1930], [3055, 1850, 2665, 1932]].map(([x, y, u, v]) => { const a = seen(REST, c.a.eye, c.a.view, u, v, REST.front), b = seen(FACE, c.b.eye, c.b.view, x, y, FACE.front); return [mix(a[0], b[0], turn), mix(a[1], b[1], turn)]; }); glow(L, flash * 0.62, flash * 0.04); }
    gl.bindVertexArray(null);
  }

  /** `u`: how far we are into leaving it, when the next scene takes over from its road; `to`: where that scene has its horizon. */
  function seat(c, inside, u = 0, to = null) {
    const { e } = c, s = at, x = ease(0, 1, e), open = ease(0.08, 0.34, e); if (open <= 0) return;
    const zoom = inside ? 1 : 1, b = c.b, px = 1 / b.view.k, scale = FACE.glass / b.D, q = (b.D / FACE.glass) * px; // one screen pixel, on the glass of the photo
    const spread = clamp(mix(0.5, 1, ease(0.1, 0.72, e)), 0, 1), mid = c.eye0, k = s.kc * spread, o = [mid[0] + (s.oc[0] - W / 2) * spread, mid[1] + (s.oc[1] - H / 2 + 620 * s.kc * (1 - ease(0.3, 0.86, e))) * spread], view = { k, o };
    const hole = () => { const { u } = g; gl.uniform4f(u.open, inside ? -1 : open, clamp(0.5 * q * 0.09, 0.012, 0.3), 1 - ease(0.2, 0.6, e), 1 - ease(0.45, 1.3, b.D)); gl.uniform4f(u.hole, q / R, -q / R, FACE.eye[0] - mid[0] * q, FACE.eye[1] - (mid[1] - H) * q); gl.uniform4f(u.frame, ...FACE.window); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.glass); };
    const eye = [0, 0, mix(-1, 4.6, x) + 30 * u * u + 5 * u], dim = mix(1, 0.3, ease(0.06, 0.5, u)); if (to) { const m = ease(0, 0.55, u); view.o = [o[0] + (to[0] - (3690 * k + o[0])) * m, o[1] + (to[1] - (2400 * k + o[1])) * m]; } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let g = PHOTO; gl.useProgram(g.p); common(g, SEAT, eye, view, T['seat-place'], all(SEAT), 1, mix(0.85, 1.14, ease(0.2, 0.7, e)) * dim); hole(); draw(M.seatPlace);
    if (T.sign) { g = PAINT; gl.useProgram(g.p); common(g, SEAT, eye, view, T.sign, all(SEAT), ease(0.35, 0.75, e)); hole(); gl.uniform4f(g.u.patch_, SIGN.x, SIGN.z, SIGN.w, SIGN.d); gl.uniform1i(g.u.under, 2); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T['seat-place']); draw(M.sign); g = PHOTO; gl.useProgram(g.p); }
    const rise = 1 - ease(0.5, 1, e) + ease(0, 0.42, u); if (rise < 1) { const z = (s.tall ? 1.32 : 1) * (1 + rise * 0.35), base = s.tall ? H : H + 30 * s.kc + Math.max(0, SEAT.h * s.kc - H * 1.42) * 0.65; common(g, { ...SEAT, c: [3360, 4480], f: 1 }, [0, 0, 0], { k: s.kc * z, o: [W / 2 - 3360 * s.kc * z, base - 4480 * s.kc * z + rise * 1100 * s.kc] }, T['seat-truck'], SEAT.crop, 1, 1.45 * dim); hole(); if (e > 0.6) gl.uniform4f(g.u.open, -1, 0, 0, 0); draw(M.hood); }
  }
  /** Lettering for the asphalt. */
  function sign(paint) { const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; paint(c.getContext('2d'), 1024, 1024); if (T.sign) gl.deleteTexture(T.sign); T.sign = texture(c); }
  return { ready, size, render, sign, yard: later.spot, frame: later.frame, lost: () => gl.isContextLost(), camera };
}
