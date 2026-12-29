// A FONDO: the game's brain in JavaScript. blood/src holds the same program in Blood.
// Everything the page needs leaves through one Float32Array: a 128-slot header, then model instances, then lights.
'use strict';
const LANES = [-5.25, -1.75, 1.75, 5.25];
const CAP = 160, ISZ = 16, NMESH = 12, IO = 128, GO = IO + NMESH * CAP * ISZ, GCAP = 1400, GSZ = 8, OUT = GO + GCAP * GSZ;
const NT = 42, TSZ = 12, NO = 36, OSZ = 6, NC = 2, CSZ = 10, NP = 220, PSZ = 8;
const TO = 64, OO = TO + NT * TSZ, CO = OO + NO * OSZ, PO = CO + NC * CSZ, SSZ = PO + NP * PSZ;
// Slots of the state array.
const ST = 0, T = 1, PX = 2, V = 3, TH = 4, STR = 5, NIT = 6, TIME = 7, DIST = 8, SCORE = 9, COMBO = 10, COMBOT = 11, BASE = 12, P = 13, PH = 14,
  SHAKE = 19, BOOST = 20, RPM = 21, GEAR = 22, CPD = 23, CPS = 24, TOP = 25, PASSED = 26, CRASH = 27, SPIN = 28, BUST = 29, COPT = 30, RHI = 31, RLO = 32,
  CAMX = 33, CAMD = 34, PITCH = 35, ROLL = 36, ORBIT = 37, EV = 38, WHEEL = 39, WHY = 40, NP_AT = 41, BRAKE = 42, DUSK = 43, YAWX = 44, VX = 45, YR = 46, SLIP = 47, RV = 48, PV = 49, CAR = 50, HOLD = 51, DRIFT = 52, BEND = 53, GUST = 54, GSIDE = 55, WHL = 56, CAMA = 57;
const AXF = 1.2, AXR = 1.4, SPINR = 0.9; // axles ahead of and behind the centre, and how hard the body is to spin (radius squared)
// The four cars: top speed, pull, how far they turn, grip, how fast they burn nitro. Then their paint and rims.
const C_MAX = [84, 79, 82, 92], C_PULL = [17, 17.5, 21, 16], C_TURN = [0.3, 0.36, 0.31, 0.26], C_GRIP = [26, 31, 26, 21], C_BURN = [0.24, 0.24, 0.17, 0.24];
const C_RGB = [0.36, 0.004, 0.012, 0.008, 0.075, 0.4, 0.62, 0.4, 0.012, 0.022, 0.024, 0.03], C_RIM = [0, 0, 0, 0.72, 0.73, 0.75, 0.03, 0.03, 0.035, 0.42, 0.25, 0.08];
const WX = [90, 0.002618, 26, 0.005712, 7, 0.012083], WY = [6, 0.006981, 1.6, 0.01904];
const E_CRASH = 1, E_BUMP = 2, E_NEAR = 4, E_CP = 8, E_COP = 16, E_COPOUT = 32, E_OVER = 64, E_START = 128, E_SCRAPE = 256, E_LOST = 512;
const HALFL = [2.03, 2.35, 2.3, 2.6, 5.6], HALFW = [1.02, 0.93, 0.95, 0.97, 1.27];

function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function mixf(a, b, t) { return a + (b - a) * t; }
function hash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) & 0xffff) / 65535;
}

class Core {
  constructor(seed) {
    this.s = new Float32Array(SSZ);
    this.o = new Float32Array(OUT);
    this.ord = new Int32Array(NT);
    this.gap = new Float32Array(NT * 6);
    this.was = new Float32Array(NT);
    this.reset(seed);
  }
  rnd() {
    const s = this.s;
    let x = ((s[RHI] << 16) | s[RLO]) >>> 0;
    x = (x ^ (x << 13)) >>> 0; x = (x ^ (x >>> 17)) >>> 0; x = (x ^ (x << 5)) >>> 0;
    s[RHI] = x >>> 16; s[RLO] = x & 65535;
    return (x >>> 8) / 16777216;
  }
  reset(seed) {
    const s = this.s;
    s.fill(0);
    s[RHI] = (seed >>> 16) | 1; s[RLO] = seed & 65535;
    s[PX] = 1.75; s[V] = 27; s[NIT] = 0.4; s[TIME] = 45; s[CPD] = 1800; s[CAMD] = -6; s[COPT] = 24; s[DUSK] = 0.6;
    for (let k = 0; k < 5; k++) s[PH + k] = this.rnd() * 6.28;
    for (let i = 0; i < NT; i++) {
      this.ord[i] = i;
      this.spawnCar(i, -110 + (i >> 2) * 82 + this.rnd() * 26, i & 3);
    }
    for (let i = 0; i < NO; i++) this.spawnOnc(i, -60 + i * 26 + this.rnd() * 12);
  }
  spawnCar(i, d, lane) {
    const s = this.s, c = TO + i * TSZ, r = this.rnd();
    const type = lane === 3 ? (r < 0.42 ? 4 : r < 0.6 ? 3 : 1) : lane === 0 ? (r < 0.5 ? 1 : 2) : r < 0.45 ? 1 : r < 0.75 ? 2 : r < 0.92 ? 3 : 4;
    const v0 = 33 - lane * 3.2 + this.rnd() * 5 - (type === 4 ? 4 : 0);
    s[c] = LANES[lane]; s[c + 1] = d; s[c + 2] = v0; s[c + 3] = v0; s[c + 4] = lane; s[c + 5] = 0; s[c + 6] = type; s[c + 7] = this.rnd();
    s[c + 8] = 0; s[c + 9] = 0; s[c + 10] = 0; s[c + 11] = 2 + this.rnd() * 6;
  }
  spawnOnc(i, d) {
    const s = this.s, c = OO + i * OSZ, lane = i & 3, r = this.rnd();
    s[c] = -16.75 - lane * 3.5; s[c + 1] = d; s[c + 2] = 36 - lane * 3; s[c + 3] = lane === 3 && r < 0.5 ? 4 : r < 0.5 ? 1 : r < 0.8 ? 2 : 3; s[c + 4] = this.rnd(); s[c + 5] = 0;
  }
  start() {
    const s = this.s;
    s[ST] = 1; s[T] = 0; s[V] = Math.max(s[V], 27); s[NIT] = 0.5; s[TIME] = 45; s[DIST] = 0; s[SCORE] = 0; s[COMBO] = 0; s[COMBOT] = 0; s[CPD] = 1800; s[CPS] = 0;
    s[TOP] = 0; s[PASSED] = 0; s[CRASH] = 0; s[BUST] = 0; s[COPT] = 24; s[WHY] = 0; s[DUSK] = 0.52; s[SPIN] = 0; s[SHAKE] = 0;
    for (let i = 0; i < NC; i++) s[CO + i * CSZ] = 0;
    for (let i = 0; i < NT; i++) { const c = TO + i * TSZ; if (Math.abs(s[c + 1]) < 30) this.spawnCar(i, 70 + i * 7, i & 3); }
    s[EV] = s[EV] | E_START;
  }
  spark(x, y, d, n, kind, pow) {
    const s = this.s;
    for (let k = 0; k < n; k++) {
      const i = s[NP_AT] | 0, q = PO + i * PSZ;
      s[NP_AT] = (i + 1) % NP;
      s[q] = x; s[q + 1] = y; s[q + 2] = d;
      s[q + 3] = (this.rnd() - 0.5) * 7 * pow; s[q + 4] = this.rnd() * 5 * pow; s[q + 5] = (this.rnd() - 0.7) * 16 * pow;
      s[q + 6] = 0.35 + this.rnd() * 0.6; s[q + 7] = kind;
    }
  }

