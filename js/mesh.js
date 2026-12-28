// Every 3D model, built from a few numbers. Vertex: position 3, normal 3, material, section parameter.
// Materials: 1 black 2 chrome 3 tyre 4 rim 8 concrete 9 steel 10 road sign 11 facade 12 leaves 13 lamp 16 lorry box 17 billboard 19 ground, 20+k car body k.
class Mesh {
  constructor() { this.v = []; this.i = []; }
  vert(x, y, z, nx, ny, nz, m, t) { this.v.push(x, y, z, nx, ny, nz, m, t); return this.v.length / 8 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  face(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, m, t) {
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const l = Math.max(Math.sqrt(nx * nx + ny * ny + nz * nz), 1e-6);
    nx /= l; ny /= l; nz /= l;
    const a = this.vert(ax, ay, az, nx, ny, nz, m, t), b = this.vert(bx, by, bz, nx, ny, nz, m, t), c = this.vert(cx, cy, cz, nx, ny, nz, m, t), d = this.vert(dx, dy, dz, nx, ny, nz, m, t);
    this.quad(a, b, c, d);
  }
  box(x0, y0, z0, x1, y1, z1, m) {
    this.face(x0, y0, z0, x0, y1, z0, x1, y1, z0, x1, y0, z0, m, 0);
    this.face(x1, y0, z1, x1, y1, z1, x0, y1, z1, x0, y0, z1, m, 1);
    this.face(x0, y0, z1, x0, y1, z1, x0, y1, z0, x0, y0, z0, m, 2);
    this.face(x1, y0, z0, x1, y1, z0, x1, y1, z1, x1, y0, z1, m, 3);
    this.face(x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0, m, 4);
    this.face(x0, y0, z1, x0, y0, z0, x1, y0, z0, x1, y0, z1, m, 5);
  }
  // Round bar between two points in the plane z = z0, or along z when `along` is set.
  bar(x0, y0, x1, y1, z0, z1, r, m, sides) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const flat = Math.abs(dz) > l * 0.7, ax = flat ? 1 : 0, az = flat ? 0 : 1;
    const bx = (dy * az) / l, by = (dz * ax - dx * az) / l, bz = -(dy * ax) / l, start = this.v.length / 8;
    for (let k = 0; k <= sides; k++) {
      const a = k / sides * 6.2831853, c = Math.cos(a), s = Math.sin(a), nx = ax * c + bx * s, ny = by * s, nz = az * c + bz * s;
      this.vert(x0 + nx * r, y0 + ny * r, z0 + nz * r, nx, ny, nz, m, 0);
      this.vert(x1 + nx * r, y1 + ny * r, z1 + nz * r, nx, ny, nz, m, 1);
    }
    for (let k = 0; k < sides; k++) this.quad(start + k * 2, start + k * 2 + 1, start + k * 2 + 3, start + k * 2 + 2);
  }
  smooth(from, idx) {
    const v = this.v, f = this.i;
    for (let k = from * 8; k < v.length; k += 8) v[k + 3] = v[k + 4] = v[k + 5] = 0;
    for (let k = idx; k < f.length; k += 3) {
      const a = f[k] * 8, b = f[k + 1] * 8, c = f[k + 2] * 8;
      const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      for (let j = 0; j < 3; j++) { const q = f[k + j] * 8; v[q + 3] += nx; v[q + 4] += ny; v[q + 5] += nz; }
    }
    for (let k = from * 8; k < v.length; k += 8) {
      const l = Math.max(Math.sqrt(v[k + 3] * v[k + 3] + v[k + 4] * v[k + 4] + v[k + 5] * v[k + 5]), 1e-9);
      v[k + 3] /= l; v[k + 4] /= l; v[k + 5] /= l;
    }
  }
}
// One row per rib, rear to front: z, roof height, roof half width, shoulder height, body half width.
const RIBS = [
  [-2.35, .9, .68, .8, .8, -2.26, 1.03, .74, .9, .89, -1.75, 1.08, .7, .93, .92, -1.25, 1.27, .6, .93, .93, -.6, 1.43, .57, .92, .93, .1, 1.45, .57, .91, .93, .55, 1.36, .59, .9, .93, 1.15, 1.02, .69, .88, .92, 1.6, .93, .71, .82, .92, 2.05, .83, .69, .74, .88, 2.33, .66, .6, .6, .78],
  [-2.3, 1.12, .7, .98, .86, -2.24, 1.42, .69, 1.05, .93, -2.02, 1.66, .66, 1.08, .95, -1, 1.72, .65, 1.06, .95, .1, 1.71, .64, 1.04, .95, .6, 1.58, .65, 1.03, .95, 1.1, 1.17, .77, 1, .95, 1.6, 1.08, .78, .95, .95, 2.1, .98, .75, .86, .91, 2.3, .78, .66, .68, .82],
  [-2.6, 1.86, .8, 1.1, .92, -2.54, 2.04, .81, 1.15, .96, -2, 2.1, .81, 1.15, .97, 0, 2.1, .81, 1.12, .97, .9, 2.05, .79, 1.1, .97, 1.4, 1.82, .75, 1.1, .97, 1.95, 1.24, .79, 1.02, .96, 2.4, 1.05, .77, .9, .92, 2.6, .8, .68, .7, .82]
];
const AXLES = [1.4, -1.36, 1.4, -1.38, 1.38, -1.35, 1.65, -1.6], ARCH = [.415, .375, .43, .385];
function crom(a, b, c, d, t) { return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }
function rib(R, z, k) {
  const n = R.length / 5;
  let i = 0;
  while (i < n - 2 && R[(i + 1) * 5] < z) i++;
  const z0 = R[i * 5], z1 = R[(i + 1) * 5], t = clamp((z - z0) / (z1 - z0), 0, 1);
  const a = R[Math.max(i - 1, 0) * 5 + k], b = R[i * 5 + k], c = R[(i + 1) * 5 + k], d = R[Math.min(i + 2, n - 1) * 5 + k];
  return crom(a, b, c, d, t);
}
function carBody(m, kind) {
  const R = RIBS[kind - 1], zs = [], len = R.length / 5, z0 = R[0], z1 = R[(len - 1) * 5];
  for (let k = 0; k <= 44; k++) zs.push(mixf(z0, z1, 0.5 - 0.5 * Math.cos(k / 44 * 3.14159265) * (0.55 + 0.45 * Math.abs(Math.cos(k / 44 * 3.14159265)))));
  for (let w = 0; w < 2; w++) for (let k = 0; k <= 16; k++) zs.push(AXLES[kind * 2 + w] - ARCH[kind] * 1.001 * Math.cos(k / 16 * 3.14159265));
  zs.sort((a, b) => a - b);
  const HALF = 26, RING = HALF * 2 + 1, from = m.v.length / 8, idx = m.i.length;
  for (let q = 0; q < zs.length; q++) {
    const z = zs[q], top = rib(R, z, 1), wt = rib(R, z, 2), ys = rib(R, z, 3), wb = rib(R, z, 4);
    const e = clamp((z - z0) / 0.35, 0, 1), f = clamp((z1 - z) / 0.4, 0, 1), low = 0.2 + (1 - e) * 0.13 + (1 - f) * 0.04;
    let arch = 0;
    for (let w = 0; w < 2; w++) { const dz = z - AXLES[kind * 2 + w], r = ARCH[kind]; if (Math.abs(dz) < r) arch = 0.34 + Math.sqrt(r * r - dz * dz); }
    const X = [0, wt * 0.62, wt, wb * 0.955, wb, wb * 0.985, wb * 0.93], Y = [top + 0.022, top + 0.012, top - 0.05, ys + 0.02, ys - 0.13, (ys + low) * 0.5 - 0.04, low];
    for (let k = -HALF; k <= HALF; k++) {
      const t = Math.abs(k) / HALF * 6, j = Math.min(Math.floor(t), 5), u = t - j;
      const x = crom(j > 0 ? X[j - 1] : -X[1], X[j], X[j + 1], X[Math.min(j + 2, 6)], u);
      let y = crom(j > 0 ? Y[j - 1] : Y[1], Y[j], Y[j + 1], Y[Math.min(j + 2, 6)], u);
      if (arch > 0 && t > 3 && y < arch) y = arch;
      m.vert(k < 0 ? -x : x, y, z, 0, 0, 0, 20 + kind, t);
    }
  }
  for (let q = 0; q + 1 < zs.length; q++) for (let k = 0; k + 1 < RING; k++) { const a = from + q * RING + k; m.quad(a, a + RING, a + RING + 1, a + 1); }
  m.smooth(from, idx);
  // Close both ends with their own flat normals.
  for (let e = 0; e < 2; e++) {
    const r = from + (e === 0 ? 0 : (zs.length - 1) * RING), z = e === 0 ? z0 : z1, mid = m.vert(0, 0.6, z, 0, 0, e === 0 ? -1 : 1, 20 + kind, 7), at = m.v.length / 8;
    for (let k = 0; k < RING; k++) m.vert(m.v[(r + k) * 8], m.v[(r + k) * 8 + 1], z, 0, 0, e === 0 ? -1 : 1, 20 + kind, 7);
    for (let k = 0; k + 1 < RING; k++) m.i.push(mid, at + k, at + k + 1);
    m.i.push(mid, at + RING - 1, at);
  }
  const w = HALFW[kind];
  m.box(-w + 0.27, 0.17, z0 + 0.3, w - 0.27, 0.56, z1 - 0.42, 1);
  m.box(-w - 0.13, rib(R, 0.62, 3) + 0.04, 0.6, -w + 0.02, rib(R, 0.62, 3) + 0.17, 0.74, 1);
  m.box(w - 0.02, rib(R, 0.62, 3) + 0.04, 0.6, w + 0.13, rib(R, 0.62, 3) + 0.17, 0.74, 1);
}
function strip(m, X, Y, mat, zs) {
  const n = X.length;
  for (let j = 0; j + 1 < n; j++) {
    const dx = X[j + 1] - X[j], dy = Y[j + 1] - Y[j], l = Math.sqrt(dx * dx + dy * dy), from = m.v.length / 8;
    for (let q = 0; q < zs.length; q++) { m.vert(X[j], Y[j], zs[q], -dy / l, dx / l, 0, mat, j); m.vert(X[j + 1], Y[j + 1], zs[q], -dy / l, dx / l, 0, mat, j + 1); }
    for (let q = 0; q + 1 < zs.length; q++) { const a = from + q * 2; m.quad(a, a + 2, a + 3, a + 1); }
  }
}
// Rows get longer with distance so that curves stay smooth near the car.
function rows() { const z = []; let d = -40; while (d < 1900) { z.push(d); d += d < 60 ? 3 : 3 + (d - 60) * 0.035; } return z; }
function buildMesh(id) {
  const m = new Mesh();
  // 0 sports car, 5 wheel and 10 tree are artwork and belong to the renderer.
  if (id === 0 || id === 5 || id === 10) return m;
  if (id < 4) carBody(m, id);
  else if (id === 4) {
    m.box(-1.27, 1.1, -5.6, 1.27, 3.85, 3.3, 16);
    m.box(-1.2, 1, 3.6, 1.2, 3.1, 5.6, 21);
    m.box(-0.9, 0.55, -5.5, 0.9, 1.1, 5.2, 1);
    m.box(-1.2, 0.5, -5.58, 1.2, 0.72, -5.48, 9);
  } else if (id === 6) {
    m.bar(0, 0, 0, 10, 0, 0, .11, 9, 8);
    for (let k = -1; k < 2; k += 2) { m.bar(0, 9.6, k * 2.4, 10.9, 0, 0, .06, 9, 6); m.box(k * 2.95 - .5, 10.8, -.17, k * 2.95 + .5, 10.94, .17, 9); m.box(k * 2.95 - .42, 10.77, -.13, k * 2.95 + .42, 10.81, .13, 13); }
  } else if (id === 7) {
    m.box(9.95, 0, -.2, 10.35, 8.6, .2, 9); m.box(-11.2, 0, -.2, -10.8, 8.6, .2, 9);
    m.box(-11, 8, -.16, 10.2, 8.25, .16, 9); m.box(-11, 6.5, -.16, 10.2, 6.7, .16, 9);
    for (let k = 0; k < 11; k++) m.bar(-11 + k * 1.93, 6.6, -10.04 + k * 1.93, 8.1, 0, 0, .05, 9, 5);
    m.face(-8.4, 5.9, -.24, -8.4, 8.7, -.24, -.6, 8.7, -.24, -.6, 5.9, -.24, 10, 0);
    m.face(.4, 5.9, -.24, .4, 8.7, -.24, 8.2, 8.7, -.24, 8.2, 5.9, -.24, 10, 1);
  } else if (id === 8) {
    m.box(-70, 6.4, -5.5, 70, 7.5, 5.5, 8); m.box(-70, 7.5, -5.5, 70, 8.4, -5.2, 8); m.box(-70, 7.5, 5.2, 70, 8.4, 5.5, 8);
    for (let k = 0; k < 4; k++) { const x = k === 0 ? -34.5 : k === 1 ? -11 : k === 2 ? 12.2 : 26; m.box(x - .55, 0, -4, x + .55, 6.4, -2.6, 8); m.box(x - .55, 0, 2.6, x + .55, 6.4, 4, 8); m.box(x - .8, 5.7, -4.6, x + .8, 6.4, 4.6, 8); }
  } else if (id === 9) m.box(-.5, 0, -.5, .5, 1, .5, 11);
  else if (id === 11) {
    m.box(-.25, 0, -.25, .25, 5, .25, 9); m.box(-5, 4.8, -.3, 5, 9.9, .1, 1);
    m.face(-4.8, 5, -.33, -4.8, 9.7, -.33, 4.8, 9.7, -.33, 4.8, 5, -.33, 17, 0);
  } else if (id === 12) {
    strip(m, [-700, -33, 11, 700], [0, 0, 0, 0], 19, rows());
  } else {
    const z = rows();
    strip(m, [10.1, 9.86, 9.95, 9.95, 9.86, 10.1], [.42, .5, .6, .66, .76, .84], 9, z);
    strip(m, [-9.7, -9.95, -10.1, -10.3, -10.5, -10.75], [0, .28, .95, .95, .28, 0], 8, z);
    strip(m, [-11.25, -11.5, -11.7, -11.9, -12.05, -12.3], [0, .28, .95, .95, .28, 0], 8, z);
    strip(m, [-32.6, -32.36, -32.45, -32.45, -32.36, -32.6], [.42, .5, .6, .66, .76, .84], 9, z);
  }
  return m;
}
