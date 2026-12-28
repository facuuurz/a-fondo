// Bakes the Car Concept model (CC BY 4.0, Eric Chadwick / Darmstadt Graphics Group) into art/car.bin.
// node tools/car.mjs path/to/Models/CarConcept/glTF   (needs: npm i meshoptimizer pngjs)
import fs from 'fs';
import zlib from 'zlib';
import { createRequire } from 'module';
const need = createRequire(process.env.MODS || import.meta.url);
const { MeshoptSimplifier: S, MeshoptEncoder: E } = need('meshoptimizer'), { PNG } = need('pngjs');
await S.ready; await E.ready;
const dir = process.argv[2], G = JSON.parse(fs.readFileSync(dir + '/CarConcept.gltf')), bin = fs.readFileSync(dir + '/' + G.buffers[0].uri);
const N = { 5126: [Float32Array, 4], 5125: [Uint32Array, 4], 5123: [Uint16Array, 2], 5121: [Uint8Array, 1] }, W = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function read(i) { const a = G.accessors[i], v = G.bufferViews[a.bufferView], [T, b] = N[a.componentType], w = W[a.type], st = v.byteStride || w * b, out = new Float64Array(a.count * w), o = (v.byteOffset || 0) + (a.byteOffset || 0), dv = new DataView(bin.buffer, bin.byteOffset); for (let k = 0; k < a.count; k++) for (let j = 0; j < w; j++) { const p = o + k * st + j * b; out[k * w + j] = T === Float32Array ? dv.getFloat32(p, true) : T === Uint32Array ? dv.getUint32(p, true) : T === Uint16Array ? dv.getUint16(p, true) : dv.getUint8(p); } return out; }
const occ = PNG.sync.read(fs.readFileSync(dir + '/Occlusion.png')), ao = (u, v) => { const x = Math.min(occ.width - 1, Math.floor((u - Math.floor(u)) * occ.width)), y = Math.min(occ.height - 1, Math.floor((v - Math.floor(v)) * occ.height)); return occ.data[(y * occ.width + x) * 4] / 255; };
// Renderer materials, by glTF material index.
const MAT = { 0: 38, 1: 32, 2: 33, 3: 38, 4: 38, 5: 47, 6: 37, 7: 38, 8: 48, 10: 31, 11: 30, 12: 36, 13: 34, 14: 35, 15: 39, 16: 44, 17: 45, 18: 42, 19: 43, 20: 40, 21: 41, 28: 38 };
const skip = /License|Wipers|Pedal|Engine|HoodInterior|HoodUnder|InteriorRearHatch|InteriorDoor.0[456]|Floormats|SteeringEmblem|SteeringHandle|SteeringCylinder|SeatsFrame2|InteriorCage/;
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
function local(n) { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1]; }
const parts = [], wheelAt = {};
(function walk(list, M, wheel) {
  for (const i of list) {
    const n = G.nodes[i], nm = n.name || '', w = /^Wheel(Front|Rear)[LR]$/.test(nm) ? nm : wheel, T = mul(M, local(n));
    if (w && w === nm) wheelAt[w] = [T[12], T[13], T[14]];
    if (n.mesh !== undefined && !skip.test(nm) && (!w || w === 'WheelRearL')) for (const p of G.meshes[n.mesh].primitives) {
      const m = MAT[p.material]; if (!m) continue;
      const P = read(p.attributes.POSITION), Q = read(p.attributes.NORMAL), U = p.attributes.TEXCOORD_1 !== undefined ? read(p.attributes.TEXCOORD_1) : null, I = read(p.indices), c = P.length / 3, v = [];
      for (let k = 0; k < c; k++) {
        const a = P.subarray(k * 3, k * 3 + 3), b = Q.subarray(k * 3, k * 3 + 3), q = [0, 1, 2].map((r) => T[r] * a[0] + T[4 + r] * a[1] + T[8 + r] * a[2] + T[12 + r]), d = [0, 1, 2].map((r) => T[r] * b[0] + T[4 + r] * b[1] + T[8 + r] * b[2]), l = Math.hypot(...d) || 1;
        v.push([...q, d[0] / l, d[1] / l, d[2] / l, m, U ? ao(U[k * 2], U[k * 2 + 1]) : 1]);
      }
      parts.push({ v, i: Array.from(I), m, wheel: !!w, nm });
    }
    if (n.children) walk(n.children, T, w);
  }
})(G.scenes[0].nodes, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], null);
console.log('wheels', wheelAt);
function build(list, keep, move) {
  const V = [], groups = new Map();
  for (const p of list) { const g = groups.get(p.m) || groups.set(p.m, { v: [], i: [] }).get(p.m), base = g.v.length; for (const q of p.v) g.v.push(move(q)); for (const x of p.i) g.i.push(x + base); }
  const I = [], G2 = [];
  for (const [m, g] of [...groups].sort((a, b) => (a[0] === 32) - (b[0] === 32) || a[0] - b[0])) {
    const map = new Map(), rm = new Uint32Array(g.v.length), u = []; g.v.forEach((q, k) => { const s = q.map((x, j) => Math.round(x * (j < 3 ? 20000 : 40))).join(); let r = map.get(s); if (r === undefined) { r = u.length; map.set(s, r); u.push(q); } rm[k] = r; });
    const idx = new Uint32Array(g.i.map((x) => rm[x])), pos = new Float32Array(u.flatMap((q) => q.slice(0, 3))), at = new Float32Array(u.flatMap((q) => q.slice(3, 6)));
    const [r, err] = keep[m] || keep.d, target = Math.max(3 * Math.floor(idx.length / 3 * r), 60);
    const [out] = r >= 1 ? [idx] : S.simplifyWithAttributes(idx, pos, 3, at, 3, [0.5, 0.5, 0.5], null, target, err, []);
    const base = V.length; for (const q of u) V.push(q); for (const x of out) I.push(x + base); G2.push([m, out.length]);
  }
  // Drop unused vertices and order everything for the GPU.
  const ix = new Uint32Array(I), glass = G2.filter((g) => g[0] === 32).reduce((a, g) => a + g[1], 0), solid = ix.length - glass;
  const seen = new Int32Array(V.length).fill(-1); let c = 0; const vv = []; for (let k = 0; k < ix.length; k++) { if (seen[ix[k]] < 0) { seen[ix[k]] = c++; vv.push(V[ix[k]]); } ix[k] = seen[ix[k]]; }
  console.log('verts', vv.length, 'tris', ix.length / 3, 'glass', glass / 3, G2.map((g) => g[0] + ':' + g[1] / 3).join(' '));
  return { vv, ix, solid };
}
const body = parts.filter((p) => !p.wheel), wheel = parts.filter((p) => p.wheel), wc = wheelAt.WheelRearL;
// Slightly under life size so that it sits well in a 3.5 m lane; the wheel is stored with a 0.34 m radius.
const K = 0.93, KW = 0.34 / 0.384, B = (q) => { const r = q.slice(); r[0] *= K; r[1] *= K; r[2] = (r[2] - 0.24) * K; return r; }, Wm = (q) => { const r = q.slice(); r[0] = (r[0] - wc[0]) * KW; r[1] = (r[1] - wc[1]) * KW; r[2] = (r[2] - wc[2]) * KW; return r; };
let rad = 0, xs = [9, -9]; for (const p of wheel) if (p.m === 43) for (const q of p.v) { const r = Wm(q); rad = Math.max(rad, Math.hypot(r[1], r[2])); xs = [Math.min(xs[0], r[0]), Math.max(xs[1], r[0])]; } console.log('tyre radius', rad, 'x', xs);
const sets = [
  build(body, { d: [0.35, 0.004], 30: [0.5, 0.0012], 31: [0.42, 0.0015], 32: [0.45, 0.001], 33: [0.18, 0.004], 34: [1], 35: [1], 36: [1], 38: [0.3, 0.004], 37: [0.35, 0.004] }, B),
  build(body.filter((p) => ![37, 38, 47, 48].includes(p.m)), { d: [0.05, 0.03], 30: [0.07, 0.02], 31: [0.06, 0.02], 32: [0.08, 0.02], 34: [1], 35: [1], 36: [0.5, 0.02] }, B),
  build(wheel, { d: [0.3, 0.004], 41: [0.3, 0.004], 40: [0.35, 0.004], 44: [0.1, 0.01], 42: [1], 43: [1] }, Wm),
  build(wheel.filter((p) => p.m !== 44), { d: [0.05, 0.03], 41: [0.05, 0.03], 40: [0.1, 0.03], 42: [0.8, 0.01], 43: [0.8, 0.01] }, Wm)
];
const head = Buffer.alloc(4 + sets.length * 12); head.writeUInt32LE(sets.length, 0); const chunks = [head];
sets.forEach((s, k) => {
  head.writeUInt32LE(s.vv.length, 4 + k * 12); head.writeUInt32LE(s.ix.length, 8 + k * 12); head.writeUInt32LE(s.solid, 12 + k * 12);
  // Columns, delta coded: gzip loves them.
  const cols = [];
  for (let j = 0; j < 3; j++) { const b = Buffer.alloc(s.vv.length * 2); let last = 0; s.vv.forEach((q, i) => { const x = Math.round(q[j] * 6000), d = x - last; last = x; const z = ((d << 1) ^ (d >> 31)) & 65535; b[i] = z & 255; b[s.vv.length + i] = z >> 8; }); cols.push(b); }
  for (let j = 3; j < 6; j++) { const b = Buffer.alloc(s.vv.length); let last = 0; s.vv.forEach((q, i) => { const x = Math.round(q[j] * 127); b[i] = (x - last) & 255; last = x; }); cols.push(b); }
  cols.push(Buffer.from(s.vv.map((q) => q[6])), Buffer.from(s.vv.map((q) => Math.round(q[7] * 255))));
  const b = Buffer.alloc(s.ix.length * 3); let top = 0; s.ix.forEach((x, i) => { const z = top - x; if (x === top) top++; b[i] = z & 255; b[s.ix.length + i] = (z >> 8) & 255; b[s.ix.length * 2 + i] = z >> 16; }); cols.push(b); chunks.push(...cols);
});
const out = zlib.gzipSync(Buffer.concat(chunks), { level: 9 }); fs.writeFileSync(new URL('../art/car.bin.gz', import.meta.url), out); console.log('art/car.bin.gz', out.length);