  // Car following and lane changes for n cars stored in `a` from `at`. Linear in n once nearly sorted.
  traffic(a, at, n, ord, gap, dt, px, pv, hasPlayer) {
    for (let i = 1; i < n; i++) {
      const c = ord[i], d = a[at + c * TSZ + 1];
      let j = i - 1;
      while (j >= 0 && a[at + ord[j] * TSZ + 1] > d) { ord[j + 1] = ord[j]; j--; }
      ord[j + 1] = c;
    }
    let l0 = -1, l1 = -1, l2 = -1, l3 = -1;
    for (let i = 0; i < n; i++) {
      const c = ord[i], q = at + c * TSZ, lane = a[q + 4] | 0, d = a[q + 1];
      const lf = lane === 1 ? l0 : lane === 2 ? l1 : lane === 3 ? l2 : -1, rt = lane === 0 ? l1 : lane === 1 ? l2 : lane === 2 ? l3 : -1;
      gap[c * 6 + 4] = lf < 0 ? 999 : d - a[at + lf * TSZ + 1];
      gap[c * 6 + 5] = rt < 0 ? 999 : d - a[at + rt * TSZ + 1];
      if (lane === 0) l0 = c; else if (lane === 1) l1 = c; else if (lane === 2) l2 = c; else l3 = c;
    }
    l0 = l1 = l2 = l3 = -1;
    for (let i = n - 1; i >= 0; i--) {
      const c = ord[i], q = at + c * TSZ, lane = a[q + 4] | 0, d = a[q + 1];
      const me = lane === 0 ? l0 : lane === 1 ? l1 : lane === 2 ? l2 : l3;
      const lf = lane === 1 ? l0 : lane === 2 ? l1 : lane === 3 ? l2 : -1, rt = lane === 0 ? l1 : lane === 1 ? l2 : lane === 2 ? l3 : -1;
      const len = a[q + 6] === 4 ? 5.6 : 2.4;
      const g = c * 6;
      gap[g] = me < 0 ? 999 : a[at + me * TSZ + 1] - d - len - (a[at + me * TSZ + 6] === 4 ? 5.6 : 2.4);
      gap[g + 1] = me < 0 ? 40 : a[at + me * TSZ + 2];
      gap[g + 2] = lf < 0 ? 999 : a[at + lf * TSZ + 1] - d;
      gap[g + 3] = rt < 0 ? 999 : a[at + rt * TSZ + 1] - d;
      if (lane === 0) l0 = c; else if (lane === 1) l1 = c; else if (lane === 2) l2 = c; else l3 = c;
    }
    for (let c = 0; c < n; c++) {
      const q = at + c * TSZ, g = c * 6;
      let v = a[q + 2];
      if (a[q + 10] > 0) {
        a[q + 10] -= dt;
        v = Math.max(v - 7 * dt, 0);
        a[q + 8] += a[q + 9] * dt;
        a[q + 9] *= 1 - Math.min(dt * 0.9, 1);
        a[q] = clamp(a[q] + a[q + 5] * dt, -8.8, 8.8);
        a[q + 5] *= 1 - Math.min(dt * 1.5, 1);
        if (a[q + 10] <= 0) a[q + 10] = 0.01;
      } else {
        let gp = gap[g], lv = gap[g + 1];
        const d = a[q + 1];
        if (hasPlayer && d < 0 && Math.abs(a[q] - px) < 2.1 && -d - 4.8 < gp) { gp = -d - 4.8; lv = pv; }
        gp = Math.max(gp, 0.5);
        const v0 = a[q + 3], want = 3 + v * 1.1 + v * (v - lv) / 9;
        const r = v / v0, z = Math.max(want, 0) / gp;
        const acc = clamp(2.2 * (1 - r * r * r * r - z * z), -9, 2.2);
        v = Math.max(v + acc * dt, 0);
        a[q + 9] = acc;
        a[q + 11] -= dt;
        const lane = a[q + 4] | 0;
        if (a[q + 11] <= 0) {
          a[q + 11] = 1.5 + (a[q + 7] * 7919 % 1) * 3;
          if (gp < 38 && lv < v0 - 1) {
            const okL = lane > 0 && gap[g + 2] > gp + 18 && gap[g + 4] > 16, okR = lane < 3 && gap[g + 3] > gp + 18 && gap[g + 5] > 16;
            const to = okL ? lane - 1 : okR ? lane + 1 : lane;
            const block = hasPlayer && d < 14 && d > -26 && Math.abs(LANES[to] - px) < 2.6;
            if (to !== lane && !block) { a[q + 4] = to; a[q + 11] = 6; }
          }
        }
        const dx = LANES[a[q + 4] | 0] - a[q], st = clamp(dx, -1, 1) * 1.7;
        a[q] += st * dt;
        a[q + 8] += (st / Math.max(v, 8) - a[q + 8]) * Math.min(dt * 5, 1);
      }
      a[q + 2] = v;
      a[q + 1] += (v - pv) * dt;
    }
  }

