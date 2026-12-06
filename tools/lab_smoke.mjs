// lab_smoke.mjs — Echo's lab smoke, run by ./verify fast (ROADMAP Phase A gate).
//
// The lab is a listening twin, not a parity target (D-000 Q5), so this does NOT
// prove the DSP correct — that is the C++ invariant suite's job (M1). It proves
// the lab is fit to listen to: deterministic, silent when fed silence and
// exactly silent when its declared tail ends, finite, in step with the spec's
// manifest, and honest about the contract behaviour its A/B choices rest on.
// EVERY detector runs against a planted fault first and must read red on it
// (charter: "every detector has a must-fail planted control before it gates
// anything"). A plant that cannot fire is a blind detector, and its green
// elsewhere means nothing.
//
// Harness: the DSP + ANALYSIS sections are sliced at their banners and built
// with `new Function`, with Math, Date and performance SHADOWED by poisoned
// stand-ins, so a clock read or Math.random in the engine throws at run time
// (the static regex is the second, independent layer). Not `node:vm`: top-level
// consts in a vm context run ~10x slower. A missing banner throws: a silent
// mis-slice would make every check vacuous. Plants are either the engine's own
// `lab.plant` fault switches (named, inert by default) or source substitutions
// into a COPY of the slice; the lab file itself is never edited here.
import { readFileSync } from "node:fs";

const LAB = new URL("../lab/echo-lab.html", import.meta.url);
const SPEC = new URL("../spec/params.json", import.meta.url);
const html = readFileSync(LAB, "utf8");
const A = html.indexOf("/* ================= DSP"), B = html.indexOf("/* ================= UI");
if (A < 0 || B < 0 || B <= A) throw new Error("lab_smoke: DSP/UI banners not found — slice anchor lost");
const dsp = html.slice(A, B);

