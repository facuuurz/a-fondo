// Plays many runs with a simple driver to check balance and that nothing breaks. node tools/bot.js [aggression]
const fs = require('fs');
eval(fs.readFileSync(__dirname + '/../js/core.js', 'utf8').replace("'use strict';", '') + `
function drive(c) {
  const s = c.s, x = s[PX], v = s[V];
  let best = 0, score = -1e9;
  for (let l = 0; l < 7; l++) {
    const lx = -6.6 + l * 2.2; let room = 200;
    for (let i = 0; i < NT; i++) { const q = TO + i * TSZ, d = s[q + 1]; if (d > -4 && d < room && Math.abs(s[q] - lx) < 2.25) room = Math.max(d - (v - s[q + 2]) * 0.3, -5); }
    const k = Math.min(room, 130) - Math.abs(lx - x) * 5; if (k > score) { score = k; best = lx; }
  }
  let ahead = 200, av = 0;
  for (let i = 0; i < NT; i++) { const q = TO + i * TSZ, d = s[q + 1]; if (d > 0 && d < ahead && Math.abs(s[q] - x) < 2) { ahead = d; av = s[q + 2]; } }
  const brake = ahead < (v - av) * 0.75 + 5 && v > av + 2 ? 1 : 0;
  c.step(1 / 60, clamp((best - x) * 0.45 - s[TH] * 2, -1, 1), brake ? 0 : 1, brake, s[NIT] > 0.5 && ahead > 90 ? 1 : 0, s[ST] !== 1 ? 1 : 0);
}
let R = [];
for (let n = 1; n <= 12; n++) {
  const c = new Core(n * 977), ev = {}; let f = 0;
  for (; f < 60 * 600; f++) { drive(c); for (let b = 0; b < 10; b++) if (c.s[EV] >> b & 1) ev[b] = (ev[b] || 0) + 1; if (c.s[ST] === 2) break; if (c.s.some((x) => !isFinite(x))) { console.log('NaN', n, f); break; } }
  console.log('run', n, 'secs', (f / 60) | 0, 'km', (c.s[DIST] / 1000).toFixed(1), 'score', c.s[SCORE] | 0, 'top', (c.s[TOP] * 3.6) | 0, 'why', c.s[WHY], 'crash', ev[0] || 0, 'near', ev[2] || 0, 'cp', ev[3] || 0, 'cops', ev[4] || 0, 'out', ev[5] || 0, 'lost', ev[9] || 0);
}`);