  // Two boxes: 0 apart, 1 end to end, 2 side by side.
  touch(dx, dd, w, l) {
    const ox = w - Math.abs(dx), od = l - Math.abs(dd);
    if (ox <= 0 || od <= 0) return 0;
    return ox * 2.2 > od ? 1 : 2;
  }
  hitPlayer(c, type, copCar) {
    const s = this.s, w = 0.96 + HALFW[type], l = 2.2 + HALFL[type], dx = s[c] - s[PX], dd = s[c + 1], h = this.touch(dx, dd, w, l);
    if (h === 0) return;
    const vAt = c + 2, rel = s[V] - s[vAt], heavy = type === 4 ? 0.25 : 0.7, side = dx < 0 ? -1 : 1;
    if (h === 1) {
      if (dd > 0 && rel > 0) {
        s[vAt] += rel * heavy;
        s[V] = Math.max(s[V] - rel * (rel > 20 ? 0.9 : 0.7), 3);
        s[c + 1] = l + 0.05;
        this.spark(s[PX] + dx * 0.5, 0.6, 2.2, rel > 20 ? 60 : rel > 3 ? 14 : 0, 0, rel > 20 ? 1.4 : 0.6);
        if (rel > 20) {
          s[CRASH] = 1; s[SHAKE] = 1; s[COMBO] = 0; s[SPIN] = (this.rnd() - 0.5) * 0.9; s[VX] -= side * 3;
          if (!copCar) { s[c + 10] = 5; s[c + 9] = side * (1.5 + this.rnd() * 3); s[c + 5] = side * 3; }
          s[EV] = s[EV] | E_CRASH;
        } else { if (rel > 3) { s[SHAKE] = Math.max(s[SHAKE], 0.45); s[COMBO] = 0; s[EV] = s[EV] | E_BUMP; } }
      } else if (dd < 0 && rel < 0) {
        s[V] -= rel * 0.4; s[vAt] += rel * 0.6; s[c + 1] = -l - 0.05;
        if (rel < -3) { s[SHAKE] = Math.max(s[SHAKE], 0.4); s[EV] = s[EV] | E_BUMP; }
      }
    } else {
      const push = (w - Math.abs(dx)) * side;
      s[PX] -= push * 0.55; s[c] += push * 0.5;
      s[TH] -= side * 0.03; s[VX] -= side * 2.5; s[V] *= 0.985;
      s[SHAKE] = Math.max(s[SHAKE], 0.3);
      this.spark(s[PX] + side * 0.98, 0.7, dd * 0.4, 5, 0, 0.5);
      s[EV] = s[EV] | E_SCRAPE;
      if (!copCar && s[c + 10] === 0 && Math.abs(rel) > 14) { s[c + 10] = 3; s[c + 9] = side * 1.2; s[c + 5] = side * 2; }
    }
  }
  over(why) { const s = this.s; s[ST] = 2; s[T] = 0; s[WHY] = why; s[EV] = s[EV] | E_OVER; }