let fail = 0;
const check = (ok, msg) => { console.log(`  ${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) fail = 1; };
const plant = (fired, msg) => check(fired, `plant fires: ${msg}`);
// A source substitution that silently matches nothing would make its plant a
// no-op that "passes" for the wrong reason — so every one must match exactly once.
const subst = (from, to) => { if (dsp.split(from).length !== 2) throw new Error(`lab_smoke: plant anchor not unique: ${from.slice(0, 60)}`); return dsp.replace(from, to); };

const EXPORTS = "return { EchoLab, ECHO_PARAMS, ECHO_K, echoRender, echoSource, echoQA1Spec, ECHO_QA1_MOVES, ECHO_QA1_CANDS, echoClickM2, ECHO_PROBE_HZ };";
const poisonedMath = Object.freeze(Object.assign(Object.create(null),
  Object.fromEntries(Object.getOwnPropertyNames(Math).map(k => [k, Math[k]])),
  { random() { throw new Error("Math.random called inside the lab DSP"); } }));
const clock = () => { throw new Error("wall-clock read inside the lab DSP"); };
const build = src => new Function("Math", "Date", "performance", src + "\n;" + EXPORTS)(poisonedMath, clock, { now: clock });
const X = build(dsp);
// A time.div index by NAME (RC-7.4's table is shortest first; a bare index silently changes its musical length when the table moves, T-045). Throws on a name that is no row.
const DIV = name => { const i = X.ECHO_PARAMS.find(q => q.key === "time.div").labels.indexOf(name); if (i < 0) throw new Error("no division " + name); return i; };

// ---- shared helpers ------------------------------------------------------------
const SR = 16000;   // the lab's invariants are rate-free (times in s, rates per s); 16 kHz keeps the gate fast
const noise = (n, seed) => { let a = seed >>> 0; const L = new Float32Array(n); for (let i = 0; i < n; i++) { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; L[i] = (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1; } return L; };
const impulse = n => { const L = new Float32Array(n); L[0] = 1; return L; };
const burst = (n, len, seed) => { const L = noise(n, seed); L.fill(0, len); return L; };
const sameBits = (a, b) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
const peak = a => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const nonzero = a => a.reduce((c, x) => c + (x !== 0), 0);
const blocks = n => Math.ceil(n / 128) * 128;
// Drive an engine block by block, with a per-block hook (param moves, sleeps, pokes).
function drive(e, srcL, srcR, nOut, bpmAt, hook) {
  const L = new Float32Array(nOut), R = new Float32Array(nOut), oL = new Float64Array(128), oR = new Float64Array(128);
  for (let o = 0; o < nOut; o += 128) {
    if (hook && hook(e, o) === "skip") continue;
    e.process(srcL.subarray(o, o + 128), (srcR || srcL).subarray(o, o + 128), oL, oR, 128, bpmAt ? bpmAt(o / e.sr) : 120);
    L.set(oL.subarray(0, Math.min(128, nOut - o)), o); R.set(oR.subarray(0, Math.min(128, nOut - o)), o);
  }
  return [L, R];
}
const engine = (Xm, params, lab, sr) => { const e = new Xm.EchoLab(sr || SR, lab); for (const [k, v] of Object.entries(params || {})) e.setParam(k, v); e.reset(); return e; };

// The stress patch: every stateful path live (drift with spread, all filters,
// past-unity feedback, a routing switch, a division flip, a tempo saw).
const STRESS = { "time.mode": 2, "time.div": DIV("1/8"), "time.offR": 20, "fb.amount": 110, mix: 60, "route.mode": 2,
  "filt.in.on": 1, "filt.in.hpHz": 120, "filt.out.on": 1, "filt.out.lpHz": 6000, "mod.depthMs": 6, "mod.shape": 1, "mod.spread": 70, "mod.seed": 4242 };
const STRESS_EV = [{ t: 0.6, key: "time.div", v: 9 }, { t: 1.1, key: "route.mode", v: 1 }, { t: 1.4, key: "filt.loop.on", v: 0 }];
const saw = t => 100 + 40 * ((t * 1.7) % 1);
const stress = (Xm, extra, src, lab) => Xm.echoRender({ sr: SR, seconds: 2, params: Object.assign({}, STRESS, extra || {}), events: STRESS_EV, lab,
  bpmAt: saw, srcL: src || noise(2 * SR, 1), srcR: src ? src : noise(2 * SR, 2) });

// ---- 1. Static ban (comments stripped first, so prose that NAMES a banned
// call does not trip it). AudioWorklet globals count as clocks too.
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
const banned = s => /Math\.random|Date\.now|new Date|performance\.now|\bcurrentTime\b|\bcurrentFrame\b|globalThis/.test(strip(s));
check(!banned(dsp), "static: DSP + ANALYSIS hold no Math.random / clock read (Date, performance, currentTime, currentFrame, globalThis)");
plant(banned(dsp + "\nconst t = currentFrame;"), "static ban detects a planted AudioWorklet currentFrame read");

// ---- 2. Dynamic ban: a planted Math.random inside the poisoned scope throws.
let threw = false;
try { build(subst("function mulberry32(seed) {", "function mulberry32(seed) { Math.random();")).echoRender(
  { sr: 8000, seconds: 0.05, params: {}, srcL: new Float32Array(400) }); } catch { threw = true; }
plant(threw, "poisoned Math throws on a planted Math.random in the engine");

// ---- 3. The lab implements exactly the spec's manifest, switch declarations included.
const FIELDS = ["key", "name", "unit", "type", "min", "max", "def", "morph", "rate", "law", "smoothing", "labels", "display", "switch"];
function manifestDiff(spec, lab) {
  const out = [];
  if (spec.length !== lab.length) out.push(`count ${spec.length} (spec) vs ${lab.length} (lab)`);
  for (let i = 0; i < Math.max(spec.length, lab.length); i++) {
    const s = spec[i] || {}, l = lab[i] || {};
    for (const f of FIELDS) if (JSON.stringify(s[f]) !== JSON.stringify(l[f])) out.push(`${s.key || l.key}.${f}: ${JSON.stringify(s[f])} vs ${JSON.stringify(l[f])}`);
  }
  return out;
}
const specParams = JSON.parse(readFileSync(SPEC, "utf8")).params;
const diff = manifestDiff(specParams, X.ECHO_PARAMS);
check(diff.length === 0, `manifest: lab ECHO_PARAMS == spec/params.json (${specParams.length} keys, switch declarations included)` + (diff.length ? " — " + diff.slice(0, 4).join("; ") : ""));
{
  const m1 = JSON.parse(JSON.stringify(specParams)); m1[2].def += 0.5;          // never lands on an integer default
  const m2 = JSON.parse(JSON.stringify(specParams)); m2.find(p => p.key === "time.div").switch.map.jump.length_s += 0.001;   // a §12.13 by-key entry (T-047)
  const m3 = JSON.parse(JSON.stringify(specParams)); m3.find(p => typeof p.switch === "object").switch.length_s += 0.01;   // a §12.7 object
  const m4 = JSON.parse(JSON.stringify(specParams)); m4.find(p => p.key === "route.mode").display.pop();   // a dropped display name
  plant([m1, m2, m3, m4].every(m => manifestDiff(m, X.ECHO_PARAMS).length > 0),
    "manifest check detects a planted default change, a planted switch-declaration change (§12.13 by-key entry and §12.7 object) and a dropped display name");
}

// ---- 4. Determinism and instance isolation (admission row A15): two instances
// driven side by side, block by block, each equal to a solo render.
{
  const n = 2 * SR, sL = noise(n, 1), sR = noise(n, 2);
  const mk = Xm => { const e = engine(Xm, STRESS); return e; };
  function pair(Xm) {
    const a = mk(Xm), b = mk(Xm), solo = mk(Xm);
    const [aL] = drive(a, sL, sR, n, saw, (e, o) => { drive(b, sL.subarray(o, o + 128), sR.subarray(o, o + 128), 128, () => saw(o / SR)); });
    const [cL] = drive(solo, sL, sR, n, saw);
    return sameBits(aL, cL);
  }
  check(pair(X), "determinism: an instance driven beside a second one renders bit-identically to a solo instance");
  // Plant (A15's control): state shared between instances — one drift stream for all.
  const shared = build(subst("d.r = mulberry32(seed * 2 + 1 + k);", "d.r = (EchoLab.shared = EchoLab.shared || mulberry32(7));"));
  plant(!pair(shared), "isolation check detects a random stream shared between instances");
}

// ---- 5. reset() is bit-identical to a fresh instance (A2), from mid-ramp.
{
  const n = SR, src = noise(n, 9);
  // (A2's canonical control, "a reset that leaves a smoother unsnapped", cannot
  // fire here by design: reset() puts the instance at rest, and rest snaps every
  // smoother. The plant is the next thing reset must do: clear the lines.)
  function resetMatchesFresh(Xm) {
    const e = engine(Xm, STRESS), fresh = engine(Xm, STRESS);
    // Pass 0 ends with ramps in flight: gains, mix, feedback, depth, a filter switch.
    drive(e, src, src, n, saw, (eng, o) => { if (o === n - 256) { eng.setParam("mix", 90); eng.setParam("fb.amount", 40); eng.setParam("mod.depthMs", 15); eng.setParam("filt.loop.on", 0); eng.setParam("io.outGain", 6); } });
    e.reset();
    // The fresh instance must see the same final parameter values.
    for (const [k, v] of [["mix", 90], ["fb.amount", 40], ["mod.depthMs", 15], ["filt.loop.on", 0], ["io.outGain", 6]]) fresh.setParam(k, v);
    fresh.reset();
    return sameBits(drive(e, src, src, n, saw)[0], drive(fresh, src, src, n, saw)[0]);
  }
  check(resetMatchesFresh(X), "reset(): from mid-ramp, the output after reset is bit-identical to a fresh instance's");
  plant(!resetMatchesFresh(build(subst("    this._clearLoop();\n    this.w = 0; this.n = 0;", "    this.w = 0; this.n = 0;"))), "reset check detects a reset that leaves the old repeats in the line");
}

// ---- 6. Silence in -> exact silence out, everywhere the loop can hold energy.
let nz = 0, ctl = Infinity;
for (const route of [0, 1, 2]) for (const change of [0, 1, 2]) {
  const p = { "route.mode": route, "time.change": change, "fb.amount": 120, "mod.depthMs": 8, "mod.shape": 1, "filt.in.on": 1, "filt.out.on": 1 };
  nz += nonzero(stress(X, p, new Float32Array(2 * SR)).L);
  ctl = Math.min(ctl, peak(stress(X, p, impulse(2 * SR)).L));
}
check(nz === 0, `silence in -> exact silence out, 3 routings x 3 time-change modes at 120 % feedback (${nz} non-zero samples)`);
check(ctl > 1e-3, `control: an impulse at the same settings is audible in all 9 (min peak ${ctl.toExponential(2)})`);
{
  // Plant: a residue at rest — the engine outputs a denormal instead of exact zero.
  const resid = build(subst("outL[i] = 0; outR[i] = 0; continue; }", "outL[i] = 1e-30; outR[i] = 1e-30; continue; }"));
  plant(nonzero(stress(resid, {}, new Float32Array(2 * SR)).L) > 0, "silence detector counts a planted denormal residue at rest");
}

// ---- 7. The tail ends in EXACT zero within the declared tail (A5, RS-7.3).
{
  const p = { "time.mode": 0, "time.ms": 100, "fb.amount": 50, mix: 100, "filt.out.on": 1, "mod.depthMs": 4, "mod.shape": 1 };
  const e = engine(X, p), tailN = Math.ceil(e.tailSeconds() * SR), n = blocks(tailN + 2 * SR), src = burst(n, 800, 4);
  const [L, R] = drive(e, src, src, n);
  const after = nonzero(L.subarray(800 + tailN)) + nonzero(R.subarray(800 + tailN));
  check(after === 0 && e.stats[0].gates > 0, `tail: exact zero from the declared tail on (${e.tailSeconds().toFixed(2)} s at 50 %, 100 ms; gate fired ${e.stats[0].gates}x)`);
  check(peak(L.subarray(800, 800 + SR)) > 1e-3, "control: the tail is audible before it ends");
  const e2 = engine(X, p, { plant: "noGate" }), [L2] = drive(e2, src, src, n);
  plant(nonzero(L2.subarray(800 + tailN)) > 0, "tail check detects the gate removed (float decay outlives the declaration)");
  const held = engine(X, { "fb.amount": 100 });
  check(held.tailSeconds() === Infinity, "feedback >= 100 % declares an infinite tail (kInfiniteTail)");
}

// ---- 8. Finite under NaN/Inf, and every repair counted (RS-7.9, A9).
{
  const src = noise(2 * SR, 3); src[100] = NaN; src[200] = Infinity; src[300] = -Infinity;
  const r = stress(X, {}, src);
  check(r.L.every(Number.isFinite) && r.R.every(Number.isFinite), "finite: output stays finite with NaN/±Inf injected at the input");
  check(r.stats[0].nonfinite === 3, `the input guard counted each repair (${r.stats[0].nonfinite} of 3)`);
  plant(stress(X, {}, src, { plant: "silentRepair" }).stats[0].nonfinite === 0, "count check detects a guard that zeroes without counting");
  // NaN planted in the loop filter's state mid-render: all loop state is repaired.
  const poke = (lab, Xm) => drive(engine(Xm || X, { "fb.amount": 70, "time.mode": 0, "time.ms": 50 }, lab), noise(SR, 5), null, SR, null,
    (eng, o) => { if (o === 4096) eng.filters[1].s[0] = NaN; })[0];
  const pL = poke();
  check(pL.subarray(4096 + 2).every(Number.isFinite), "a NaN planted in the loop filter's state is repaired: the output is finite after it");
  // Both repair layers removed: the loop repair (plant switch) and the output guard (substitution).
  const bL = poke({ plant: "noLoopRepair" }, build(subst("if (!Number.isFinite(oL) || !Number.isFinite(oR)) { oL = oR = 0; this._clearLoop(); this.stats[1].nonfinite++; }", "")));
  plant(!bL.subarray(4096 + 2).every(Number.isFinite), "loop-repair check detects a repair that leaves the filter state poisoned");
}

// ---- 9. The read never reverses and never leaves the line (D-006; spec §3.6, §7).
{
  let worst = "", bad = 0, runs = 0;
  // Every run is fed a constant non-zero input: silence would put the engine AT
  // REST, where moves snap and nothing is measured — a vacuous pass. `gates === 0`
  // proves each run stayed awake.
  const live = n => new Float32Array(n).fill(1e-3);
  const ok = st => st.reverse === 0 && st.sMin >= X.ECHO_K.sMin - 1e-9 && st.sMax <= X.ECHO_K.sMax + 1e-9 && st.overrun === 0 && st.clamps === 0 && st.gates === 0;
  const note = (id, st) => `${id}: s in [${st.sMin.toFixed(3)}, ${st.sMax.toFixed(3)}], ${st.reverse} reverse, ${st.overrun} overrun, ${st.clamps} hard-bound hits`;
  for (let m = 0; m < X.ECHO_QA1_MOVES.length; m++) for (const [id, , lab, params] of X.ECHO_QA1_CANDS) for (const fallback of [true, false]) {
    if (id === "onepoleD") continue;                                  // the rejected law is the plant below
    if (m === 2 && !fallback && id !== "varispeed") continue;
    const spec = X.echoQA1Spec(m, "probe", 8000, { fb: 0, mix: 100, glide: 0.3, fallback, lab, params });
    spec.srcL = live(spec.srcL.length);                               // the speed statistic does not depend on the audio
    const st = X.echoRender(spec).stats[0]; runs++;
    if (!ok(st)) { bad++; worst = note(`${id} move ${m}`, st); }
  }
  // Modulation at its extremes in every time-change mode, at the 12 s line's end:
  // depth 20 ms of drift, a rate glide 10 -> 0.05 Hz, a spread ramp, a shape
  // switch and a seed change — each of which once moved the read past the bound.
  const modRun = (change, lab) => { const sp = { sr: 8000, seconds: 6, lab, srcL: live(blocks(6 * 8000)),
      params: { "time.mode": 0, "time.ms": 12000, "time.change": change, "mod.depthMs": 20, "mod.rateHz": 10, "mod.shape": 0, "fb.amount": 0 },
      events: [{ t: 0.5, key: "mod.rateHz", v: 0.05 }, { t: 1.5, key: "mod.spread", v: 100 }, { t: 2.5, key: "mod.shape", v: 1 }, { t: 3.5, key: "mod.seed", v: 99 },
               { t: 4, key: "mod.rateHz", v: 10 }, { t: 4.6, key: "time.ms", v: 11990 }] };
    const r = X.echoRender(sp); return [r.stats[0], r.stats[1]]; };
  for (const change of [0, 1, 2]) for (const st of modRun(change)) { runs++; if (!ok(st)) { bad++; worst = note(`modulation, time.change ${change}`, st); } }
  // A short time with a deep modulation: the depth is held to D - 3 samples, and
  // when a crossfade lands on a long time that limit lifts at once — the slew
  // limit is what keeps the offset from stepping.
  const shortRun = (change, lab) => X.echoRender({ sr: 8000, seconds: 2, lab, srcL: live(16000),
    params: { "time.mode": 0, "time.ms": 10, "time.change": change, "mod.depthMs": 20, "mod.rateHz": 1, "fb.amount": 0 },
    events: [{ t: 0.3, key: "time.ms", v: 500 }] }).stats;
  for (const change of [0, 1, 2]) for (const st of shortRun(change)) { runs++; if (!ok(st)) { bad++; worst = note(`short time, time.change ${change}`, st); } }
  // Drift at full depth for 30 s at 12 s: the Catmull-Rom curve overshoots [-1, 1].
  const driftRun = lab => X.echoRender({ sr: 8000, seconds: 30, lab, srcL: live(240000),
    params: { "time.mode": 0, "time.ms": 12000, "mod.depthMs": 20, "mod.rateHz": 3, "mod.shape": 1, "mod.spread": 100, "fb.amount": 0 } }).stats;
  for (const st of driftRun()) { runs++; if (!ok(st)) { bad++; worst = note("drift at 12 s", st); } }
  check(bad === 0, `read speed in [${X.ECHO_K.sMin}, ${X.ECHO_K.sMax}], no reverse read, no read past the line, no hard-bound hit — ${runs} law/move/modulation runs` + (bad ? " — " + worst : ""));
  plant(shortRun(1, { plant: "modUnlimited" }).some(st => !ok(st)), "speed check detects the modulation slew limit removed");
  // The drift curve's 1.25x overshoot is read as the OFFSET'S PEAK against the depth, on a 100 ms delay far from both line bounds (D-049 A9). The
  // first form read counted overruns at 12 s, and fired only because the lab had no clamp at the line's end: with the core's ceiling clamp ported
  // that form is silent. The peak cannot be hidden by a clamp, so the control fires with the ceiling and without it (`lab.ceiling === false`).
  const driftPeak = lab => {
    const sr = 8000, e = engine(X, { "time.mode": 0, "time.ms": 100, "mod.depthMs": 20, "mod.rateHz": 3, "mod.shape": 1, "mod.spread": 100, "fb.amount": 0 }, lab, sr);
    const x = new Float32Array(1).fill(1e-3), y = new Float32Array(1), y2 = new Float32Array(1), n = 30 * sr;
    let pk = 0;
    for (let i = 0; i < n; i++) { e.process(x, x, y, y2, 1, 120); if (i > 0.5 * sr) pk = Math.max(pk, Math.abs(e.mods[0]), Math.abs(e.mods[1])); }
    return pk;
  };
  const depthS = 0.020 * 8000, pClean = driftPeak({}), pCleanNoCeil = driftPeak({ ceiling: false });
  check(pClean <= depthS * (1 + 1e-9) && pClean >= 0.9 * depthS, `drift stays inside its depth: the offset's peak is ${pClean.toFixed(2)} of ${depthS} samples (and reaches it: not vacuous)`);
  check(pCleanNoCeil <= depthS * (1 + 1e-9), `drift stays inside its depth with no ceiling clamp either (${pCleanNoCeil.toFixed(2)} of ${depthS} samples)`);
  plant(driftPeak({ plant: "driftOvershoot" }) > 1.1 * depthS, `offset-peak check detects the drift curve's 1.25x overshoot (${driftPeak({ plant: "driftOvershoot" }).toFixed(1)} of ${depthS} samples)`);
  plant(driftPeak({ plant: "driftOvershoot", ceiling: false }) > 1.1 * depthS, `offset-peak check detects it with the ceiling clamp removed too (${driftPeak({ plant: "driftOvershoot", ceiling: false }).toFixed(1)} of ${depthS} samples)`);
  const sp = X.echoQA1Spec(0, "probe", 8000, { fb: 0, mix: 100, glide: 0.05, fallback: false, lab: { law: "onepoleD", plant: "noClamp" }, params: { "time.ms": 250 } });
  sp.srcL = live(sp.srcL.length);
  sp.events = [{ t: 1, key: "time.ms", v: 3000 }];
  plant(X.echoRender(sp).stats[0].reverse > 0, "reverse-read counter fires on D-006's rejected fixed-tau one-pole, unclamped");
}

// ---- 10. Time accuracy and the generation ratio (filters off, integer delay).
// Each repeat lands on its sample. The DC blocker (D-005) is the one element
// left in the loop, so generation 2 is g * (1+R)/2 of generation 1 (the
// blocker's impulse gain); later generations also carry the blocker's small
// negative tail, O((1-R) R^D): "ratio = g" holds to 1e-3, not bit-exactly
// (spec §5.3; S-1 ruled this tolerance, D-017).
function generations(params, sr, lab) {
  const r = X.echoRender({ sr, seconds: 0.9, lab, params: Object.assign({ "time.mode": 0, "time.ms": 100, "fb.amount": 50, mix: 100, "filt.loop.on": 0 }, params), srcL: impulse(blocks(0.9 * sr)) });
  const D = Math.round(0.1 * sr), out = [];
  for (let k = 1; k <= 6; k++) out.push([r.L[k * D], peak(r.L.subarray(k * D - 3, k * D + 4))]);
  return out;
}
{
  const sr = 48000, Rdc = Math.exp(-2 * Math.PI * X.ECHO_K.dcHz / sr), g = 0.5, want2 = g * 0.5 * (1 + Rdc);
  const ok = gs => gs.every(([at, pk]) => at === pk) && gs[0][0] === 1 && Math.abs(gs[1][0] - want2) < 1e-6
    && gs.slice(1).every(([at], k) => Math.abs(at / gs[k][0] / g - 1) < 1e-3);
  check(ok(generations({}, sr)), `time accuracy: repeats land on k x 4800 samples; gen 2 = g(1+R)/2 = ${want2.toFixed(6)} (1e-6), every ratio = g within 1e-3`);
  plant(!ok(generations({ "filt.loop.on": 1 }, sr)), "ratio check detects the loop filter left in circuit");
  plant(!ok(generations({ "time.ms": 100.01 }, sr)), "time check detects a fractional-sample misplacement");
  // The first block lands on the HOST tempo, never gliding from 120 (spec §3.3).
  const at60 = lab => { const r = X.echoRender({ sr: 8000, seconds: 1.3, lab, bpmAt: () => 60, params: { "time.mode": 2, "time.div": 9, mix: 100, "fb.amount": 0 }, srcL: impulse(blocks(1.3 * 8000)) });
    return r.L.findIndex(x => x !== 0); };
  check(at60() === 8000, `synced 1/4 at 60 bpm lands at exactly 1 s from the first block (sample ${at60()})`);
  plant(at60({ plant: "tempoFrozen" }) !== 8000, "tempo check detects the host tempo ignored");
  // The meter (T-047; horde §12.13's contract test): 1 bar at 120 bpm lands at 2.000 s in 4/4 and 1.500 s in 3/4; a
  // note row (1/4) does not move with it; a pair that is no meter (0/4) reads 4/4.
  const bar = (num, den, div, lab) => { const r = X.echoRender({ sr: 8000, seconds: 2.2, lab, meterAt: () => [num, den],
      params: { "time.mode": 2, "time.div": DIV(div), mix: 100, "fb.amount": 0, "filt.loop.on": 0 }, srcL: impulse(blocks(2.2 * 8000)) });
    return r.L.findIndex(x => x !== 0); };
  const b44 = bar(4, 4, "1 bar"), b34 = bar(3, 4, "1 bar"), q34 = bar(3, 4, "1/4"), b04 = bar(0, 4, "1 bar");
  check(b44 === 16000 && b34 === 12000 && q34 === 4000 && b04 === 16000,
    `meter: 1 bar at 120 bpm lands at ${b44 / 8000} s in 4/4, ${b34 / 8000} s in 3/4 (2.000, 1.500); 1/4 in 3/4 at ${q34 / 8000} s (0.5); 0/4 reads 4/4 (${b04 / 8000} s)`);
  plant(bar(3, 4, "1 bar", { plant: "meterIgnored" }) !== 12000, "meter check detects the meter ignored (every bar 4/4)");
}

// ---- 11. Off means off (ADR-142), the dry path is clean, the mix ends are exact.
{
  const base = { "filt.in.on": 0, "filt.out.on": 0, "filt.loop.on": 0 };
  const a = stress(X, Object.assign({}, base, { "filt.in.hpHz": 20, "filt.out.lpHz": 20000 })), b = stress(X, Object.assign({}, base, { "filt.in.hpHz": 1800, "filt.out.lpHz": 600 }));
  check(sameBits(a.L, b.L), "true bypass: with every filter off, extreme cutoffs leave the output bit-identical");
  plant(!sameBits(a.L, stress(X, Object.assign({}, base, { "filt.out.on": 1, "filt.out.hpHz": 20, "filt.out.lpHz": 20000 })).L), "bypass check detects an 'open' filter left in circuit");
  // mix 0: the output IS the input (a full-scale 1.5 input at 120 % feedback) — no dry limiter.
  const src = Float32Array.from(noise(SR, 8), x => 1.5 * x);
  const dry = lab => X.echoRender({ sr: SR, seconds: 1, lab, params: { mix: 0, "fb.amount": 120 }, srcL: src }).L;
  check(sameBits(dry(), src), "dry path: at mix 0 the output is the input exactly (no limiter on the dry, ADR-142)");
  plant(!sameBits(dry({ plant: "dryLimiter" }), src), "dry-path check detects a limiter on the dry path");
  const wet = lab => X.echoRender({ sr: SR, seconds: 0.2, lab, params: { mix: 100, "time.mode": 0, "time.ms": 100 }, srcL: src }).L;
  check(nonzero(wet().subarray(0, 1500)) === 0, "mix 100 %: nothing before the first repeat — no dry leak");
  plant(nonzero(wet({ plant: "dryLeak" }).subarray(0, 1500)) > 0, "mix check detects a cos(pi/2) dry leak");
}

// ---- 12. I/O gain (B435): exact gain, Input before the loop, a linear amplitude ramp.
{
  const src = new Float32Array(SR).fill(0.25), g6 = Math.pow(10, 6 / 20), rampN = Math.round(X.ECHO_K.rampS * SR);
  const run = Xm => { const e = engine(Xm, { mix: 0, "fb.amount": 0 });
    return drive(e, src, src, SR, null, (eng, o) => { if (o === 4096) eng.setParam("io.outGain", 6); })[0]; };
  const ok = L => L[100] === Math.fround(0.25) && Math.abs(L[4096 + rampN + 10] - Math.fround(0.25 * g6)) < 1e-7
    && Math.abs(L[4096 + (rampN >> 1)] - 0.25 * (1 + (g6 - 1) * ((rampN >> 1) + 1) / rampN)) < 1e-6;
  check(ok(run(X)), "io.outGain: unity at 0 dB, +6 dB exact after a 20 ms ramp that is linear in amplitude");
  const dbRamp = build(subst("case 1: return Math.pow(10, p[EI[\"io.outGain\"]] / 20);", "case 1: return 1 + p[EI[\"io.outGain\"]] / 20;"));
  plant(!ok(run(dbRamp)), "gain check detects a wrong gain law");
  // Input Gain sits before the loop: +12 dB in drives the ceiling (B435 test 5).
  const loop = gIn => X.echoRender({ sr: SR, seconds: 1, params: { mix: 100, "fb.amount": 100, "time.mode": 0, "time.ms": 50, "filt.loop.on": 0, "io.inGain": gIn }, srcL: burst(SR, 400, 6) }).L;
  check(peak(loop(12).subarray(SR / 2)) < 4 * peak(loop(0).subarray(SR / 2)), "io.inGain is before the loop: +12 dB in is held by the ceiling, not passed through 4x");
}

// ---- 13. Switches click-free (A11): routing and filter switches crossfade.
{
  const probe = () => X.echoSource("probe", SR, blocks(2 * SR));
  const M2 = (key, v, extra, lab) => { const r = X.echoRender({ sr: SR, seconds: 2, lab, srcL: probe(), srcR: new Float32Array(blocks(2 * SR)),
      params: Object.assign({ mix: 100, "time.mode": 0, "time.ms": 120, "fb.amount": 0, "filt.loop.on": 0 }, extra), events: [{ t: 1, key, v }] });
    return X.echoClickM2(key === "route.mode" ? r.R : r.L, SR - 200, SR + 2000, 0.5, X.ECHO_PROBE_HZ, SR, 1); };
  const route = M2("route.mode", 2, {}), routeI = M2("route.mode", 2, {}, { plant: "instantSwitch" });
  const filt = M2("filt.out.on", 1, { "filt.out.lpHz": 500 }), filtI = M2("filt.out.on", 1, { "filt.out.lpHz": 500 }, { plant: "instantSwitch" });
  check(route < 1.5 && filt < 1.5, `switches: routing (M2 ${route.toFixed(2)}) and filter (M2 ${filt.toFixed(2)}) switch without a click`);
  plant(routeI > 2 * route && filtI > 2 * filt, `switch check detects instant switches (M2 ${routeI.toFixed(1)}, ${filtI.toFixed(1)})`);
  // The crossfade law is equal-GAIN (RS-3.6, D-007): two heads on a constant never exceed it.
  const xf = lab => peak(X.echoRender({ sr: SR, seconds: 1, lab, srcL: new Float32Array(SR).fill(0.5), events: [{ t: 0.5, key: "time.ms", v: 60 }],
      params: { mix: 100, "time.mode": 0, "time.ms": 100, "time.change": 1, "fb.amount": 0, "filt.loop.on": 0 } }).L.subarray(SR / 4));
  check(xf() <= 0.5 + 1e-9, `crossfade: equal-gain, two correlated heads never exceed the signal (peak ${xf().toFixed(4)})`);
  plant(xf({ plant: "equalPower" }) > 0.6, "crossfade check detects an equal-power law (1.41x on correlated heads)");
}

// ---- 14. Deferred flips and the seeded seed switch (A11 as amended, §12.2).
{
  const glide = (Xm, flip) => { const e = engine(Xm, { "time.mode": 0, "time.ms": 500, mix: 100, "fb.amount": 0 });
    return drive(e, X.echoSource("probe", SR, 3 * SR), null, 3 * SR, null, (eng, o) => {
      if (o === blocks(0.5 * SR)) eng.setParam("time.ms", 250);
      if (o === blocks(0.6 * SR) && flip) eng.setParam("time.change", 2); })[0]; };
  const ref = glide(X, false);
  check(sameBits(glide(X, true), ref), "time.change flipped mid-glide changes nothing until the next move (deferred)");
  const eager = build(subst("    // time.change, time.law, time.tempoMode: deferred — read when the next move starts.",
    "    if (key === \"time.change\") for (const h of this.heads) this._latch(h);"));
  plant(!sameBits(glide(eager, true), ref), "deferral check detects a time.change that acts at the flip");
  const seedJump = lab => { const e = engine(X, { "mod.depthMs": 5, "mod.shape": 1 }, lab); drive(e, noise(4096, 1), null, 4096);
    const before = e._driftVal(e.drift[0]); e.setParam("mod.seed", 77); return Math.abs(e._driftVal(e.drift[0]) - before); };
  check(seedJump() === 0, "mod.seed switch is seeded: the drift value does not step");
  plant(seedJump({ plant: "unseededSeed" }) > 1e-3, "seed check detects an unseeded reseed");
}

// ---- 15. A load ends the old repeats; Device keys are not part of a patch (D-015, RS-6.7, RS-4.5).
{
  const ring = lab => { const e = engine(X, { "fb.amount": 85, "time.mode": 0, "time.ms": 200, mix: 100 }, lab);
    const [L] = drive(e, burst(2 * SR, 600, 2), null, 2 * SR, null, (eng, o) => { if (o === LD) eng.load({ "time.ms": 300, "fb.amount": 40, "io.inGain": 12 }); });
    return [L, e]; };
  const LD = blocks(SR / 2), [L, e] = ring(), rampN = Math.round(X.ECHO_K.rampS * SR);
  check(nonzero(L.subarray(LD + rampN + 1)) === 0 && peak(L.subarray(LD - 2000, LD)) > 1e-3, "load: the ringing repeats fade out over 20 ms and end (horde's spill-over owns the old tail)");
  check(e.get("io.inGain") === 0, "load: Device keys (io gains) are left alone");
  plant(nonzero(ring({ plant: "loadKeeps" })[0].subarray(LD + rampN + 1)) > 0, "load check detects a load that keeps the line");
  plant(ring({ plant: "loadDevice" })[1].get("io.inGain") === 12, "Device-key check detects a load that writes io.inGain");
}

// ---- 16. Mid/side folds to its M line (Q-A4, by construction).
{
  const fold = r => Float64Array.from(r.L, (x, i) => 0.5 * (x + r.R[i]));
  const n = blocks(1.5 * SR), L = noise(n, 5), R = noise(n, 6), M = Float32Array.from(L, (x, i) => 0.5 * (x + R[i]));
  const run = (Xm, l, r) => Xm.echoRender({ sr: SR, seconds: 1.5, params: { "route.mode": 2, "time.mode": 0, "time.ms": 90, "time.offR": 37, "fb.amount": 70, mix: 100, "mod.depthMs": 3 }, srcL: l, srcR: r });
  const maxDiff = (a, b) => a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
  const e = maxDiff(fold(run(X, L, R)), fold(run(X, M, M)));
  check(e < 1e-6, `mid/side: fold(out(L,R)) == fold(out(M,M)) — the fold IS the M line (max diff ${e.toExponential(1)})`);
  const leak = build(subst("function echoFb(r, j, y0, y1) { return", "function echoFb(r, j, y0, y1) { if (r === 2 && j === 0) return y0 + 0.2 * y1; return"));
  plant(maxDiff(fold(run(leak, L, R)), fold(run(leak, M, M))) > 1e-3, "fold check detects a planted S -> M feedback leak");
}

// ---- 17. Past unity the loop parks (ADR-142; D-005 as amended). Once the input
// stops, the returning term is at most the ceiling x the DC blocker's L1 gain
// (1 + R < 2); while it plays, the wet is at most the input's peak + 2 (spec §5.1).
{
  const park = (src, lab) => X.echoRender({ sr: SR, seconds: 4, lab, params: { "time.mode": 0, "time.ms": 150, "fb.amount": 120, mix: 100, "filt.loop.on": 0 }, srcL: src });
  const n = 4 * SR, pulse = Float32Array.from({ length: n }, (_, i) => (i < 0.1 * SR ? 0.9 : 0));
  const sq = Float32Array.from({ length: n }, (_, i) => (Math.floor(i / (0.3 * SR)) % 2 ? -0.9 : 0.9));
  const a = park(impulse(n)), b = park(pulse), c = park(sq);
  const stopped = Math.max(peak(a.L.subarray(SR)), peak(b.L.subarray(SR))), playing = peak(c.L);
  check([a, b, c].every(r => r.L.every(Number.isFinite)) && stopped < 2 && playing <= 0.9 + 2 && peak(a.L.subarray(3 * SR)) > 0.5,
    `past unity (120 %) the loop parks: ${stopped.toFixed(3)} < 2 after the input stops, ${playing.toFixed(3)} <= 0.9 + 2 under a square, and it does not die`);
  plant(peak(park(pulse, { plant: "noCeiling" }).L) > 2, "ceiling check detects the ceiling removed");
}

// ---- 18. The click reading (D-009 M2) separates the ruled jump from a bare one (Q-A5).
{
  const m2 = jump => { const s = X.echoQA1Spec(0, "probe", 48000, { fb: 0, mix: 100, glide: 0.3, fallback: true, lab: { jump }, params: { "time.change": 2 } });
    s.seconds = 3; const r = X.echoRender(s); return X.echoClickM2(r.L, Math.round(1.5 * 48000), r.L.length, 0.5, X.ECHO_PROBE_HZ, 48000, 2); };
  const clean = m2("xfade"), raw = m2("raw");
  check(clean < 1.5, `M2: jump as a 3 ms crossfade reads clean (${clean.toFixed(2)})`);
  plant(raw > 5, `M2 flags a bare jump (${raw.toFixed(1)})`);
}

// ---- 18b. The exponential law's mid-glide reversal (T-040, D-049 A1): a move reversed 200 ms into its glide
// (500 -> 125 -> 500 ms, glide 0.3 s) reads under the click bar at every probe phase tried. The unbounded law
// steps its speed from -1 to +0.5 in one sample and reads up to 5; the lab's bound (one unit of speed per
// 0.1 ms) is the fix, and its removal is the planted control. A speed step reads in proportion to
// |cos(phase)| of the probe where it lands, so the case is rendered at 4 probe phases an eighth of a cycle apart
// (|cos| has a half-cycle period: the worst of these reads at least 0.92 of the worst phase) and the worst gated.
// 48 kHz, not the smoke's 16 kHz: a step reads in proportion to the sample rate, and at 16 kHz an unbounded step
// would read under the bar, so the control could not fire.
{
  const SR48 = 48000, secs = 2.2, n = blocks(secs * SR48);
  const worst = lab => {
    let w = 0;
    for (let j = 0; j < 4; j++) {
      const src = new Float32Array(n), nf = Math.round(0.01 * SR48);
      for (let i = 0; i < n; i++) src[i] = 0.5 * Math.sin(2 * Math.PI * (X.ECHO_PROBE_HZ * i / SR48 + j / 8)) * (i < nf ? 0.5 - 0.5 * Math.cos(Math.PI * i / nf) : 1);
      const r = X.echoRender({ sr: SR48, seconds: secs, srcL: src, lab,
        params: { "time.mode": 0, "time.ms": 500, "time.change": 0, "time.law": 1, "time.glide": 0.3, "fb.amount": 0, "filt.loop.on": 0, mix: 100 },
        events: [{ t: 1, key: "time.ms", v: 125 }, { t: 1.2, key: "time.ms", v: 500 }] });
      w = Math.max(w, X.echoClickM2(r.L, Math.round(0.2 * SR48), r.L.length, 0.5, X.ECHO_PROBE_HZ, SR48, 2.25));
    }
    return w;
  };
  const bounded = worst({ fallback: true }), unbounded = worst({ fallback: true, plant: "expSlewOff" });
  check(bounded < 2.5, `M2: the exponential law's 500 -> 125 -> 500 ms move reversed at 200 ms reads clean at every probe phase tried (${bounded.toFixed(2)} < 2.5)`);
  plant(unbounded > 2.5, `M2 flags the exponential law without its speed-step bound (${unbounded.toFixed(2)})`);
}

// ---- 18c - 18g. T-041 (D-049 A4, A5) and T-042 (D-049 A8): the other one-sample speed steps, and the lab's twins of the core's fixes.
// The core's census found three defects that read in proportion to the sample rate: the tape law's cap release
// (the deadbeat catch-up steps the speed by 2 - s_model), a fade that stops its outgoing head dead (a step of 1.0),
// and a linear fade weight (a kink). The lab carries the same three fixes (braking catch-up with the target term,
// outgoing head slewed to rest, raised-cosine weights), each with its own planted control (`lab.plant`), and each case
// below reads red when its fix is removed. Like 18b they render at a rate where the defect is readable (a step reads in
// proportion to the rate) and at 4 probe phases an eighth of a cycle apart, the worst gated.
{
  const worstM2 = (SRx, secs, params, events, lab, sMax) => {
    const n = blocks(secs * SRx);
    let w = 0;
    for (let j = 0; j < 4; j++) {
      const src = new Float32Array(n), nf = Math.round(0.01 * SRx);
      for (let i = 0; i < n; i++) src[i] = 0.5 * Math.sin(2 * Math.PI * (X.ECHO_PROBE_HZ * i / SRx + j / 8)) * (i < nf ? 0.5 - 0.5 * Math.cos(Math.PI * i / nf) : 1);
      const r = X.echoRender({ sr: SRx, seconds: secs, srcL: src, lab, params, events });
      w = Math.max(w, X.echoClickM2(r.L, Math.round(0.2 * SRx), r.L.length, 0.5, X.ECHO_PROBE_HZ, SRx, sMax));
    }
    return w;
  };
  const base = { "time.mode": 0, "time.change": 0, "fb.amount": 0, "filt.loop.on": 0, mix: 100 };
  // 18c. The tape law's plain 500 -> 125 ms move holds the cap (speed 2.0) while the model runs ahead and lands on it:
  // 2.4 at 48 kHz and 3.2 at 96 in the core, more at 192. The braking catch-up lands it without a step.
  {
    const run = lab => worstM2(96000, 2.2, Object.assign({}, base, { "time.ms": 500, "time.law": 0, "time.glide": 0.3 }), [{ t: 1, key: "time.ms", v: 125 }], lab, 2.25);
    const fixed = run({ fallback: true }), kink = run({ fallback: true, plant: "tapeKinkUnbounded" });
    check(fixed < 2.5, `M2: the tape law's 500 -> 125 ms move reads clean at 96 kHz, worst of 4 probe phases (${fixed.toFixed(2)} < 2.5)`);
    plant(kink > 2.5, `M2 flags the tape law's cap release without the braking catch-up (${kink.toFixed(2)})`);
  }
  // 18c'. The catch-up gate M2 cannot replace (D-049 A5), read off the sounding position: after the cap lets go the
  // speed does not ring (>= 0.9 shortening, <= 1.1 lengthening), and a lengthening move held at the lower cap does not
  // pass its target (by more than 0.1 sample). A bound with no brake rings (speed 0.5, and past the target).
  // The target term itself acts below 1e-5 sample in the lab's soft-landing model, so it has no control here; the core's gate carries it.
  {
    const SRt = 96000, secs = 3.2, n = blocks(secs * SRt);
    const move = (from, to, glide, lab) => {
      const r = X.echoRender({ sr: SRt, seconds: secs, srcL: new Float32Array(n).fill(0.1), trace: true, lab: Object.assign({ fallback: true }, lab),
        params: Object.assign({}, base, { "time.ms": from, "time.law": 0, "time.glide": glide }), events: [{ t: 1, key: "time.ms", v: to }] });
      const tr = r.trace, shorten = to < from, T = to / 1000 * SRt;
      let run = 0, best = 0, end = -1;
      for (let i = Math.round(1.0 * SRt) + 1; i < n; i++) {
        const sp = 1 - (tr[i] - tr[i - 1]);
        run = (shorten ? sp >= 2 - 1e-9 : sp <= 0.5 + 1e-9) ? run + 1 : 0;
        if (run > best) { best = run; end = i; }
      }
      let speed = shorten ? Infinity : -Infinity, pass = 0;
      for (let i = end + 1; best > 50 && i <= Math.min(n - 1, end + Math.round(0.02 * SRt)); i++) {
        const sp = 1 - (tr[i] - tr[i - 1]);
        speed = shorten ? Math.min(speed, sp) : Math.max(speed, sp);
        pass = Math.max(pass, shorten ? T - tr[i] : tr[i] - T);
      }
      return { held: best, speed, pass };
    };
    const sh = lab => move(500, 60, 0.01, lab), lg = lab => move(125, 500, 0.01, lab);
    const a = sh(), b = lg();
    check(a.held > 50 && a.speed >= 0.9 && a.pass <= 0.1, `catch-up: after a 500 -> 60 ms move's cap releases the speed stays >= 0.9 (${a.speed.toFixed(3)}) and the head stays within 0.1 sample of the target (${a.pass.toFixed(3)}), 96 kHz`);
    check(b.held > 50 && b.speed <= 1.1 && b.pass <= 0.1, `catch-up: after a 125 -> 500 ms move held at the lower cap releases the speed stays <= 1.1 (${b.speed.toFixed(3)}) and the head does not pass the target (${b.pass.toFixed(3)} sample, limit 0.1), 96 kHz`);
    const nb = sh({ plant: "tapeNoBrake" }), nl = lg({ plant: "tapeNoBrake" });
    plant(nb.speed < 0.9, `catch-up check detects a bound with no brake after a shortening move (the speed rings down to ${nb.speed.toFixed(3)})`);
    plant(nl.speed > 1.1 && nl.pass > 0.1, `catch-up check detects a bound with no brake after a lengthening move (speed up to ${nl.speed.toFixed(3)}, ${nl.pass.toFixed(3)} sample past the target)`);
  }
  // 18d. A fade's outgoing head keeps its speed and slews it to rest: D-006's fallback taken from a head moving at speed 2.0
  // (500 -> 125 ms, then 12 s 60 ms in) read 3.5 at 48 kHz in the core when the fade froze it.
  {
    const run = lab => worstM2(48000, 2.4, Object.assign({}, base, { "time.ms": 500, "time.law": 1, "time.glide": 0.3 }),
      [{ t: 1, key: "time.ms", v: 125 }, { t: 1.06, key: "time.ms", v: 12000 }], lab, 2.25);
    const fixed = run({ fallback: true }), frozen = run({ fallback: true, plant: "fbFrozenOutgoing" });
    check(fixed < 2.5, `M2: a fallback fade taken from a head moving at speed 2.0 reads clean, worst of 4 probe phases (${fixed.toFixed(2)} < 2.5)`);
    plant(frozen > 2.5, `M2 flags a fade that freezes its outgoing head (${frozen.toFixed(2)})`);
  }
  // 18e. Raised-cosine fade weights: a 3 ms jump between two copies a half probe period apart (500 -> 501.158 ms) reads
  // its weight's kinks, in proportion to the rate: linear weights read about 3 at 192 kHz, raised-cosine ones far less.
  {
    const run = lab => worstM2(192000, 1.6, Object.assign({}, base, { "time.ms": 500, "time.change": 2, "time.law": 0 }), [{ t: 1, key: "time.ms", v: 500 + 0.5 * 1000 / X.ECHO_PROBE_HZ }], lab, 2.25);
    const smooth = run({}), linear = run({ plant: "fadeLinear" });
    check(smooth < 2.5, `M2: the 3 ms jump reads clean at 192 kHz, worst of 4 probe phases (${smooth.toFixed(2)} < 2.5): its weight is a raised cosine`);
    plant(linear > 2.5, `M2 flags a linear fade weight (${linear.toFixed(2)})`);
  }
  // 18g. T-042 (D-049 A8): the modulation offset's own speed steps. The lab carries the core's four pieces, each with a planted control
  // (`lab.plant`, the core's names): the offset's SLOPE changes by at most a = 1/(0.1 ms fs) a sample and it lands on its target by
  // braking (modAccelUnbounded: the old clamp to 0.25 a sample stops dead on its target); during a fade the floor clamp answers to the
  // outgoing head alone and the incoming head rides the floor (modFloorClampsBoth: the offset moved by its whole size in one sample,
  // the read reversing under the sounding head); the offset leaves a clamp from rest
  // (modBoundKeepsSlope); a shortening head brakes toward the read floor (modNoFloorBrake). The aim branch (modRideKink: the offset aims at
  // the incoming head's floor, braking) has its own case below: a crossfade 100 -> 5 ms over 60 ms at 1.45 s, 20 ms at 1.25 Hz (found by the
  // critic's search; the core's row at 1.3 s over 40 ms does not cross the bar in the lab). All at 192 kHz, where the defects read in
  // proportion to the rate (the core's readings there: 4.5, 867, 3.5, 8.4), 20 ms of modulation, worst of 4 probe phases.
  {
    const modBase = Object.assign({}, base, { "mod.depthMs": 20 });
    // the offset's slope, read off the engine itself one sample at a time (a 20 -> 2 ms glide, crossfaded to 400 ms 6 ms in)
    const slopeStep = lab => {
      const sr = 192000, a = 1 / (X.ECHO_K.expSlewS * sr), n = Math.round(1.6 * sr), at = Math.round(1.0 * sr), at2 = at + Math.round(0.006 * sr);
      const e = engine(X, Object.assign({}, modBase, { "time.ms": 20, "time.law": 0, "time.glide": 0.3, "mod.rateHz": 1.25 }), lab, sr);
      const x = new Float32Array(1), y = new Float32Array(1), y2 = new Float32Array(1);
      let prev = 0, prevV = 0, worst = 0;
      for (let i = 0; i < n; i++) {
        if (i === at) e.setParam("time.ms", 2);
        if (i === at2) { e.setParam("time.change", 1); e.setParam("time.ms", 400); }
        x[0] = 0.5 * Math.sin(2 * Math.PI * X.ECHO_PROBE_HZ * i / sr) * Math.min(1, i / 480);
        e.process(x, x, y, y2, 1, 120);
        const m = e.mods[0], v = m - prev;
        if (i > 0.3 * sr) worst = Math.max(worst, Math.abs(v - prevV));
        prev = m; prevV = v;
      }
      return worst / a;
    };
    const sF = slopeStep({ fallback: true }), sU = slopeStep({ fallback: true, plant: "modAccelUnbounded" });
    check(sF <= 1 + 1e-6 && sF >= 0.5, `the offset's slope changes by at most the 0.1 ms bound a sample (${sF.toFixed(3)} a, 192 kHz) and does change (>= 0.5 a: not vacuous)`);
    plant(sU > 2, `slope check detects the offset's slope unbounded (${sU.toFixed(2)} a)`);
    const crit2 = lab => worstM2(192000, 1.6, Object.assign({}, modBase, { "time.ms": 20, "time.law": 0, "time.glide": 0.3, "mod.rateHz": 1.25 }),
      [{ t: 1.0, key: "time.ms", v: 2 }, { t: 1.006, key: "time.change", v: 1 }, { t: 1.006, key: "time.ms", v: 400 }], lab, 2.25);
    const cC = crit2({ fallback: true }), cA = crit2({ fallback: true, plant: "modAccelUnbounded" });
    check(cC < 2.5, `M2: a 20 -> 2 ms glide crossfaded to 400 ms 6 ms in, under 20 ms of modulation at 1.25 Hz, reads clean at 192 kHz (${cC.toFixed(2)} < 2.5)`);
    plant(cA > 2.5, `M2 flags the offset's slope unbounded on that retarget (${cA.toFixed(2)})`);
    // a 3 ms jump at the offset's trough (the sine starts at phase 0, so the 5 Hz trough is at 0.15 s + 0.2 s k): the floor clamp and the ride
    const trough = lab => worstM2(192000, 1.6, Object.assign({}, modBase, { "time.ms": 100, "time.change": 2, "time.law": 0, "mod.rateHz": 5 }), [{ t: 1.15, key: "time.ms", v: 3 }], lab, 2.25);
    const tC = trough({ fallback: true }), tF = trough({ fallback: true, plant: "modFloorClampsBoth" }), tK = trough({ fallback: true, plant: "modBoundKeepsSlope" });
    check(tC < 2.5, `M2: a 3 ms jump 100 -> 3 ms at the offset's trough reads clean at 192 kHz (${tC.toFixed(2)} < 2.5): the trough jump is gone`);
    plant(tF > 2.5, `M2 flags a floor clamp bounded by both heads of the fade (${tF.toFixed(1)})`);
    plant(tK > 2.5, `M2 flags an offset that leaves a floor clamp still carrying its slope (${tK.toFixed(2)})`);
    const aim = lab => worstM2(192000, 1.9, Object.assign({}, modBase, { "time.ms": 100, "time.change": 1, "time.xfadeMs": 60, "time.law": 0, "mod.rateHz": 1.25 }), [{ t: 1.45, key: "time.ms", v: 5 }], lab, 2.25);
    const aC = aim({ fallback: true }), aR = aim({ fallback: true, plant: "modRideKink" });
    check(aC < 2.5, `M2: a crossfade 100 -> 5 ms over 60 ms at 1.45 s, 20 ms at 1.25 Hz, reads clean at 192 kHz (${aC.toFixed(2)} < 2.5): the offset aims at the incoming head's floor`);
    plant(aR > 2.5, `M2 flags an offset that does not aim at the incoming head's floor (${aR.toFixed(2)})`);
    // H1 (D-049 A9): the core's outgoing clamp must look one sample ahead of the offset; the lab's already sees this sample's offset (the offset steps first)
    const h1 = lab => worstM2(192000, 2.0, Object.assign({}, modBase, { "time.ms": 20, "time.law": 0, "time.glide": 0.3, "mod.rateHz": 1.25 }),
      [{ t: 1.38, key: "time.ms", v: 2 }, { t: 1.392, key: "time.change", v: 1 }, { t: 1.392, key: "time.ms", v: 400 }], lab, 2.25);
    const hC = h1({ fallback: true });
    check(hC < 2.5, `M2: the critic's gesture (a 20 -> 2 ms glide crossfaded to 400 ms 12 ms in at 1.38 s, 20 ms at 1.25 Hz) reads clean at 192 kHz (${hC.toFixed(2)} < 2.5)`);
    // a deep repitch dive at the trough: the floor brake
    const dive = lab => worstM2(192000, 2.2, Object.assign({}, modBase, { "time.ms": 100, "time.law": 0, "time.glide": 0.3, "mod.rateHz": 1.25 }), [{ t: 1.4, key: "time.ms", v: 2 }], lab, 2.25);
    const dC = dive({ fallback: true }), dB = dive({ fallback: true, plant: "modNoFloorBrake" });
    check(dC < 2.5, `M2: a tape repitch 100 -> 2 ms at the offset's trough reads clean at 192 kHz (${dC.toFixed(2)} < 2.5): the head brakes toward the floor`);
    plant(dB > 2.5, `M2 flags a head that meets the read floor at its full closing speed (${dB.toFixed(2)})`);
  }
}

// ---- 19. Sleep and wake (RS-7.6, A16 as amended): an instance horde stopped
// calling at rest matches its never-slept twin from the wake on, with the
// parameters changed during sleep at their targets.
{
  const n = blocks(5 * SR), src = new Float32Array(n);
  src.set(noise(0.4 * SR, 3), 0); src.set(noise(0.6 * SR, 4), blocks(3.2 * SR));
  const p = { "time.mode": 2, "time.div": DIV("1/16"), "fb.amount": 20, mix: 60, "mod.depthMs": 8, "mod.shape": 0, "mod.rateHz": 1.3 };
  const tempo = t => (t < 2 ? 120 : 96);
  function pair(Xm) {
    const twin = engine(Xm, p), sleeper = engine(Xm, p);
    const changes = eng => { eng.setParam("fb.amount", 65); eng.setParam("mix", 80); eng.setParam("time.div", 9); };
    const [tL] = drive(twin, src, null, n, tempo, (e, o) => { if (o === blocks(2.5 * SR)) changes(e); });
    let slept = 0;
    const [sL] = drive(sleeper, src, null, n, tempo, (e, o) => {
      if (o >= blocks(2.2 * SR) && o < blocks(3.2 * SR)) { if (!e.idle) throw new Error("lab_smoke: not at rest before sleeping"); if (o === blocks(2.5 * SR)) changes(e); slept++; return "skip"; }
    });
    return slept > 0 && sameBits(tL.subarray(blocks(3.2 * SR)), sL.subarray(blocks(3.2 * SR)));
  }
  check(pair(X), "sleep/wake: from the wake on, a slept instance equals its never-slept twin (parameters changed while asleep land at their targets)");
  const runs = build(subst("if (xL === 0 && xR === 0) { this._atRest(bpmEnd, barQEnd); outL[i] = 0; outR[i] = 0; continue; }",
    "if (xL === 0 && xR === 0) { this._atRest(bpmEnd, barQEnd); this._modStep(1e9); outL[i] = 0; outR[i] = 0; continue; }"));
  plant(!pair(runs), "sleep check detects a modulation that keeps running at rest");
}

// ---- 20. time.mode (T-044, D-050): sec and hz read one time.ms, and what counts as a move. The lab mirrors the C++
// (engine.h synced / applied): hz resolves as sec and follows no tempo, a flip between sec and hz marks no move, a flip that
// moves a time does, and a sec <-> hz flip in the middle of a move in flight leaves the render bit-identical.
{
  const lab = plantName => (plantName ? { plant: plantName } : {});
  const timesOf = (Xm, mode, bpm, plantName) => {
    const e = new Xm.EchoLab(SR, lab(plantName));
    e.setParam("time.mode", mode); e.setParam("time.ms", 100); e.setParam("time.div", DIV("1/8"));   // 1/8 at 97 bpm is 309.28 ms
    return e._timesNow(bpm).slice(0, 2).join();
  };
  // sec (0) and hz (1) read time.ms alone: the same times at any tempo; sync (2) reads the division at the tempo.
  const wantMs = (0.1 * SR) + "," + (0.1 * SR);
  const hzAsSec = Xm => [0, 1].every(mode => [97, 60].every(bpm => timesOf(Xm, mode, bpm) === wantMs));
  check(hzAsSec(X), "time.mode: sec and hz both resolve time.ms (100 ms), at 97 and at 60 bpm: hz follows no tempo");
  check(timesOf(X, 2, 120) === (0.25 * SR) + "," + (0.25 * SR), "time.mode: sync resolves the division at the host tempo (1/8 at 120 bpm = 250 ms)");
  plant(timesOf(X, 1, 97, "hzCountsAsSync") !== wantMs, "time.mode check detects hz played as sync (the old >= 0.5 test)");

  // What counts as a move: flags first. 1/4 at 120 bpm is 0.5 s; time.ms is 100 ms.
  function moveFlags(plantName) {
    const e = new X.EchoLab(SR, lab(plantName));
    e.setParam("time.mode", 0); e.setParam("time.ms", 100); e.setParam("time.div", 9); e._resolveBoth(120);
    const sent = v => {
      e.paramMoved = false; e.setParam("time.mode", v);
      const moved = e.paramMoved;
      if (e.timeDirty) { e._resolveBoth(120); e.timeDirty = false; }   // the next block resolves, and consumes the move
      return moved;
    };
    return [sent(1), sent(0), sent(2), sent(1), sent(0), sent(2)];   // sec -> hz, -> sec, -> sync, -> hz, -> sec, -> sync
  }
  const flags = moveFlags().join();
  check(flags === "false,false,true,true,false,true", `time.mode: a flip between sec and hz moves nothing; a flip into or out of sync moves the time (${flags})`);
  plant(moveFlags("modeFlipSwallowed")[3] === false, "time.mode move check detects a flip out of sync that moves a time but is not counted as a move (a tempo move's latch would stay)");
  plant(moveFlags("modeFlipIntoSyncSwallowed")[2] === false, "time.mode move check detects a flip into sync that moves a time but is not counted as a move (a stale tempo latch would stay)");
  // A flip that lands on the time already playing (time.ms 500 = 1/4 at 120 bpm) moves nothing, in either direction.
  function sameTimeFlags(plantName) {
    const e = new X.EchoLab(SR, lab(plantName));
    e.setParam("time.mode", 0); e.setParam("time.ms", 500); e.setParam("time.div", 9); e._resolveBoth(120);
    const sent = v => { e.paramMoved = false; e.setParam("time.mode", v); const moved = e.paramMoved; if (e.timeDirty) { e._resolveBoth(120); e.timeDirty = false; } return moved; };
    return [sent(2), sent(0), sent(2), sent(1)];
  }
  check(sameTimeFlags().join() === "false,false,false,false", `time.mode: a flip that lands on the time already playing moves nothing, in any direction (${sameTimeFlags().join()})`);
  plant(sameTimeFlags("modeFlipAlwaysMove").some(x => x), "time.mode same-time check detects every flip counted as a move");
  // The value keys: a send that moves no time is no move (time.ms while synced is stored, not read); one that moves a time is.
  function keyFlags(plantName) {
    const e = new X.EchoLab(SR, lab(plantName));
    e.setParam("time.mode", 2); e.setParam("time.div", 9); e._resolveBoth(120);
    const sent = (k, v) => { e.paramMoved = false; e.setParam(k, v); const moved = e.paramMoved; if (e.timeDirty) { e._resolveBoth(120); e.timeDirty = false; } return moved; };
    return [sent("time.ms", 200), sent("time.ms", 250), sent("time.div", DIV("1/8")), sent("time.offL", 10), sent("time.offL", 0)];
  }
  const kflags = keyFlags().join();
  check(kflags === "false,false,true,true,true", `time.mode: while synced, time.ms moves nothing; a division or an offset that moves the time does (${kflags})`);
  plant(keyFlags("keyResendIsMove")[0] === true, "key move check detects a time.ms send counted as a move while synced");
  // The host: time.ms automated every 20 ms on a synced patch under a tempo step (change jump, tempoMode crossfade): bit-identical to no automation.
  const host = (auto, plantName) => X.echoRender({ sr: SR, seconds: 2, lab: lab(plantName), srcL: noise(blocks(2 * SR), 22), bpmAt: t => (t < 1.0 ? 120 : 150),
    params: { "time.mode": 2, "time.div": 9, "time.change": 2, "time.tempoMode": 0, "fb.amount": 50, mix: 100 },
    events: auto ? Array.from({ length: 100 }, (_, i) => ({ t: 0.02 * (i + 1), key: "time.ms", v: 100 + 50 * Math.sin(i) })).concat([{ t: 15872 / SR, key: "time.ms", v: 333 }]) : [] }).L;  // the last send lands in the block the tempo steps in
  const quiet = host(false);
  check(sameBits(host(true), quiet), "time.mode: time.ms automated every 20 ms on a synced patch under a tempo step renders bit-identically to no automation");
  plant(!sameBits(host(true, "keyResendIsMove"), quiet), "host check detects time.ms automation that re-latches a tempo move");

  // A render: a repitch move in flight, time.change flipped to crossfade (deferred), then sec -> hz -> sec. Bit-identical to no flips.
  const render = (flips, plantName) => X.echoRender({ sr: SR, seconds: 2, lab: lab(plantName), srcL: noise(blocks(2 * SR), 21),
    params: { "time.mode": 0, "time.ms": 300, "time.change": 0, "time.glide": 0.3, "fb.amount": 50, mix: 100 },
    events: [{ t: 0.5, key: "time.ms", v: 120 }, { t: 0.55, key: "time.change", v: 1 }].concat(flips ? [{ t: 0.6, key: "time.mode", v: 1 }, { t: 1.0, key: "time.mode", v: 0 }] : []) }).L;
  const still = render(false);
  check(sameBits(render(true), still), "time.mode: sec -> hz -> sec flips, one inside a move in flight whose time.change was flipped, render bit-identically to none");
  plant(!sameBits(render(true, "hzFlipIsMove"), still), "time.mode render check detects a sec <-> hz flip that lands the heads: a move in flight stops dead");
}

// ---- 21. T-046 (D-050 A3, A4): a head still moving when time.tempoMode takes over. A key's glide reaches its moving target at the head's own
// speed; crossfade and follow must not stop it there. 96 kHz, where the core's rows read over the bar without the fix (a step reads in proportion
// to the rate), and the worst of 4 probe phases as in 18b. The in-flight guard reads on the fade count: while the key's glide runs, the tempo starts no fade.
{
  const SRx = 96000;
  const worst = (secs, params, events, bpmAt, lab) => {
    const n = blocks(secs * SRx);
    let w = 0;
    for (let j = 0; j < 4; j++) {
      const src = new Float32Array(n), nf = Math.round(0.01 * SRx);
      for (let i = 0; i < n; i++) src[i] = 0.5 * Math.sin(2 * Math.PI * (X.ECHO_PROBE_HZ * i / SRx + j / 8)) * (i < nf ? 0.5 - 0.5 * Math.cos(Math.PI * i / nf) : 1);
      const r = X.echoRender({ sr: SRx, seconds: secs, srcL: src, lab: Object.assign({ fallback: true }, lab), params, events, bpmAt });
      w = Math.max(w, X.echoClickM2(r.L, Math.round(0.2 * SRx), r.L.length, 0.5, X.ECHO_PROBE_HZ, SRx, 2.25));
    }
    return w;
  };
  const synced = { "time.mode": 2, "time.ms": 500, "time.change": 0, "time.law": 0, "fb.amount": 0, "filt.loop.on": 0, mix: 100 };
  const swing = t => 120 + 60 * Math.sin(2 * Math.PI * t);
  // A cell found by the critic's sweep (it reads in 2 of 32; the lab's soft-landing tape law rarely lands within half a sample of a swinging target).
  const onSwing = lab => worst(1.5, Object.assign({}, synced, { "time.div": 9, "time.tempoMode": 0, "time.glide": 0.05 }), [{ t: 1.1, key: "time.div", v: DIV("1/8") }], swing, lab);
  const fixed = onSwing({}), swingStopped = onSwing({ plant: "movingHeadStopsDead" });
  check(fixed < 2.5, `M2: a time.div move handed to time.tempoMode crossfade on 120 +- 60 bpm reads clean at 96 kHz (${fixed.toFixed(2)} < 2.5)`);
  plant(swingStopped > 2.5, `M2 flags a moving head that stops dead when the tempo takes over (${swingStopped.toFixed(2)})`);
  // The same stop at a steady tempo: a glide in flight is retargeted to the place its head stands, read from a pilot render ending at that block (the core's retargetOnMovingHead). The pilot needs a signal: a silent one rests and lands its heads.
  const t1 = blocks(1.1 * SRx) / SRx;
  const plain = Object.assign({}, synced, { "time.mode": 0, "time.glide": 0.3 });
  const pilot = X.echoRender({ sr: SRx, seconds: t1, srcL: new Float32Array(blocks(t1 * SRx)).fill(0.1), lab: { fallback: true }, params: plain, events: [{ t: 1, key: "time.ms", v: 125 }] });
  const stand = pilot.engine.heads[0].D * 1000 / SRx;
  const retarget = lab => worst(1.6, plain, [{ t: 1, key: "time.ms", v: 125 }, { t: t1, key: "time.change", v: 1 }, { t: t1, key: "time.ms", v: stand }], undefined, lab);
  const moved = retarget({}), stopped = retarget({ plant: "movingHeadStopsDead" });
  check(moved < 2.5, `M2: a retarget to within half a sample of a moving head leaves through a fade at 96 kHz (${moved.toFixed(2)} < 2.5)`);
  plant(stopped > 2.5, `M2 flags a moving head that stops dead on such a retarget (${stopped.toFixed(2)})`);
  const stepAfter = t => 120 + 0.5 * Math.sin(2 * Math.PI * t) + (t >= 1.2 ? 13 : 0);
  const inCap = lab => worst(1.6, Object.assign({}, synced, { "time.div": DIV("1/8"), "time.tempoMode": 2, "time.glide": 0.01 }), [{ t: 1.0, key: "time.div", v: 9 }], stepAfter, lab);
  const capFixed = inCap({}), capDropped = inCap({ plant: "followCapDropsSpeed" });
  check(capFixed < 2.5, `M2: a fast glide handed to time.tempoMode follow inside the cap reads clean at 96 kHz (${capFixed.toFixed(2)} < 2.5)`);
  plant(capDropped > capFixed + 0.5, `M2 flags follow dropping a speed past the cap, lengthening (${capDropped.toFixed(2)} against ${capFixed.toFixed(2)})`);
  // No shortening row: the lab's cap test is one clause (|V|), so one plant covers both sides and the lengthening row reads it; its soft-landing law reads no step shortening.
  // Fades on line 0 by the end of the render: the tempo alone starts one fade per crossfade, so a key's glide that kept the key's starts none past the count before it.
  const fades = (seconds, events, lab) => X.echoRender({ sr: SR, seconds, srcL: new Float32Array(blocks(seconds * SR)).fill(0.1), lab: Object.assign({ fallback: true }, lab), bpmAt: swing,
    params: Object.assign({}, synced, { "time.div": 9, "time.tempoMode": 0, "time.glide": 0.3 }), events }).stats[0].fades;
  const before = fades(1.0, []), move = [{ t: 1.0, key: "time.div", v: DIV("1/8") }];
  const held = fades(1.15, move) - before, stolen = fades(1.15, move, { plant: "tempoStealsKeyMove" }) - before;
  check(held <= 0, `a key's glide in flight under a moving tempo stays the key's: the tempo starts no fade during it (${held})`);
  plant(stolen > 0, `the in-flight check detects a tempo move taking a key's glide (${stolen} fades)`);
  // D-050 A4: a key's fade that has ended hands over: a crossfade on a 1 bpm/s ramp, then follow takes the ramp with no fade. It used to chain the key's fades for the whole ramp.
  const ramp = t => 120 + Math.max(0, t - 1);
  const onRamp = lab => X.echoRender({ sr: SR, seconds: 3, srcL: new Float32Array(blocks(3 * SR)).fill(0.1), lab: Object.assign({ fallback: true }, lab), bpmAt: ramp,
    params: Object.assign({}, synced, { "time.div": 9, "time.change": 1, "time.tempoMode": 2 }), events: [{ t: 1.0, key: "time.div", v: DIV("1/8") }] }).stats[0].fades;
  const chainFixed = onRamp({}), chained = onRamp({ plant: "keyFadeChains" });
  check(chainFixed <= 2, `a key's crossfade on a ramp hands over to time.tempoMode follow when its fade ends (${chainFixed} fades)`);
  plant(chained > 10, `the handover check detects a key's fades chaining for the whole ramp (${chained} fades)`);
  plant(onRamp({ plant: "followNoTrackInFade" }) > 10, "the handover check detects a follow fade that does not track the grid (it ends off it and queues another)");
  // D-050 A4: a time.change flip during a key's glide on a ramp waits for the next move: bit-identical to no flip.
  const glideOnRamp = (flip, lab) => X.echoRender({ sr: SR, seconds: 1.4, srcL: noise(blocks(1.4 * SR), 23), lab: Object.assign({ fallback: true }, lab), bpmAt: ramp,
    params: Object.assign({}, synced, { "time.div": 9, "time.tempoMode": 2, "time.glide": 0.3 }), events: [{ t: 1.0, key: "time.div", v: DIV("1/8") }].concat(flip ? [{ t: 1.1, key: "time.change", v: 1 }] : []) }).L;
  const unflipped = glideOnRamp(false);
  check(sameBits(glideOnRamp(true), unflipped), "a time.change flip during a key's glide on a ramp renders bit-identically to no flip");
  plant(!sameBits(glideOnRamp(true, { plant: "tempoTickRelatches" }), unflipped), "the deferral check detects a tempo tick applying the flip at once");
  // D-050 A4: a follow handover leaves no speed behind in the head.
  const speedLeft = lab => X.echoRender({ sr: SRx, seconds: 2.4, srcL: new Float32Array(blocks(2.4 * SRx)).fill(0.1), lab: Object.assign({ fallback: true }, lab), bpmAt: t => 120 + 0.5 * Math.sin(2 * Math.PI * t),
    params: Object.assign({}, synced, { "time.div": DIV("1/8"), "time.tempoMode": 2, "time.glide": 0.05 }), events: [{ t: 1.0, key: "time.div", v: 9 }] }).engine.heads[0].V;
  const left = speedLeft({}), stale = speedLeft({ plant: "followKeepsStaleSpeed" });
  check(left === 0, `a follow handover leaves no speed in the head (${left})`);
  plant(stale !== 0, `the speed check detects one left behind (${stale})`);
}

console.log(fail ? "lab_smoke: RED" : "lab_smoke: OK");
process.exit(fail);
