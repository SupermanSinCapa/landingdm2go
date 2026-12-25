/** What each photo knows about depth. Coordinates are pixels of the original photo; distances are roughly metres from the lens.
 *  `far(x, y)` gives 1/distance: that way a flat road or a flat wall is exact, however few triangles it has. */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const line = (v, pts) => { if (v <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + ((q - p) * (v - a)) / (b - a); } return pts.at(-1)[1]; };
const near = (...a) => { const k = 260; return Math.log(a.reduce((s, v) => s + Math.exp(v * k), 0)) / k; }; // the nearest of several surfaces, with a soft seam

export const REST = { // the truck waits at a rest area
  w: 5184, h: 3248, c: [2592, 1640], f: 3900, crop: [1490, 640, 2050, 1800], front: 7,
  place: (x, y) => near(1 / 90, (y - 1640) / 6000),
  truck: (x) => 1 / line(x, [[1500, 7], [2720, 6.9], [2870, 7.2], [3205, 11], [3520, 22]]),
};
export const FACE = { // the same truck, nose to nose
  w: 4352, h: 3010, c: [2176, 1485], f: 4560, crop: [1296, 130, 1970, 2410], front: 6, glass: 7.9, window: [1620, 830, 1280, 380], eye: [2262, 1052], base: [2270, 2520], span: 1950,
  place: (x, y) => near(1 / 90, (y - 1485) / 7570),
  truck: (x, y) => {
    const body = line(y, [[400, 9.6], [780, 8.4], [830, 7.9], [1196, 7.9], [1290, 6.7], [1470, 6.1], [1520, 6]]), side = line(y, [[830, 8], [1360, 8], [1600, 7.6], [1740, 6]]);
    const t = clamp(Math.max(1728 - x, x - 2842) / 125), out = t * t * (3 - 2 * t); return 1 / (body + (side - body) * out * (y > 780 ? 1 : 0));
  },
};
export const SEAT = { // from the driver's seat
  w: 6720, h: 4480, c: [3360, 2400], f: 4700, tall: 11750, crop: [0, 3560, 6720, 920],
  place: (x, y) => near(1 / 300, (y - 2400) / 11750, (x - 4250) * 0.000024, (900 - x) * 0.000016),
};
export const STORM = { // the truck again, under a storm in Nebraska
  w: 8688, h: 5792, c: [4860, 4440], f: 5800, crop: [3160, 3260, 1920, 2200], front: 8.5, base: [4122, 5290], lamps: [[3445, 4665], [4815, 4665]],
  place: (x, y) => near(1 / 200, (y - 4440) / 7225),
  truck: (x, y) => 1 / line(y, [[3400, 11.6], [3700, 10.4], [4040, 10.2], [4150, 9.2], [4330, 8.6], [4440, 8.5]]),
};
export const DOCK = { // two dock doors; number seven opens
  w: 5455, h: 3637, c: [2727, 2218], f: 5300, wall: 6.9, door: [488, 1330, 1924, 2010], windows: [[1455, 2342], [3970, 2342]],
  place: (x, y) => near(1 / 6.9, (y - 2218) / 7950),
};
export const AISLE = { // what's behind it
  w: 5760, h: 3840, c: [2850, 2170], f: 3840, end: 34,
  place: (x, y) => near(1 / 34, (y - 2170) / 6144, (2850 - x) / 5760, (x - 2850) / 5760, (2170 - y) / 26000),
};
export const YARD = { w: 4000, h: 3000, c: [2000, 1030], f: 2667, high: 22, place: (x, y) => near(1 / 600, (y - 1030) / 58674) };
export const DUSK = { w: 5616, h: 3744, c: [2808, 2790], f: 8000, place: (x, y) => near(1 / 51, (y - 2790) / 12800) };
/** The part of the first photo that hangs in the frame, and the part that ends up on the card. */
export const FRAMED = { wide: [560, 330, 3900, 2438], card: [1330, 420, 1890, 2520] };
/** Triangles across and down for the truck in each photo. assets/photo/bend.bin has, for every corner, where it falls in the other photo (tools/bend.mjs). */
export const GRID = { rest: [54, 47], face: [76, 93] };