  step(dt0, steer, gas, brake, nitro, go) {
    const s = this.s;
    s[EV] = 0;
    if (go && (s[ST] === 0 || (s[ST] === 2 && s[T] > 1.2))) this.start();
    s[CRASH] = Math.max(s[CRASH] - dt0 * 0.9, 0);
    const dt = clamp(dt0, 0, 0.05) * (s[CRASH] > 0.35 ? 0.35 : 1), run = s[ST] === 1;
    s[T] += dt;
    let v = s[V];
    const id = s[CAR] | 0;
    if (!run) { steer = clamp((1.75 - s[PX]) * 0.4, -0.4, 0.4); gas = 0; brake = 0; nitro = 0; v += ((s[ST] === 0 ? 27 : 12) - v) * Math.min(dt * 0.8, 1); }
    // Engine, brakes and nitro.
    const burn = nitro > 0 && s[NIT] > 0 && run && gas >= 0;
    s[BOOST] += ((burn ? 1 : 0) - s[BOOST]) * Math.min(dt * 5, 1);
    if (burn) s[NIT] = Math.max(s[NIT] - dt * C_BURN[id], 0);
    const vmax = C_MAX[id] + s[BOOST] * 22;
    if (gas > 0 || burn) v += (C_PULL[id] * Math.max(1 - Math.pow(v / vmax, 1.7), -0.6) + (burn ? 11 : 0)) * dt * Math.max(gas, burn ? 1 : 0);
    else if (run) v -= (1.2 + v * v * 0.0009) * dt;
    if (brake > 0) v -= 26 * brake * dt * (1 - s[DRIFT] * 0.75);
    v = Math.max(v, 0);
    s[BRAKE] = brake > 0 ? 1 : 0;
    // The driver: a key turns the wheel at a limited rate, quicker when it goes back or across, and asks for a direction of travel.
    const lean = Math.abs(steer), across = steer * s[STR] < 0, back = lean < 0.05 || across;
    s[STR] += clamp(steer - s[STR], -dt * (across ? 18 : 11), dt * (across ? 18 : 11));
    s[HOLD] = back ? Math.max(s[HOLD] - dt * 5, 0) : Math.min(s[HOLD] + dt * 1.8 * lean, 1);
    // A touch of brake while turning starts a drift. It lives on as long as the wheel is held, with the throttle open.
    if (brake > 0 && lean > 0.35 && v > 18 && run) s[DRIFT] = Math.min(s[DRIFT] + dt * 6, 1);
    else s[DRIFT] = Math.max(s[DRIFT] - dt * (back || v < 16 ? 3.5 : brake > 0 ? 0 : 0.55), 0);
    const drift = s[DRIFT], edge = s[PX] * steer > 0 ? clamp((9.1 - Math.abs(s[PX])) * 0.45, 0.08, 1) : 1; // The barrier is felt before it is hit.
    const aim = s[STR] * C_TURN[id] * (1 + s[HOLD] * 0.45 + drift * 0.3) * edge / (1 + v * 0.0105);
    // The car: two axles, each tyre pushing sideways against its own slip, after Marco Monster's model and carphysics2d (MIT).
    // Because the tyres push the car across while they turn it, the nose and the path go together.
    const h = dt / 4, was = s[VX], hold = C_GRIP[id], rear = hold * (1 - drift * 0.5), top = 75;
    let wheel = s[WHL];
    for (let k = 0; k < 4; k++) {
      const sn = Math.sin(s[TH]), cs = Math.cos(s[TH]), side = s[VX] * cs - v * sn;
      const want = clamp((AXF + AXR) * (aim - s[TH]) * 16 / Math.max(v, 9) + side / Math.max(v, 9) * 0.5, -0.5, 0.5);
      wheel += clamp(want - wheel, -10 * h, 10 * h);
      const f = clamp(-hold * (side + AXF * s[YR] - v * wheel), -top, top), r = clamp(-rear * (side - AXR * s[YR]), -top, top);
      s[YR] += (f * AXF - r * AXR) / (2 * SPINR) * h;
      s[TH] += s[YR] * h;
      s[VX] += (f + r) * 0.5 * cs * h;
    }
    s[WHL] = wheel;
    if (drift > 0.3) s[NIT] = Math.min(s[NIT] + dt * 0.07 * drift, 1);
    s[SLIP] = s[TH] - Math.atan2(s[VX], Math.max(v, 8));
    v *= 1 - Math.min((Math.abs(s[SLIP]) * 0.8 + drift * 0.16) * dt, 0.1);
    const side_g = clamp((s[VX] - was) / Math.max(dt, 0.001), -40, 40);
    let bendK = 0;
    for (let k = 0; k < 3; k++) bendK -= WX[k * 2] * WX[k * 2 + 1] * WX[k * 2 + 1] * Math.sin(s[PH + k]);
    s[PX] += (s[VX] - bendK * v * v * 0.07) * dt;
    s[SPIN] *= 1 - Math.min(dt * 1.8, 1);
    s[YAWX] += (s[STR] * (0.05 + s[DRIFT] * 0.45) * Math.min(v / 40, 1) + bendK * v * 0.25 - s[YAWX]) * Math.min(dt * 6, 1);
    s[BEND] = bendK;
    if (Math.abs(s[PX]) > 8.75) {
      const side = s[PX] < 0 ? -1 : 1;
      s[PX] = side * 8.75;
      if (s[TH] * side > 0) s[TH] *= -0.25;
      if (s[VX] * side > 0) s[VX] *= -0.3;
      s[YR] = 0;
      v *= 1 - Math.min(dt * 0.9, 1);
      s[SHAKE] = Math.max(s[SHAKE], 0.35);
      if (this.rnd() < 0.7) this.spark(side * 9.7, 0.6, this.rnd() * 2, 3, 0, 0.5);
      s[EV] = s[EV] | E_SCRAPE;
    }
    s[V] = v;
    // The world moves, the car stays at zero.
    const move = v * dt;
    s[P] += move;
    if (s[P] >= 1000) { s[P] -= 1000; s[BASE] += 1; }
    for (let k = 0; k < 5; k++) {
      const w = k < 3 ? WX[k * 2 + 1] : WY[(k - 3) * 2 + 1];
      s[PH + k] = (s[PH + k] + w * move) % 6.2831853;
    }
    s[WHEEL] = (s[WHEEL] + move / 0.34) % 6.2831853;
    s[SHAKE] = Math.max(s[SHAKE] - dt * 1.6, 0);
    this.passing(dt, v, run);
    for (let i = 0; i < NO; i++) {
      const c = OO + i * OSZ;
      s[c + 1] -= (v + s[c + 2]) * dt;
      if (s[c + 1] < -70) this.spawnOnc(i, s[c + 1] + NO * 26);
    }
    this.cops(dt, run);
    for (let i = 0; i < NP; i++) {
      const q = PO + i * PSZ;
      if (s[q + 6] > 0) {
        s[q + 6] -= dt; s[q + 4] -= 9.8 * dt;
        s[q] += s[q + 3] * dt; s[q + 1] += s[q + 4] * dt; s[q + 2] += (s[q + 5] - v * 0.35) * dt;
        if (s[q + 1] < 0.03) { s[q + 1] = 0.03; s[q + 4] *= -0.4; }
      }
    }
    if (run) this.rules(dt);
    else if (s[ST] === 0) s[ORBIT] += dt;
    // Gears only matter for the ear and the needle.
    const ratio = clamp(v / 84, 0, 1.3), g = clamp(Math.floor(Math.sqrt(ratio) * 6.2) + 1, 1, 6), lo = ((g - 1) / 6.2) * ((g - 1) / 6.2), hi = (g / 6.2) * (g / 6.2);
    s[GEAR] = g;
    s[RPM] += (0.32 + 0.66 * clamp((ratio - lo) / (hi - lo), 0, 1.05) - s[RPM]) * Math.min(dt * 9, 1);
    // Suspension: two damped springs, pushed by brakes, throttle, cornering and the road itself.
    s[PV] += (((brake > 0 ? 0.034 : gas > 0 ? -0.013 - s[BOOST] * 0.016 : 0) - s[PITCH]) * 120 - s[PV] * 11 + (Math.sin(s[T] * 47) + Math.sin(s[T] * 31)) * v * 0.0022) * dt;
    s[PITCH] += s[PV] * dt;
    s[RV] += ((s[STR] * 0.012 + side_g * 0.0015 - s[ROLL]) * 140 - s[RV] * 12 + Math.sin(s[T] * 39) * v * 0.0016) * dt;
    s[ROLL] += s[RV] * dt;
    s[GUST] = Math.max(s[GUST] - dt * 3.2, 0);
    // The camera stays a beat behind: the car slides across the picture and shows its flank while it turns.
    s[CAMX] += (s[PX] - s[CAMX]) * Math.min(dt * 18, 1);
    s[CAMA] += (Math.atan2(s[VX], Math.max(v, 10)) - s[CAMA]) * Math.min(dt * 7, 1);
    s[CAMD] += (-4.75 - v * 0.009 - s[BOOST] * 1.3 - s[CAMD]) * Math.min(dt * 3, 1);
  }
  passing(dt, v, run) {
    const s = this.s, was = this.was;
    for (let i = 0; i < NT; i++) was[i] = s[TO + i * TSZ + 1];
    this.traffic(s, TO, NT, this.ord, this.gap, dt, s[PX], v, true);
    for (let i = 0; i < NT; i++) {
      const c = TO + i * TSZ, d = s[c + 1], type = s[c + 6] | 0;
      if (d < -130) { this.spawnCar(i, 700 + this.rnd() * 110, i & 3); continue; }
      if (d > 830) { this.spawnCar(i, -120, i & 3); s[c + 3] += 6; continue; }
      if (run && was[i] > 0 && d <= 0) {
        s[PASSED] += 1;
        const gapX = Math.abs(s[c] - s[PX]) - 0.98 - HALFW[type];
        if (gapX < 1.25 && gapX > 0 && v - s[c + 2] > 13 && s[c + 10] === 0) {
          s[COMBO] = Math.min(s[COMBO] + 1, 20); s[COMBOT] = 3.2;
          s[SCORE] += 100 * s[COMBO]; s[NIT] = Math.min(s[NIT] + 0.09, 1);
          s[GUST] = 1 - gapX * 0.4; s[GSIDE] = s[c] > s[PX] ? 1 : -1;
          s[EV] = s[EV] | E_NEAR;
        }
      }
      if (Math.abs(d) < 9 && s[ST] !== 0) this.hitPlayer(c, type, false);
    }
  }
  cops(dt, run) {
    const s = this.s;
    if (run) {
      s[COPT] -= dt;
      if (s[COPT] <= 0) {
        s[COPT] = 22;
        for (let i = 0; i < NC; i++) {
          const c = CO + i * CSZ;
          if (s[c] === 0) { s[c] = 1; s[c + 1] = s[PX] > 0 ? -5.25 : 5.25; s[c + 2] = -85; s[c + 3] = s[V] + 12; s[c + 4] = 0; s[c + 5] = 0; s[c + 6] = 0; s[c + 7] = 0; s[EV] = s[EV] | E_COP; break; }
        }
      }
    }
    let near = 0;
    for (let i = 0; i < NC; i++) {
      const c = CO + i * CSZ;
      if (s[c] === 0) continue;
      let x = s[c + 1], d = s[c + 2], v = s[c + 3];
      if (s[c + 6] > 0) {
        s[c + 6] -= dt; v = Math.max(v - 14 * dt, 0); s[c + 4] += s[c + 5] * dt; s[c + 5] *= 1 - Math.min(dt, 1);
      } else {
        const side = i === 0 ? 2.3 : -2.3;
        let tx = clamp(d < -9 ? s[PX] : s[PX] + (d < 1.5 ? side : 0), -8.4, 8.4);
        let brakeFor = 99;
        for (let k = 0; k < NT; k++) {
          const q = TO + k * TSZ, gd = s[q + 1] - d;
          if (gd > 0 && gd < 14 + (v - s[q + 2]) * 1.7 && Math.abs(s[q] - x) < 2.4 && gd < brakeFor) {
            brakeFor = gd;
            tx = clamp(s[q] + (s[q] > x || s[q] > 5 ? -3.4 : 3.4), -8.4, 8.4);
          }
        }
        const chase = d < -10 ? s[V] + clamp(-d * 0.35, 3, 20) : s[V] - d * 0.8;
        v += clamp(Math.min(chase, 97) - v, -20, 13) * Math.min(dt * 1.6, 1);
        if (brakeFor < 6 + (v - s[V]) * 0.6) v -= 26 * dt;
        const mv = clamp((tx - x) * 3, -9, 9) * Math.min(v / 20, 1);
        x += mv * dt;
        s[c + 4] += (mv / Math.max(v, 12) - s[c + 4]) * Math.min(dt * 7, 1);
        for (let k = 0; k < NT; k++) {
          const q = TO + k * TSZ, type = s[q + 6] | 0, h = this.touch(s[q] - x, s[q + 1] - d, 0.9 + HALFW[type], 2.1 + HALFL[type]);
          if (h === 1 && v - s[q + 2] > 17) {
            s[c + 6] = 6; s[c + 5] = (this.rnd() - 0.5) * 7; v *= 0.35;
            s[q + 10] = 4; s[q + 9] = (this.rnd() - 0.5) * 4; s[q + 2] += 6;
            this.spark(x, 0.6, d + 2, 50, 0, 1.3);
            if (run) { s[SCORE] += 1000; s[EV] = s[EV] | E_COPOUT; }
          } else if (h === 1) { if (s[q + 1] > d) v = Math.min(v, s[q + 2]); }
          else if (h === 2) x -= (s[q] > x ? 1 : -1) * 2.5 * dt;
        }
      }
      d += (v - s[V]) * dt;
      s[c + 1] = x; s[c + 2] = d; s[c + 3] = v;
      if (Math.abs(d) < 5 && s[ST] !== 0) {
        // Same box test as traffic, on a scratch view of the patrol car.
        s[c + 7] = x; s[c + 8] = d; s[c + 9] = v;
        this.hitPlayer(c + 7, 1, true);
        s[c + 1] = s[c + 7]; s[c + 2] = s[c + 8]; s[c + 3] = s[c + 9];
      }
      if (d < -240 || d > 300) { if (run && d < 0 && s[c + 6] <= 0) { s[SCORE] += 500; s[EV] = s[EV] | E_LOST; } s[c] = 0; continue; }
      if (s[c + 6] <= 0 && Math.abs(d) < 16) near = 1;
    }
    if (run) {
      s[BUST] = clamp(s[BUST] + (near > 0 && s[V] < 13 ? dt / 2.2 : -dt * 0.7), 0, 1);
      if (s[BUST] >= 1) this.over(2);
    }
  }
  rules(dt) {
    const s = this.s, move = s[V] * dt;
    s[DIST] += move; s[SCORE] += move * 0.5; s[TOP] = Math.max(s[TOP], s[V]);
    s[DUSK] = Math.min(s[DUSK] + dt / 110, 1);
    s[NIT] = Math.min(s[NIT] + dt * 0.012, 1);
    if (s[COMBOT] > 0) { s[COMBOT] -= dt; if (s[COMBOT] <= 0) s[COMBO] = 0; }
    s[TIME] -= dt; s[CPD] -= move;
    if (s[CPD] <= 0) { s[CPD] += 1800; s[CPS] += 1; s[TIME] = Math.min(s[TIME] + Math.max(33 - s[CPS] * 0.8, 22), 99); s[SCORE] += 500; s[EV] = s[EV] | E_CP; }
    if (s[TIME] <= 0) { s[TIME] = 0; this.over(1); }
  }

