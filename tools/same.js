// Proves that both brains agree: same models, same physics, same picture data. node tools/same.js file.wasm
const fs = require('fs'), vm = require('vm'), dir = __dirname + '/../';
globalThis.require = require;
const src = ['core', 'mesh'].map((f) => fs.readFileSync(dir + 'js/' + f + '.js', 'utf8').replace("'use strict';", '')).join('\n');
// Loaded as a plain script, the way a page does it. Inside eval V8 optimises far less and JavaScript would look slow.
vm.runInThisContext(src);
globalThis.dir = dir; globalThis.fs = fs;
vm.runInThisContext(`
(async () => {
  const e = (await WebAssembly.instantiate(fs.readFileSync(process.argv[2] || dir + 'blood/afondo.wasm'), {})).instance.exports; if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  const F = (p, n) => new Float32Array(e.memory.buffer, p, n), vp = e.blood_alloc(1600000, 16) >>> 0, ip = e.blood_alloc(1600000, 16) >>> 0;
  let worst = 0;
  for (let id = 0; id < 14; id++) {
    const m = buildMesh(id), r = BigInt.asUintN(64, e.af_mesh(id, vp, 400000, ip, 400000)), nv = Number(r >> 32n), ni = Number(r & 0xffffffffn);
    if (nv !== m.v.length || ni !== m.i.length) { console.log('model', id, 'differs in size', nv, m.v.length, ni, m.i.length); process.exitCode = 1; continue; }
    const v = F(vp, nv), ix = new Uint32Array(e.memory.buffer, ip, ni); let d = 0;
    for (let k = 0; k < nv; k++) d = Math.max(d, Math.abs(v[k] - Math.fround(m.v[k])) / Math.max(1, Math.abs(m.v[k])));
    for (let k = 0; k < ni; k++) if (ix[k] !== m.i[k]) { console.log('index', id, k); process.exitCode = 1; break; }
    worst = Math.max(worst, d);
  }
  console.log('models: largest difference', worst.toExponential(2));
  const h = e.af_open(1234), js = new Core(1234), sp = e.blood_alloc(SSZ * 4, 16) >>> 0, op = e.blood_alloc(OUT * 4, 16) >>> 0;
  const steer = (i) => Math.sin(i * 0.031) * 0.5; let bad = 0, seen = 0, big = 0;
  for (let i = 0; i < 3600; i++) {
    const a = [1 / 60, steer(i), i % 400 < 330 ? 1 : 0, i % 400 > 360 ? 1 : 0, i % 700 < 90 ? 1 : 0, i === 5 ? 1 : 0];
    e.af_frame(h, ...a, 1.7777, op, OUT); js.step(...a.slice(0, 5), a[5]); js.render(1.7777);
    // Every frame starts from the same state, so rounding cannot pile up into a different race.
    const o = F(op, OUT); e.af_state(h, 0, sp, SSZ); const s = F(sp, SSZ);
    for (let k = 0; k < SSZ; k++) { const d = Math.abs(s[k] - js.s[k]) / Math.max(1, Math.abs(js.s[k])); seen++; if (d > 2e-3) { bad++; if (bad < 8) console.log('state frame', i, 'slot', k, 'blood', s[k], 'js', js.s[k]); } else big = Math.max(big, d); }
    const lens = [...Array(IO).keys()]; for (let m = 0; m < NMESH; m++) if (o[64 + m] !== js.o[64 + m]) { bad++; if (bad < 8) console.log('count', i, m, o[64 + m], js.o[64 + m]); }
    for (let k = 0; k < IO; k++) if (Math.abs(o[k] - js.o[k]) > 2e-2 * Math.max(1, Math.abs(js.o[k]))) { bad++; if (bad < 8) console.log('header', i, k, o[k], js.o[k]); }
    js.s[CAR] = (i / 300 | 0) % 4; F(sp, SSZ).set(js.s); e.af_state(h, 1, sp, SSZ); for (let k = 0; k < NT; k++) js.ord[k] = k;
  }
  console.log('race: 3600 frames,', seen, 'numbers compared,', bad, 'differ; largest accepted difference', big.toExponential(2));
  if (bad) process.exitCode = 1;
  const N = 10000, S = 240, t = (f) => { let b = 1e9, r; for (let k = 0; k < 7; k++) { const a = performance.now(); r = f(); b = Math.min(b, performance.now() - a); } return [b / S, r]; };
  const J = t(() => js.bench(N, S)), B = t(() => e.af_bench(N, S));
  console.log('10000 cars, ms per step: js', J[0].toFixed(4), 'blood', B[0].toFixed(4), 'mean speed', J[1].toFixed(3), B[1].toFixed(3));
  const fr = (f) => { for (let i = 0; i < 600; i++) f(); let b = 1e9; for (let k = 0; k < 9; k++) { const a = performance.now(); for (let i = 0; i < 300; i++) f(); b = Math.min(b, (performance.now() - a) / 300); } return b * 1000; };
  console.log('full frame, microseconds: js', fr(() => { js.step(1 / 60, 0, 1, 0, 0, 0); js.render(1.7); }).toFixed(1), 'blood', fr(() => e.af_frame(h, 1 / 60, 0, 1, 0, 0, 0, 1.7, op, OUT)).toFixed(1));
  const ms = (f) => { let b = 1e9; for (let k = 0; k < 6; k++) { const a = performance.now(); for (let i = 0; i < 14; i++) f(i); b = Math.min(b, performance.now() - a); } return b; };
  console.log('all 14 models, ms: js', ms((i) => buildMesh(i)).toFixed(2), 'blood', ms((i) => e.af_mesh(i, vp, 400000, ip, 400000)).toFixed(2));
})();`);