  // ---- What the page draws ----
  inst(m, x, y, d, yaw, sx, sy, sz, seed, r, g, b, flag, pitch, roll) {
    const o = this.o, n = o[64 + m];
    if (n >= CAP) return;
    o[64 + m] = n + 1;
    const q = IO + (m * CAP + n) * ISZ;
    o[q] = x; o[q + 1] = y; o[q + 2] = d; o[q + 3] = yaw; o[q + 4] = sx; o[q + 5] = sy; o[q + 6] = sz; o[q + 7] = seed;
    o[q + 8] = r; o[q + 9] = g; o[q + 10] = b; o[q + 11] = flag; o[q + 12] = pitch; o[q + 13] = roll; o[q + 14] = 0; o[q + 15] = 0;
  }
  glow(x, y, d, size, r, g, b, kind) {
    const o = this.o, n = o[63];
    if (n >= GCAP) return;
    o[63] = n + 1;
    const q = GO + n * GSZ;
    o[q] = x; o[q + 1] = y; o[q + 2] = d; o[q + 3] = size; o[q + 4] = r; o[q + 5] = g; o[q + 6] = b; o[q + 7] = kind;
  }
  car(kind, x, d, yaw, seed, r, g, b, brake, spin, steer, pitch, roll) {
    this.inst(kind, x, 0, d, yaw, 1, 1, 1, seed, r, g, b, brake, pitch, roll);
    if (d > 150 || d < -30) return;
    const c = Math.cos(yaw), n = Math.sin(yaw);
    const wx = kind === 4 ? 1.05 : kind === 0 ? 0.912 : HALFW[kind] - 0.14, wr = kind === 0 ? 1.05 : kind === 2 ? 1.1 : kind === 4 ? 1.45 : 0.98;
    const f = kind === 0 ? 1.158 : kind === 1 ? 1.4 : kind === 2 ? 1.38 : kind === 3 ? 1.65 : 4.3, k = kind === 0 ? -1.445 : kind === 1 ? -1.38 : kind === 2 ? -1.35 : kind === 3 ? -1.6 : -3.9;
    const axles = kind === 4 ? 3 : 2;
    for (let i = 0; i < axles * 2; i++) {
      const sd = i % 2 === 0 ? -1 : 1, z = i < 2 ? k : i < 4 ? f : k + 1.25;
      this.inst(5, x + c * sd * wx + n * z, 0.34 * wr, d - n * sd * wx + c * z, yaw + (i > 1 && i < 4 ? steer : 0) + (sd < 0 ? 3.14159265 : 0), kind === 4 ? 1.6 : 1.05, wr, wr, sd < 0 ? -spin : spin, 0, 0, 0, 0, 0, 0);
    }
  }
  tails(kind, x, d, yaw, brake) {
    const c = Math.cos(yaw), n = Math.sin(yaw), l = -HALFL[kind], w = HALFW[kind] * (kind === 4 ? 0.8 : kind === 0 ? 0.5 : 0.76), y = kind === 0 ? 0.885 : kind === 1 ? 0.88 : kind === 4 ? 0.95 : 1.05, p = brake > 0 ? 2.6 : 0.8;
    if (c < 0.2) return;
    this.glow(x - c * w + n * l, y, d + n * w + c * l - 0.06, 0.62 + brake * 0.3, p, p * 0.05, p * 0.03, 0);
    this.glow(x + c * w + n * l, y, d - n * w + c * l - 0.06, 0.62 + brake * 0.3, p, p * 0.05, p * 0.03, 0);
  }
  render(aspect) {
    const s = this.s, o = this.o;
    o.fill(0, 0, IO);
    const night = clamp(0.12 + s[DUSK] * 1.05, 0, 1), px = s[PX], v = s[V];
    // Traffic, both ways.
    for (let i = 0; i < NT; i++) {
      const c = TO + i * TSZ, d = s[c + 1];
      if (d > 620 || d < -60) continue;
      const k = s[c + 6] | 0, h = s[c + 7], br = s[c + 9] < -1.2 || s[c + 10] > 0 ? 1 : 0;
      const [r, g, b] = paint(h, k);
      this.car(k, s[c], d, s[c + 8], h, r, g, b, br, s[WHEEL] * 0.5 + i, 0, 0, 0);
      this.tails(k, s[c], d, s[c + 8], br);
      const turn = LANES[s[c + 4] | 0] - s[c];
      if (Math.abs(turn) > 0.35 && s[c + 10] === 0 && s[T] * 1.6 % 1 < 0.5) this.glow(s[c] + (turn < 0 ? -1 : 1) * HALFW[k] * 0.95, 0.85, d - HALFL[k] - 0.05, 0.6, 2.4, 1.1, 0.1, 0);
      if (d < 90 && d > -10 && s[c + 2] > 15) for (let j = 0; j < 2; j++) { const q = (s[T] * 2.1 + j * 0.5 + h) % 1; this.glow(s[c] + (j * 2 - 1) * 0.7, 0.3 + q * 0.7, d - HALFL[k] - q * 6, 0.8 + q * 2.2, 0.03 * (1 - q), 0.03 * (1 - q), 0.035 * (1 - q), 2); }
    }
    for (let i = 0; i < NO; i++) {
      const c = OO + i * OSZ, d = s[c + 1], k = s[c + 3] | 0;
      if (d > 780) continue;
      const [r, g, b] = paint(s[c + 4], k);
      this.car(k, s[c], d, 3.14159265, s[c + 4], r, g, b, 0, s[WHEEL] + i, 0, 0, 0);
      const w = HALFW[k] * 0.72, y = k === 4 ? 1 : 0.68, p = 2.2 + night * 1.6;
      this.glow(s[c] - w, y, d - HALFL[k] - 0.1, 1.5, p, p * 0.93, p * 0.8, 0);
      this.glow(s[c] + w, y, d - HALFL[k] - 0.1, 1.5, p, p * 0.93, p * 0.8, 0);
    }
    for (let i = 0; i < NC; i++) {
      const c = CO + i * CSZ;
      o[100 + i * 4 + 2] = 0;
      if (s[c] === 0) continue;
      const x = s[c + 1], d = s[c + 2], y = s[c + 4], f = (s[T] * 3.2 + i * 0.5) % 1 < 0.5 ? 1 : 0;
      this.car(0, x, d, y, 2 + f, 0.03, 0.05, 0.12, 0, s[WHEEL] + i, 0, 0, 0);
      this.tails(0, x, d, y, 0);
      this.glow(x - 0.36, 1.16, d - 0.3, 1.6, f * 7, 0.1, 0.1, 0);
      this.glow(x + 0.36, 1.16, d - 0.3, 1.6, 0.1, 0.3, (1 - f) * 9, 0);
      this.glow(x - 0.58, 0.61, d + 2, 1, 2, 1.9, 1.7, 0); this.glow(x + 0.58, 0.61, d + 2, 1, 2, 1.9, 1.7, 0);
      o[100 + i * 4] = x; o[100 + i * 4 + 1] = d; o[100 + i * 4 + 2] = 1; o[100 + i * 4 + 3] = f;
    }
    // Player.
    const yaw = s[TH] + s[SPIN] + s[YAWX];
    const id = s[CAR] | 0;
    this.car(0, px, 0, yaw, 10 + id, C_RGB[id * 3], C_RGB[id * 3 + 1], C_RGB[id * 3 + 2], s[BRAKE], s[WHEEL], s[WHL] * 2.5 + s[STR] * 0.08, s[PITCH], s[ROLL]);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) o[IO + (5 * CAP + o[69] - 4 + i) * ISZ + 8 + k] = C_RIM[id * 3 + k];
    this.tails(0, px, 0, yaw, s[BRAKE]);
    if (s[BOOST] > 0.05) for (let j = 0; j < 8; j++) {
      const q = (j * 0.125 + s[T] * 6) % 1, e = s[BOOST] * (1 - q);
      this.glow(px + (j % 2 === 0 ? -0.2 : 0.2), 0.3, -2.02 - q * 1.3, 0.34 + q * 0.4, 0.5 * e, 1.3 * e, 5 * e, 0);
    }
    const smoke = clamp(Math.abs(s[SLIP]) * 7 + s[DRIFT] * 1.3 - 0.4, 0, 1);
    if (smoke > 0) for (let j = 0; j < 10; j++) { const q = (s[T] * 1.9 + j * 0.1) % 1, a = 0.06 * smoke * (1 - q) * Math.min(q * 6, 1); this.glow(px + (j % 2 * 2 - 1) * 0.85, 0.35 + q * 0.9, -1.8 - q * 6, 0.5 + q * 2.4, a, a, a * 1.08, 2); }
    for (let j = 0; j < 6; j++) { const q = (s[T] * 2.6 + j / 6) % 1, a = 0.05 * (1 - q) * Math.min(q * 5, 1) * Math.min(v / 50, 1); this.glow(px + (j % 2 * 2 - 1) * 0.8, 0.35 + q * 0.7, -2.4 - q * 7, 0.6 + q * 1.7, a, a, a * 1.15, 2); }
    for (let i = 0; i < NP; i++) {
      const q = PO + i * PSZ;
      if (s[q + 6] > 0) { const e = Math.min(s[q + 6] * 3, 1); this.glow(s[q], s[q + 1], s[q + 2], 0.022 + e * 0.012, 14 * e, 6.5 * e * e, 1.8 * e * e, 1); }
    }
    this.scenery(night);
    this.camera(aspect);
    for (let k = 0; k < 3; k++) { o[20 + k * 3] = WX[k * 2]; o[21 + k * 3] = WX[k * 2 + 1]; o[22 + k * 3] = s[PH + k]; }
    for (let k = 0; k < 2; k++) { o[29 + k * 3] = WY[k * 2]; o[30 + k * 3] = WY[k * 2 + 1]; o[31 + k * 3] = s[PH + 3 + k]; }
    let slope = 0;
    for (let k = 0; k < 3; k++) slope += WX[k * 2] * WX[k * 2 + 1] * Math.cos(s[PH + k]);
    const el = mixf(0.085, -0.12, s[DUSK]), az = -0.16 - slope, ce = Math.cos(el);
    o[36] = Math.sin(az) * ce; o[37] = Math.sin(el); o[38] = Math.cos(az) * ce; o[39] = night; o[40] = s[T]; o[41] = v; o[42] = (s[BASE] % 4) * 1000 + s[P]; o[43] = slope; o[44] = s[BOOST]; o[45] = s[SHAKE]; o[46] = Math.max(Math.abs(s[SLIP]), s[DRIFT] * 0.14); o[47] = s[GUST] * s[GSIDE];
    o[48] = v * 3.6; o[49] = s[NIT]; o[50] = s[TIME]; o[51] = s[DIST]; o[52] = s[SCORE]; o[53] = s[COMBO]; o[54] = s[EV]; o[55] = s[ST]; o[56] = s[GEAR]; o[57] = s[RPM];
    let cop = -1;
    for (let i = 0; i < NC; i++) { const c = CO + i * CSZ; if (s[c] !== 0 && s[c + 6] <= 0) { const d = Math.abs(s[c + 2]); if (cop < 0 || d < cop) cop = d; } }
    o[58] = cop; o[59] = s[BUST]; o[60] = s[TOP] * 3.6; o[61] = s[PASSED]; o[62] = s[WHY]; o[80] = s[CPD]; o[81] = s[CRASH]; o[82] = s[CPS]; o[96] = px; o[97] = yaw; o[98] = id;
  }
  scenery(night) {
    const s = this.s, p = s[P], base = s[BASE] | 0;
    for (let i = Math.ceil((p - 40) / 40); i * 40 - p < 620; i++) {
      const d = i * 40 - p;
      this.inst(6, -11, 0, d, 0, 1, 1, 1, 0, 0, 0, 0, night, 0, 0);
      const e = 1.2 + night * 3.2, z = d < 60 ? 2.2 : 3;
      this.glow(-8.05, 10.75, d, z, e, e * 0.62, e * 0.24, 0); this.glow(-13.95, 10.75, d, z, e, e * 0.62, e * 0.24, 0);
    }
    for (let i = Math.ceil((p - 30) / 500); i * 500 - p < 900; i++) this.inst(7, 0, 0, i * 500 - p, 0, 1, 1, 1, hash(i + base * 2, 3), 0, 0, 0, 0, 0, 0);
    for (let i = Math.ceil((p - 1090 - 20) / 1000); i * 1000 + 310 - p < 900; i++) if (i * 1000 + 310 - p > -30) this.inst(8, 0, 0, i * 1000 + 310 - p, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0);
    for (let i = Math.ceil((p - 20) / 250); i * 250 - p < 800; i++) { const n = i + base * 4; if (hash(n, 5) < 0.8) this.inst(11, 19.5, 0, i * 250 + 60 - p, -0.16, 1, 1, 1, hash(n, 6), 0, 0, 0, 0, 0, 0); }
    for (let i = Math.ceil((p - 50) / 25); i * 25 - p < 1000; i++) {
      const n = i + base * 40, d = i * 25 - p;
      for (let k = 0; k < 2; k++) {
        const h = hash(n, 11 + k), city = 0.35 + 0.65 * hash(n >> 4, 21);
        if (h > city) continue;
        const w = 12 + hash(n, 31 + k) * 16, tall = 7 + Math.pow(hash(n, 41 + k), 3) * 62 * city, x = 34 + hash(n, 51 + k) * 70;
        this.inst(9, k === 0 ? x + w * 0.5 : -x - 14 - w * 0.5, -0.5, d, 0, w, tall, 14 + hash(n, 61 + k) * 9, hash(n, 71 + k), 0, 0, 0, 0, 0, 0);
      }
    }
    for (let i = Math.ceil((p - 30) / 10); i * 10 - p < 420; i++) {
      const n = i + base * 100, d = i * 10 - p;
      for (let k = 0; k < 2; k++) if (hash(n, 81 + k) < 0.55) {
        const z = 0.75 + hash(n, 91 + k) * 0.8, x = 13.5 + hash(n, 95 + k) * 13;
        this.inst(10, k === 0 ? x : -x - 21, 0, d, hash(n, 97) * 6, z, z * (0.9 + hash(n, 98) * 0.5), z, hash(n, 99 + k), 0, 0, 0, 0, 0, 0);
      }
    }
  }
  camera(aspect) {
    const s = this.s, o = this.o, t = s[T], sh = s[SHAKE] * s[SHAKE] * 0.22 + s[BOOST] * 0.012 + s[GUST] * 0.03 + s[V] * 0.00007;
    const look = s[CAMA] * 0.2;
    let ex = s[CAMX] * 0.97 + Math.sin(look) * s[CAMD], ey = 1.36, ez = s[CAMD], tx = s[CAMX] + Math.sin(look) * 12 + s[BEND] * 260, ty = 0.98, tz = 12, fov = 58 + s[V] * 0.17 + s[BOOST] * 11 + s[GUST] * s[GUST] * 6;
    if (s[ST] === 0) {
      const a = 3.6 + s[ORBIT] * 0.16, r = 5.1 + Math.sin(s[ORBIT] * 0.23) * 0.7;
      ex = s[PX] + Math.sin(a) * r; ez = Math.cos(a) * r; ey = 0.95 + Math.sin(s[ORBIT] * 0.19) * 0.4; ty = 0.62; fov = 44;
      const aside = aspect > 1.3 ? 1.35 : 0; // On wide screens the car stands to the right of the menu.
      tx = s[PX] + Math.cos(a) * aside; tz = -Math.sin(a) * aside;
    } else if (s[ST] === 1 && s[T] < 1.4) {
      const k = 1 - s[T] / 1.4, e = k * k * (3 - 2 * k);
      ex += e * 3.2; ey -= e * 0.5; ez += e * 1.6; tz = mixf(tz, 1, e);
    }
    ex += (hash(t * 60 | 0, 1) - 0.5) * sh; ey += (hash(t * 60 | 0, 2) - 0.5) * sh;
    let fx = tx - ex, fy = ty - ey, fz = tz - ez;
    const fl = Math.sqrt(fx * fx + fy * fy + fz * fz);
    fx /= fl; fy /= fl; fz /= fl;
    const gust = Math.sin(s[GUST] * 6.2832) * s[GUST] * s[GSIDE], roll = -s[STR] * 0.03 * Math.min(s[V] / 50, 1) + gust * 0.022, ux0 = Math.sin(roll), uy0 = Math.cos(roll);
    let rx = uy0 * fz, ry = -ux0 * fz, rz = ux0 * fy - uy0 * fx;
    const rl = Math.sqrt(rx * rx + ry * ry + rz * rz);
    rx /= rl; ry /= rl; rz /= rl;
    const ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx;
    const sy = 1 / Math.tan(fov * 0.00872665), sx = sy / aspect, n = 0.3, f = 2600, a = (f + n) / (f - n), b = -2 * f * n / (f - n);
    const er = -(rx * ex + ry * ey + rz * ez), eu = -(ux * ex + uy * ey + uz * ez), ef = -(fx * ex + fy * ey + fz * ez);
    o[0] = rx * sx; o[4] = ry * sx; o[8] = rz * sx; o[12] = er * sx;
    o[1] = ux * sy; o[5] = uy * sy; o[9] = uz * sy; o[13] = eu * sy;
    o[2] = fx * a; o[6] = fy * a; o[10] = fz * a; o[14] = ef * a + b;
    o[3] = fx; o[7] = fy; o[11] = fz; o[15] = ef;
    o[16] = ex; o[17] = ey; o[18] = ez; o[19] = fov;
  }

  // Traffic only: n cars on a closed 4-lane ring for `steps` steps. Returns a checksum.
  bench(n, steps) {
    const a = new Float32Array(n * TSZ), ord = new Int32Array(n), gap = new Float32Array(n * 6), ring = n * 11;
    for (let i = 0; i < n; i++) {
      const q = i * TSZ;
      ord[i] = i; a[q] = LANES[i & 3]; a[q + 1] = i * 11; a[q + 2] = 25; a[q + 3] = 24 + hash(i, 1) * 14; a[q + 4] = i & 3; a[q + 6] = 1 + (hash(i, 2) * 4 | 0); a[q + 7] = hash(i, 3); a[q + 11] = hash(i, 4) * 4;
    }
    for (let k = 0; k < steps; k++) {
      this.traffic(a, 0, n, ord, gap, 1 / 60, 0, 28, false);
      for (let i = 0; i < n; i++) { const q = i * TSZ + 1; if (a[q] < 0) a[q] += ring; else if (a[q] >= ring) a[q] -= ring; }
    }
    let sum = 0;
    for (let i = 0; i < n; i++) sum += a[i * TSZ + 2];
    return sum / n;
  }
}
function paint(h, k) {
  if (k === 4) return h < 0.5 ? [0.75, 0.75, 0.72] : h < 0.75 ? [0.12, 0.2, 0.42] : [0.5, 0.1, 0.07];
  if (h < 0.26) return [0.72, 0.73, 0.74];
  if (h < 0.48) return [0.3, 0.31, 0.33];
  if (h < 0.68) return [0.018, 0.019, 0.022];
  if (h < 0.78) return [0.36, 0.018, 0.022];
  if (h < 0.9) return [0.03, 0.08, 0.22];
  return h < 0.95 ? [0.55, 0.36, 0.03] : [0.05, 0.14, 0.1];
}
