# Echo — the module spec (Phase A)

**Status: RATIFIED 2026-10-20 by poll (revision 2; D-017). `spec/` is a protected path:** a change is a human
gate, made by a new decision that cites this one. Written by the Phase A lead session from the ratified Phase 0 decisions
(D-004–D-013), the Phase A rulings (D-015, D-016), the horde contract packet (`intake/`), an independent critic
review of revision 1 (folded in here), and measurements on the lab (`lab/echo-lab.html`). S-1 (§5.3) and the
defaults of the two keys added by the rulings were ratified with it (D-017). **Amended 2026-10-20 by D-018, D-019 and D-020**
(§10: rest waits for the wet to fall below −120 dBFS; the tail clock restarts at a hold or a tail change; a load fades
the old repeats under their old settings), and **2026-10-21 by D-025 and D-026** (§10: the tail clock also restarts
while a head moves; §7, §10: a seed reseeds only when it changes, and a load restarts the modulation from its seed); **2026-10-23 by D-040** (§16.7: during a Clear the heads keep moving and the wet follows the live mix).
**Revision 3, RATIFIED 2026-10-23 by poll (D-035):** what rack admission (M3) adds — the meter taps, the saved
state, module presets and macros, the fixed row, the tail declaration's mapping, the entries not declared, and one
action, Clear (§16). The 29 keys' ranges, defaults and classes are unchanged.
**Amended 2026-10-27 by D-044** (§3.2, §4.1: the mono-fold law per routing mode in ρ's own scale, gated on exact
impulses with noise reported, and the colouring flag raised in stereo mode only as a stated convention), from T-019's
measurements and its critic review.
**Revision 4, ratified 2026-10-29 by poll (D-048):** a 30th key, `time.scale` (§3.1, §3.4, §3.5, §9), appended so no
other key moves, and the fixed row is three: Time Scale, Feedback and Mix (§16.4). The other 29 keys' ranges, defaults
and classes are unchanged.
**Amended 2026-10-30 by D-049 A1 and A2** (§3.6: the exponential law's rate is bounded to one unit of speed per 0.1 ms,
so a retarget, an onset, a `time.glide` change or a move reversed mid-glide no longer steps it in one sample and no
longer clicks), from T-040's measurements and its critic review.
**Amended 2026-10-30 by D-049 A4 and A5** (§3.5 – 3.7: the time crossfade's weight is a raised cosine, still summing to 1; the tape law's catch-up
to its model after the cap is braked and bound by the same 0.1 ms safety bound; a fade's outgoing head keeps its speed and slews it to rest
instead of stopping dead; the catch-up also brakes against its target, so a lengthening move held at the lower cap does not pass it; the click
cases are gated at 44.1 – 192 kHz; the lab carries the same three fixes), from T-041's measurements.
**Amended 2026-11-01 by D-049 A8** (§3.6, §7: the modulation offset's slope is bounded and it lands on its target by braking; during
a fade the offset answers to the sounding head alone and the incoming head rides the 3-sample floor; the offset leaves a bound from
rest; a shortening head brakes toward the read floor; the lab carries the same fixes), from T-042's measurements: a fade to a short
time under deep modulation used to move the offset by up to its whole size in one sample. **Amended 2026-11-01 by D-049 A9** (§3.6, §7: the
outgoing head's clamp looks one sample ahead of the offset; the offset's move when a fade ends), from the T-042 critic's measurements.
**Amended 2026-11-02 by D-049 A10** (§3.6, §7, §13: the read's speed changes by at most 2 a in general and by up to about 3 a when the floor stops
the read, and the M2 bar is what governs; this replaces A9's "a away from the floor, 2 a at contact"), from the critic's re-check.
**Amended 2026-11-03 by D-050** (§3.5, §12, §16.3 and the last sentence of §16.4: Echo offers no macros; a preset is plain values and keeps `slots: []`, and a preset with a
slot is refused; the rest of D-050 — Time, the saved modes, the fixed row — is amended in its own tickets).
**Revision 5, by D-050 and D-050 A2 (2026-11-04, T-044):** `time.mode` (`sec`, `hz`, `sync`) replaces the two-label sync key, and the 30th key (the scale) goes: 29 keys again
(§3.1, §3.4, §3.5, §9, §11, §16.2); `route.mode`'s first label is `standard` (§1, §3.2, §4, §9, §16.2); macros leave the scope list (§1); the fixed row is
Time, Feedback, Mix and Type (`route.mode`) (§16.4). The other keys' ranges, defaults and classes are unchanged.
**Amended 2026-11-05 by D-050 A4** (§3.5, §3.8, T-046: a head still moving leaves through a fade; a key's fade that ends hands over to `time.tempoMode`; a tempo tick does not re-latch a key's move; the handover and its limit stated).
**Amended 2026-11-24 by D-051** (§11, §16.2, T-043: the state budget is 4 KiB per corner, as horde's ADR-401 ruled; the refusal stays first).
**Amended 2026-11-24 by D-050 A5** (§3.1, §9, §16.2, §16.4, T-045: `time.div` is horde's RC-7.4 table, shortest first, with no aliases, and its bar rows are four quarter notes
until horde delivers the meter; the Time entry of the fixed row follows `time.mode`, in two DAW lanes; Type's display names; nine flip keys declare §12.7 `switch` objects; a state line's value is the rest of the line).
**Amended 2026-11-28 by D-053** (§9, §16.4, T-022: the GUI-21 hide conditions as data; the face).
**Amended 2026-12-05 by D-054** (§3.1, §3.3, §3.8, §9, §16.4, T-047, on horde ADR-420 and contract §12.13: the meter arrives beside the tempo and a bar row is the meter's bar;
a meter change moves a synced time as a tempo change does; `time.mode` and `time.div` declare the `by-key` switch, and prose is no longer admitted).

**What this is.** The behaviour Echo must have, stated so the C++ core (M1–M3) can be built and tested against it.
The machine-readable half is [`params.json`](params.json): every key, unit, range, default, morph class, rate
class and switch declaration (1.0 bar row 24, RS-2.1, A11). The lab implements both, and `./verify fast` checks the
lab against `params.json` key by key. The lab is a listening twin, never a parity target; where the lab and this
file disagree, this file wins and the lab has a bug.

**Units** (ADR-009). Times in s or ms, rates per second, frequencies in Hz, all converted at the current sample
rate. No per-sample constant appears anywhere in this spec.

---

## 1. Scope list (1.0 bar row 23)

**Ships in 1.0:**
- one delay line per channel, up to **12 s** each, with fractional reads (D-004);
- **time** in seconds or in Hz (both read one stored time in ms) or **synced time** by horde's division names, with a
  **left and right offset** as a percentage of the base time (§3);
- **routing**: standard, ping-pong, mid/side (§4);
- **feedback** to 120 %, with a ceiling on the returning term only and a DC blocker in the loop (§5);
- **filters at three positions** (input, loop, output), each with true bypass (§6);
- **time changes**: repitch with two laws (tape, exponential), crossfade, jump; and a per-patch policy for tempo
  changes (§3.5–3.8);
- **line modulation**: sine or seeded drift, with depth, rate, stereo spread and seed (§7);
- **mix** and horde's **I/O gain** pair with meter taps (§8);
- the declarations horde reads: latency, tail, rest, load, memory, classes and switch methods (§9–11).

**Post-1.0, each by its own poll** (ROADMAP §Deferred): freeze / infinite hold, reverse, ducking, a smear amount
(diffusion is Scape's), a swarm-modulated line, a stereo width control, filter resonance, an anti-alias filter on
fast repitch reads.

**Not Echo's, by horde's boundary:** diffusion (Scape), graph morphing (Sluice). Echo makes discrete repeats.

**The visualiser** (M4) draws the true impulse response (D-011). The lab's echogram is a first sketch, not its
spec; M4's gate is set at Phase A close with the human (ROADMAP).

## 2. Signal flow

```
in L,R ─► io.inGain ─┬────────────────────────────────────────────── dry ──────────────┐
                     │                                                                  │
                     └► encode (§4) ─► input filter ─► (+) ─► line 0/1 ─► read (§3) ─►  │
                                                        ▲                     │        │
                                                        │              loop filter     │
                                                        │                     │        │
                         DC blocker ◄─ ceiling ◄─ × fb ◄┴─ feedback routing ◄─┤        │
                                                                              ▼        │
                                                              decode (§4) ─► output filter ─► mix ─► io.outGain ─► out
```

- The **wet** is the read after the loop filter, so the first repeat already carries the loop filter once, and
  generation *n* carries it *n* times (the per-generation darkening the visualiser draws, D-011).
- **Input Gain** sits before every path, the dry path and the feedback injection included (B435). **Output Gain**
  sits after everything, the tail included.
- Nothing limits the dry path (ADR-142): at mix 0 the output is the input exactly, at any level and feedback.

## 3. Time

### 3.1 Sec, Hz and sync

`time.mode` (`sec`, `hz`, `sync`; D-050) says how the one Time is read:

| | sec (`time.mode` = sec) | hz (`time.mode` = hz) | sync (`time.mode` = sync) |
|---|---|---|---|
| base time | `time.ms`, 1 ms – 12 s | the same `time.ms`, read as a frequency: Hz = 1000 / ms, 1000 Hz – 0.083 Hz | `time.div` beats × 60 / bpm |
| stored as | ms | ms | the division's **name** (`intake/tempo-divisions.md`) |
| tempo | ignored | ignored | data, pushed by the host per block; never read from a clock |

Sec and hz are two readings of one stored `time.ms`: 1 s is 1 Hz, 500 ms is 2 Hz, 12 s is 0.083 Hz. Nothing else differs
between them, so **a switch between sec and hz moves no time and no read head** (§3.5). `time.ms` is stored as the double
it was set to, never rounded to the display's precision, and a saved one reads back **bit for bit** (RS-6.11; §16.2): a Hz
value turned into milliseconds (3 Hz is 1000 / 3 = 333.3333333333333 ms) is not a short decimal. The default is `sync`.

**The 22 divisions are horde's standard tempo divisions, SPEC-ENGINE RC-7.4** (`intake/tempo-divisions.md`; D-050 A5, T-045), **shortest
first**: index 0 is `1/32`, index 21 is `4 bars`, and an index always names the same row. They have no aliases: a name from the
earlier list (`3/16`, `3/8`, `2/1`, …) is refused on load. A name may hold spaces (`1 bar T`; §16.2).

| index | name | quarters | index | name | quarters | index | name | quarters |
|---|---|---|---|---|---|---|---|---|
| 0 | `1/32` | 0.125 | 8 | `1/8D` | 0.75 | 16 | `2 bars T` | 16/3 |
| 1 | `1/16T` | 1/6 | 9 | `1/4` | 1 | 17 | `1 bar D` | 6 |
| 2 | `1/32D` | 0.1875 | 10 | `1/2T` | 4/3 | 18 | `2 bars` | 8 |
| 3 | `1/16` | 0.25 | 11 | `1/4D` | 1.5 | 19 | `4 bars T` | 32/3 |
| 4 | `1/8T` | 1/3 | 12 | `1/2` | 2 | 20 | `2 bars D` | 12 |
| 5 | `1/16D` | 0.375 | 13 | `1 bar T` | 8/3 | 21 | `4 bars` | 16 |
| 6 | `1/8` | 0.5 | 14 | `1/2D` | 3 | | | |
| 7 | `1/4T` | 2/3 | 15 | `1 bar` | 4 | | | |

A note row is a fraction of a whole note, a triplet two thirds and a dotted row three halves of its base; `quarters` is
that length in quarter notes **in 4/4**, written as decimals or thirds so no length reads as a division name (the host's bpm counts quarters).
**A bar row is the meter's bar** (RC-7.4: "a bar value's length is in bars, a bar being the time signature's"). horde's rack
delivers the meter beside the tempo with each process call, as data (horde ADR-420, contract §12.13; D-054): a numerator and a
denominator, 4/4 when the host sends none. A bar is num × 4 / den quarter notes, so a bar row's quarters are its 4/4 length ×
num / den (`1 bar` at 120 bpm is 2.000 s in 4/4, 1.500 s in 3/4, 1.750 s in 7/8). The bar rows are 13 and 15 – 21; **`1/2D` (14)
is a note row** and keeps 3 quarters in every meter, so in 3/4 it ties `1 bar`, as RC-7.4 says it may; no index or order moves.
A pair whose numerator or denominator is below 1 is not a meter and reads 4/4, as bpm ≤ 1 reads 120; any positive pair is
admitted (the lead's reading: RC-7 hands the host's time signature through, and refusing one would make Echo's bar disagree with horde's).
`process()` takes the meter as two trailing arguments, `num = 4, den = 4` (D-054 ruling 2), until FOUNDATIONS' ABI spells the
transport. The default is `1/4` (index 9). Sync reads the row's quarters × 60 / bpm (§3.4 folds anything past 12 s). bpm ≤ 1 falls back to 120; re-sending an unchanged tempo is a no-op.
The face's dot and triplet toggles (T-022) filter the steps a gesture on the Division control lands on; they store
nothing and change no sound, and the stored name stays horde's (D-050 ruling 4).

### 3.2 Left and right offsets (ruled by poll, D-015)

Each side's time is `base × (1 + offset/100)`, with `time.offL` and `time.offR` in −50 … +50 %. A ratio, not
milliseconds, so a pattern survives a tempo change: +50 % turns 1/4 into 1/4D, −33.3 % into 1/4T, and a few percent
gives a Haas-style widening. Offsets apply in every routing; in mid/side they offset the M and S lines.

**Colouring zone (D-010; D-044).** In **standard** routing, when the two resolved times differ by less than 40 ms and are
not equal, mono playback combs (a 1 ms offset puts the first ⅓-octave notch at 500 Hz, −9.4 dB at the defaults).
Echo's screen warns; the mono-fold report states it. The flag is exactly 0 < |tL − tR| < 40 ms, compared in whole
microseconds ("about 40 ms" in the literature, ruled a strict 40 ms). **40 ms is a warning convention** (the
precedence-effect range), not a boundary the fold metric shows: a stereo offset combs the fold at low frequency at
any size (−7.9 dB at 31 Hz at 50 ms; T-019). **Not in ping-pong or mid/side** (measured, T-019): ping-pong's taps
never coincide, so its fold stays flat at −3 dB under any offset; in mid/side the offsets move the M and S lines and
the fold is exactly the M line, a flat 0 dB.

### 3.3 Tempo

Tempo arrives once per block. Within a block it is **interpolated per sample** from the previous block's value to
this one's (D-008), so a ramp never zippers. (So block independence, A3, holds for a constant tempo; under a
changing tempo the host's per-block values are themselves the data, and different block splits are different
data.) **At rest (§10) the tempo lands without interpolation**, so a fresh instance, a reset at a transport jump
or a wake starts on the host's tempo rather than gliding from a stale or default one.

**The meter** (§3.1; T-047) arrives with the tempo, once per block, and is a step, never interpolated: it lands on the block's
first running sample. A change moves a synced bar row **exactly as a tempo change does**: the move is the tempo's, so
`time.tempoMode` owns it (§3.8), never `time.change`. It moves nothing for a note row or a free time; it is stored, and read
when a bar row is next synced. At rest it lands with the tempo. A fresh instance and a reset are in 4/4. Nothing is read from a
clock or the host: the meter is only the data `process()` is given.

### 3.4 The 12 s line and its clamp

The line holds 12 s plus the modulation ceiling (20 ms) plus the kernel's margin (§11). Each time is the base
time × (1 + offset), the offsets (§3.2) before this clamp, never after it. Then:
- **synced** times longer than 12 s are **halved until the longer of the two fits** — both lines together, so the
  L/R ratio is kept and both stay on the grid (the screen marks them folded);
- a **free** time (sec or hz) longer than 12 s is clamped to 12 s (only reachable through a positive offset);
- every time is clamped below at **1 ms**.

Example: `2 bars` at 30 bpm is 16 s, which plays at 8 s; `2 bars` at 40 bpm with a +50 % right offset is 12 s left and
18 s right, which play at 6 s and 9 s.

### 3.5 What a moving time does: `time.change`

A time moves when a knob, automation or a morph changes `time.ms`, `time.div`, `time.mode` or
an offset (a **control move**), or when the host tempo changes a synced time (a **tempo move**, §3.8). Only a change that
moves a time is a move: a flip of `time.mode` between sec and hz moves none (both read the one `time.ms`, §3.1), and a flip
that lands on the time already playing, or a re-sent value, moves none either. A flip into or out of sync that does move the time
is a control move like any key's. For a control move, `time.change` decides:

| mode | what the read head does |
|---|---|
| **repitch** | glides to the new time by the repitch law (`time.law`, §3.6); the repeats in the line bend in pitch |
| **crossfade** | a second head starts at the new time and the two are crossfaded, equal-gain, over `time.xfadeMs` |
| **jump** | the same, over **3 ms**: an instant retime with no glide, no comb and no click (Q-A5, ruled, D-016) |

**Crossfade** (D-007): equal-gain, never equal-power (correlated copies would sum to 1.41× mid-fade; RS-3.6). The
weight is a **raised cosine**, w = ½ − ½ cos(π x) for x from 0 to 1, with 1 − w on the outgoing head (D-049 A4): the
two still sum to 1, but the weight's slope is zero at both ends. A linear weight kinks there, and a kink reads as a click in proportion to the
sample rate (the 3 ms jump read 1.9, 3.6 and 7.0 at 48, 96 and 192 kHz); a smooth one reads the same at every rate.
**The outgoing head** (D-049 A4) keeps the speed it had when the fade starts and slews it to rest under the §3.6 bound
(below), so the speed is continuous. It used to stop where it stood, which stepped a head moving at speed 2.0 or 0.5 to
1.0 in one sample (3.5 at 48 kHz, 14 at 192 kHz). It travels at most 2.4 samples at 48 kHz (9.6 at 192 kHz) and stays inside the line.
**Retrigger rule: a queue, latest target wins** — a target that arrives mid-fade waits, and when the fade ends the
head fades to the most recent target (intermediate ones are dropped). Two heads at most, deterministic. A move of
less than half a sample starts no fade **from a head at rest**. A head still moving leaves through a fade all the same, so its speed stays continuous
(D-050 A4): it used to stop where it stood, a step of up to 1.0 in one sample that read 13.8 at 192 kHz. The cost is a brief comb while the two heads are apart, by at most 50 µs:
measured from a head at speed 2 (T-046's critic), 10 kHz dips by 10.3 dB at 48 kHz and by 20 – 21.8 dB at 192 kHz, 5 kHz by 1.8 – 2.7 dB, at any `time.xfadeMs` tried (30 and 500 ms).

**Deferral.** Each move is **latched** to the `time.change`, `time.law` and `time.tempoMode` in force when it
starts. Flipping any of the three changes nothing at the flip; it applies from the next move (their declared
switch, §9). A tempo tick under a key's move in flight is not a next move: the key's latch stands, on a moving tempo too. Once the tempo owns the time,
each tick of a moving tempo is a move, so a `time.law` or `time.tempoMode` flip during a ramp applies at the next tick (D-050 A4).

### 3.6 Repitch (Q-A1, ruled: both laws ship, D-016)

Reading at a moving delay D(t) plays at speed s = 1 − dD/dt, a pitch ratio of s (prior-art §3.1).

**`time.law`** chooses the law; `time.glide` is its time constant:

| `time.law` | law | character (tape: measured on the lab, 0.5 ↔ 0.25 s, glide 0.3 s, 48 kHz; exponential: measured on the C++ core, `core/tests`, D-049) |
|---|---|---|
| **tape** (default) | varispeed: the tape speed lags its target with time constant `time.glide`; the heads stay put, and a repeat recorded at speed v(t−D) plays at v(t) | each repeat carries the speed history it was recorded under; peak +9.1 / −6.7 st; M2 0.72. Gated at 44.1 – 192 kHz, worst of 8 probe phases: M2 ≤ 1.06 on every reversal, onset, `time.glide` change and fallback (the catch-up below, D-049 A4) |
| **exponential** | a one-pole on ln D with time constant `time.glide`, under the rate-step safety bound below (not part of the law) | the rate rises to its onset value within 0.1 ms per unit of speed and then relaxes; a move reversed mid-glide turns the rate over within 0.15 ms and not in one sample; reaches the cap. Gated at 44.1, 48, 96 and 192 kHz, worst of 8 probe phases: M2 ≤ 1.043 on every reversal, ≤ 1.054 on every plain onset and ≤ 1.059 on every sweep, fallback and retarget (an unbounded step read up to 3.5 at an onset and 5.1 at a reversal at 48 kHz, in proportion to the rate: D-049 A4 closed the two defects that kept 96 and 192 kHz out of the gate, the fade's frozen head and the weight's kink) |

The other two candidates (asymmetric slew, critically damped 2nd order) stay in the lab as references only.

**Bounds.** Every law is held to **the cap**: |pitch| ≤ 12 st, so dD/dt ∈ [−1, +0.5]. The modulation adds at most
±0.25 to the read's speed (§7). The head and the offset each change their own speed by at most the 0.1 ms bound a (one unit of speed per
0.1 ms), so the **read's** speed changes by at most **2 a in general** (head a + offset a; a seeded search of gestures reads 2.000 a far from
the floor) and by **up to about 3 a when the floor stops the read** (2.955 a: a drift at 0.25 Hz, a 44.3 → 3.38 ms move, exponential law, 192 kHz,
where the offset closes on the floor while the head is not moving toward it, so the floor brake below, gated on the head's own speed, does not act).
That click reads M2 2.16, 2.24 at its worst in a directed sweep, under the bar: **the M2 bar is what governs**, not a per-sample bound on the read.
The floor brake (below) is a further exception for the head alone. Together, s ∈ [0.25, 2.25]
**by construction** (the head's [0.5, 2] and the offset's ±0.25 from the curve), inside the **hard invariant
(D-006): s ∈ [0.25, 4] for the sounding head at every sample**. The read never reverses and never runs faster than
4×; a clamp at the bound is kept as a backstop and its hits are counted (the lab's gate requires zero hits across
every law, move and modulation extreme, so the backstop never acts).

**The exponential law's slew bound (D-049 A1).** Its rate is a function of D and the target alone, so a new target
would step the speed in one sample (by 1.0 at an onset, 1.5 at a reversal), which reads as a click. The law therefore
carries a second safety bound beside the cap: per sample the speed changes by at most 1/(0.1 ms · fs). It is a
safety bound, **not part of the law** (the law cell above refers to it): it binds only where the law's own rate would
step (an onset, a retarget, a `time.glide` change), so it is active for at most 0.15 ms (the cap-to-cap turnover of
1.5 units) after such an event, and never in a relaxation, where the one-pole on ln D is exact; the core's census
(`expSlewBinds`, 44.1 – 192 kHz) gates that. It is applied after the cap, so the cap and the bound hold together by
construction. The bound is per second, not per sample, because a step defect reads in proportion to the sample rate.
Glide arrival is later by about 0.1 ms.

**The tape law's catch-up (D-049 A4).** The cap holds a head at speed 2.0 (or 0.5) while the tape model runs ahead of
it, and a head that then landed on the model in one step would change its speed by up to 1.5 in a sample (a sweep of the time
read 4.1 at 48 kHz and 18.4 at 192; a `time.glide` change mid-move is the same kink). So, **while the head is off the
model**, its speed is aimed at the model's own speed plus the largest closing speed from which the bound above (the
same 0.1 ms safety bound, a **safety bound, not part of the law**) can still stop it on the model, and the bound is then
applied to the tape law's speed as it is to the exponential law's. **The head brakes against the target too** (D-049 A5): its
speed toward the target is limited to the same discrete stopping speed from the target's distance, because a lengthening move held
at the lower cap has no model to brake on (the tape search only moves forward, so while the head lags, the model's read is pinned to
the head): the target term is the brake there, and without it the head passes the target. The head lands on the model and on
its target without overshoot (at most 0.03 sample; the speed never below 0.975 after a shortening move's release, never above 1.03 after a
lengthening move's, in the 20 ms after the cap lets go) in about 5 samples at 48 kHz. **On the model the
law is untouched, sample for sample**: a move that stays inside the cap (the 0.5 ↔ 0.25 s move above) never engages it
(`catchUps` is 0). The catch-up gate reads the head by direction. A shortening move: the speed stays ≥ 0.9 and the head passes neither the model nor the target
by more than 0.1 sample. A lengthening move: the speed stays ≤ 1.1 and the head passes the target by at most 0.1 sample (the model half is
shortening-only, since there the model is pinned to the head). M2 alone passes a bound with no brake, which rings (1.8 samples over
the model, speed down to 0.5), and a brake without the target term passes a lengthening move's target by 0.03 – 1.7 samples (0.19 at 44.1 kHz,
1.7 at 192). A fade's outgoing head changes speed by at most the bound a sample across a modulated retarget away from the read floor, and
the read's speed by at most 2 a in the gate's contact gesture (D-049 A9, A10: a bound for that gesture, not a general limit), its clamp to the line being the sign-aware one `modStep` uses, looking one sample ahead
of the offset by the offset's own slope. A clamp that reads only last sample's offset misses the offset's coming move, binds a sample late and
steps the head's speed (a 20 → 2 ms glide crossfaded to 400 ms 12 ms in, under 20 ms of modulation at 1.25 Hz near the trough: 5.9 a, M2 4.06
at 192 kHz; the plant `fbClampStale`).

**The floor brake (D-049 A8).** The read is D plus the modulation offset, and the read never comes closer than 3 samples to the write
head (§7). A **shortening** head's closing speed toward that floor is therefore limited to the discrete stopping speed from its distance,
sqrt(a²/4 + 2a·d) − a/2 with a the 0.1 ms bound and d the distance to the floor, less the offset's own slope, so a deep dive (100 → 2 ms at
the trough of a 20 ms sine) meets the floor at zero closing speed instead of stopping dead from up to 0.75 (M2 8.4 at 192 kHz). It acts only
near the floor: far from it the limit exceeds the cap, and a fading head is left alone (the incoming head rides the floor, the outgoing one
slews to rest, §7). The head's own speed changes by more than a there (up to 5.8 a at 192 kHz), and the offset's retreat cancels it in the read,
so the read's speed is not stepped by it (the read's own bound is the general one above, 2 a, and about 3 a when the floor stops the read) and no click traces to it. Like the other bounds it is a safety bound, **not part of the law**.

**Fallback (D-006's hybrid).** If a move would take longer than **3 s** at the cap's rate, the head crossfades
(§3.5) instead of gliding: a 12 s → 10 ms move crossfades rather than diving for 12 s. The outgoing head of that crossfade
(and of any crossfade started on a glide in flight) keeps its speed and slews it to rest under the bound above (§3.5, D-049 A4).

**The tape law's real-time bound.** The tape model keeps a history of tape position; finding where the read sits
is a forward search that may advance at most 4 samples a sample (the speed bound), so its work per sample is
bounded. The history may be kept at control rate in the C++ (§11).

### 3.7 Jump (Q-A5, ruled, D-016)

D-007 ratified a jump mode whose test asserts that the click metric **flags** it — a bare jump of the read head.
horde cannot admit a bare jump (A11 as amended: no bare jump of signal-path state at a flip; no step of a morphed
continuous key). Measured on the lab (probe 431.7 Hz, 48 kHz): a bare jump reads **M2 ≈ 37** on a 0.5 → 0.25 s
move and ≈ 63 on a 1 Hz time sweep; a **3 ms equal-gain crossfade** reads 0.3 and 0.8. **Ruled: jump is a 3 ms
equal-gain crossfade.** Its weight is §3.5's raised cosine (D-049 A4: a linear 3 ms weight read 3.6 and 7.0 at 96 and 192 kHz). The bare jump survives only as the click metric's planted must-fail control. This amends
D-007's jump line (D-016).

### 3.8 Tempo moves (Q-A2, ruled: a key, D-016)

Following a tempo ramp bends the repeats by 1 + D·BPM′/BPM (D-008). For a 1 %/s ramp that is +17 cents at
D = 1 s, +51 cents at 3 s and +1.65 st at 10 s. **`time.tempoMode`** lets each patch choose:

| `time.tempoMode` | policy (D-008's letter) | measured on the lab |
|---|---|---|
| **crossfade** | (A) crossfade to the new grid time on every tempo move | never bends; a ramp becomes a stream of crossfades (135 over 8 s at 1.25 %/s) |
| **glide** (default) | (B) glide through the repitch law, like a control move — **horde's tempo rule as written** ("re-resolved synced values glide through the parameters' own smoothers", `intake/tempo-divisions.md`) | follows a ramp within cents at 0.25 s; a 2× step at 3 s dives up to the cap |
| **follow** | (C) follow exactly while the move needs ≤ 50 cents, crossfade past it | follows ramps exactly; steps crossfade |

The policy owns a move caused by the tempo alone, and a move caused by the meter (§3.3), which is the tempo's; a move caused by a key always follows `time.change`.
A meter change (4/4 → 3/4 → 4/4 on a synced `1 bar` at 240 bpm) reads M2 0.198 under crossfade and follow and 0.340 under glide, at 44.1, 48, 96
and 192 kHz, worst of 8 probe phases, with no backstop hit (T-047). The
crossfade and follow modes amend horde's rule for the patches that choose them; horde is told so in a notice (a
ROADMAP follow-up), not asked.

**The handover (D-050 A4).** A key's move keeps following `time.change` while the tempo moves under it, and `time.tempoMode` takes over when the move is finished:

- **A key's crossfade or jump** is finished when its fade ends. If no key moved the target during the fade, whatever moved it was the tempo, and `time.tempoMode` owns that from there. A
  ramp is therefore not a chain of the key's fades (a key's jump used to start 2,667 of them over 8 s).
- **A key's repitch glide** is finished when the head is within one sample of its target. The head can arrive still moving, and it does not stop. Under **crossfade** it leaves through a
  fade (§3.5). Under **follow** it follows exactly only when its own speed, like the target's, is inside the 50-cent cap, and otherwise fades. Under **glide** the law simply carries on.
- **The limit:** a glide whose target moves away from it may not come within a sample while the ramp lasts, so `time.change`'s law stays in charge until the ramp ends (measured on a 20 s
  ramp at 48 kHz, 1/4 → 1/8: up to 2.19 ms behind, gliding). A target moving toward the head crosses it and hands over at once.

A key's move landing on a moving tempo reads under the §13 bar at 44.1, 48, 96 and 192 kHz, worst of 8 probe phases, with no backstop hit; stopping the head read up to 11.07 at 192 kHz on
120 ± 60 bpm at 1 Hz.

## 4. Routing (`route.mode`)

Line 0 and line 1, each with its own time (`offL` for line 0, `offR` for line 1):

| mode | into line 0 | into line 1 | feedback | wet L | wet R |
|---|---|---|---|---|---|
| **standard** | L | R | 0 → 0, 1 → 1 | line 0 | line 1 |
| **ping-pong** | (L+R)/2 | — | 0 → 1, 1 → 0 | line 0 | line 1 |
| **mid/side** | M = (L+R)/2 | S = (L−R)/2 | 0 → 0, 1 → 1 | M + S | M − S |

- **Ping-pong** sums the input to mono into the left line, so the first repeat is on the left and the repeats
  alternate. An input only on the right still enters (at half amplitude).
- **Mid/side** uses M = (L+R)/2, so a mono input runs the M line at the same level as standard routing does and meets the
  ceiling at the same input level. M and S never cross.
- **Switching** routing is a 20 ms equal-gain crossfade of the encode, feedback and decode matrices. The line is
  kept, so a switch into or out of mid/side re-images the ringing tail. Through the switch the loop matrix is a
  convex blend of two matrices of norm 1, so the loop bound (§5.2) holds.

### 4.1 Mono safety (B408) — Q-A4, ruled by poll (D-015)

The mono fold (L+R)/2 of each mode, stated:
- **standard**: the fold of two independent lines; equal times fold without colouring. Offsets inside the colouring
  zone comb (§3.2).
- **ping-pong**: every repeat sits on one side, so each folds with **no cross term**: ρ = ½ (−3 dB, the fold of a
  hard-panned source) exactly, on any input. That is panning by design, not cancellation: no two taps overlap
  (D-010 P5, restated in ρ's scale by D-044; the "0 dB" first written there was the 1 + r scale).
- **mid/side**: **the fold is exactly the M line's output, by construction.** Repeats that live only in S vanish in
  mono, and that is **not** a B408 defect: the S line carries only the input's own side content, which the dry path
  also loses in mono. The S-only impulse row of D-010 reads 0 and is labelled *by construction*.

**The law (D-044).** ρ = E_M / mean(E_L, E_R), M = (L+R)/2: 1 for a centred source, ½ for a hard-panned or
decorrelated one, 0 for total cancellation. **Unintended cancellation** is the output's fold losing more than the
input's. Gated per repeat generation on equal-time patches (an L/R offset is a requested widening, reported, not
gated), on **exact inputs only**: the mono impulse (ρ_in = 1) and the left and right impulses (ρ_in = ½).
**Standard and mid/side**: ρ_out ≥ ρ_in. **Ping-pong**: no cross term (ρ = ½); and where its repeats overlap
(sustained material) the fold at any whole multiple of 1/T equals (1 + g)² / (2 (1 + g²)) with the loop filter off,
so a side inverted cannot hide behind r = 0. **Seeded decorrelated noise is reported, never judged:** a finite
burst's ρ moves under the loop's filtering with no fault present by more than any independent-sample margin (the
filters shrink the effective sample count every pass; 15 of 80 seeds broke 3/(2√N), up to 0.051 below).

The B408 report (M3, T-019: `docs/stereo-report.md`, generated and gated) states, per mode, D-010's readings: ρ
broadband, per generation and per octave band, and the ⅓-octave-smoothed worst notch with its frequency.

## 5. Feedback

### 5.1 The loop

`fb.amount`, 0 – 120 %. Per line, each sample: the read (after the loop filter) is routed (§4), multiplied by the
feedback g, passed through the **ceiling**, then the **DC blocker**, and added to the line's input.

- **The ceiling acts on the returning term only** (ADR-142): identity for |x| ≤ 0.9, above that
  0.9 + 0.1·tanh((|x| − 0.9)/0.1) with the sign kept — continuous, slope 1 at the knee, never above 1.0. It never
  touches the dry path or the input. Loop gain is never divided by anything (ADR-142's trap).
- **DC blocker**, in the loop after the ceiling, corner **5 Hz** (pole R = e^(−2π·5/fs), from Hz at the current
  rate), in the **gain-normalised** form H(z) = ((1+R)/2)·(1 − z⁻¹)/(1 − R z⁻¹). *Finding:* the textbook form
  without (1+R)/2 peaks at 2/(1+R) > 1 at Nyquist, which would by itself breach the loop bound below.
- **Past unity** (g > 1) is a deliberate regime (D-005 as amended): the loop self-oscillates and parks. The bound
  is stated, not a measured figure: the returning term is at most the ceiling (1.0) times the DC blocker's L1 gain
  (1 + R < 2), so **once the input stops the line holds less than 2.0**, and while the input plays the line holds
  at most the input's peak + 2.0. Measured at 120 %, 150 ms: an impulse parks at 1.00, a 100 ms pulse at 1.36, a
  continuous ±0.9 square at 2.89 (≤ 0.9 + 2). The declared tail is then `kInfiniteTail`.

### 5.2 The loop bound (D-005 as amended)

**The filter path is bounded, not the knob:** peak |H_loop(e^jω)| ≤ 1 over the frequency grid at the current rate,
for every reachable setting. H_loop is the loop filter, the interpolation kernel (max |H| = 1, L0002), the DC
blocker and, during a switch, the equal-gain blends. So the loop gain is at most g. The planted control (M1) is a
loop shelf with gain above 1. No loop element has resonance; the loop filter is one-pole (§6).

### 5.3 The generation ratio — S-1, ruled (D-017)

D-000 Q4's oracle row says the generation ratio equals the feedback **exactly**, filters bypassed. D-005's DC
blocker is always in the loop, so it cannot be exact. Measured (48 kHz, 100 ms, g = 0.5, filters off): repeats land
on their samples exactly; generation 2 is g·(1+R)/2 = 0.499836 of generation 1 (the blocker's impulse gain); later
generations also carry the blocker's small negative tail from earlier passes, an error of order (1−R)·R^D,
3 × 10⁻⁵ relative at 100 ms and about 5 × 10⁻⁴ at 10 ms. **Ruled: the ratio is g within 10⁻³**, and generation 2
is g·(1+R)/2 exactly; D-005 stands. Rejected: a 1 Hz corner (five times smaller error, still inexact, slower DC
recovery); switching the blocker out while the ceiling is idle (exact, but a switched loop element).

## 6. Filters

Three positions, each a **low cut** and a **high cut** behind one on/off switch:

| position | where | slope | low cut | high cut | default |
|---|---|---|---|---|---|
| input (`filt.in.*`) | on what enters the line (not the dry) | 12 dB/oct, Butterworth | 20 – 2000 Hz | 0.5 – 20 kHz | off |
| loop (`filt.loop.*`) | after the read, inside the loop | 6 dB/oct, one-pole | 20 – 2000 Hz | 0.5 – 20 kHz | **on**, 60 Hz / 9 kHz |
| output (`filt.out.*`) | on the decoded wet | 12 dB/oct, Butterworth | 20 – 2000 Hz | 0.5 – 20 kHz | off |

- **True bypass** (ADR-142): a filter that is off and settled is **not computed** and its state is cleared, so the
  output is bit-identical to a module without it, whatever its cutoffs (tested, with an "open but on" plant).
- **Switching** on or off is a 20 ms equal-gain blend of the filtered and unfiltered signal; a filter switched on
  starts from cleared state. Both paths have |H| ≤ 1, so the blend does too.
- **Cutoffs** glide in log-frequency with a 10 ms time constant, coefficients computed at the current rate (TPT
  forms), clamped to 10 Hz … 0.45·fs. No filter has resonance in 1.0 (Butterworth Q = 0.707; one-pole), so none
  peaks above 1. In the loop the one-pole compounds per repeat.

## 7. Line modulation (`mod.*`)

A modulation offset is added to every read head of a line (both heads mid-crossfade): D_read = D + offset.
- `mod.depthMs` 0 – 20 ms (0 = off: the read is exactly D). `mod.rateHz` 0.05 – 10 Hz.
- `mod.shape`: **sine**, or **drift** — a Catmull-Rom curve through seeded random points in [−1, 1], one point per
  period, **clamped to [−1, 1]** (Catmull-Rom overshoots to 1.25, which would read past the line's 20 ms margin).
  Drift is the only randomness in Echo: two mulberry32 streams, derived from `mod.seed` alone.
- `mod.spread` 0 – 100 %: the right line's sine is phase-shifted by up to 90°; its drift is blended toward an
  independent stream.
- **Depth limits.** The depth is limited so the curve's own slope moves the read speed by at most ±25 %
  (A ≤ 0.25 / max|dm/dt|: 2πf for the sine, 3.5f for drift; at 10 Hz the sine's depth is at most 4 ms), and so the
  read stays 3 samples clear of the write head (A ≤ D − 3 samples).
- **The offset is slew-limited to ±0.25 samples a sample, and its slope to one unit of speed per 0.1 ms** (D-049 A8: it changes
  by at most a = 1/(0.1 ms · fs) a sample). Rate glides, depth and spread ramps, a shape switch, a seed change, or a depth limit
  lifting when a short time moves to a long one can therefore never move the read faster than ±25 %: this is what makes the speed
  bound of §3.6 hold by construction. (Revision 1 relied on ramp lengths alone; the critic found four ways around them.) The slope bound
  is what keeps the speed from stepping: a clamp on the offset's size alone stops it dead on its target, a step of up to 0.25 in one
  sample that reads in proportion to the sample rate (M2 2.28 at 96 kHz and 4.55 at 192 after a retarget of a 20 → 2 ms glide
  under 20 ms of modulation at 1.25 Hz, both laws). The offset **lands on its target by braking**, like the tape law's catch-up (§3.6):
  its speed follows the curve's own slope plus the largest closing speed from which the bound can still stop it, so on the curve it IS
  the curve, with no lag. **It leaves a bound from rest**: when the read floor stops it, its slope is zero and the bound applies again
  from there.
- **During a fade the offset answers to the sounding head.** The read floor and ceiling clamp the offset by the **outgoing** head alone,
  the one still sounding; the **incoming head rides the 3-sample floor** (held there, not counted as a floor read) while the offset
  retreats, and while the offset is under the incoming head's floor it aims at that floor, braking, so the head leaves the floor at about
  zero slope. When the fade ends, the offset lands at the floor bound in one sample (it can move hundreds of samples), and the incoming read stays
  continuous because it was already riding the floor. Clamping by both heads moved the offset by up to its whole size in one sample when a fade to a short time began (a 5 ms sine
  at 1 Hz, a 100 → 2 ms crossfade at the trough, 48 kHz: a 147-sample jump, speed −146, M2 33.9), under the head that sounded it.
- **Smoothing**: depth and spread ramp over 250 ms; a shape switch blends the two shapes' values over 250 ms; the
  rate glides in log-frequency (100 ms).
- **Seed change** is a declared **seeded jump** (contract §12.2): the new streams start from the value being
  output, so the modulation does not step; only its slope changes. Only a **changed** value reseeds: a host or morph
  re-sending the same seed changes nothing (D-026).
- **A load** restarts the modulation from the patch's `mod.seed` at phase 0, so a loaded preset's drift is derived from
  its seed alone whatever played before; the old repeats have faded by then, so nothing audible steps (D-026).
- **At rest** the phase and the drift hold, and the offset rests ON the curve they define, so a wake plays at the
  modulation's own speed rather than slewing in from 0.
- The modulated read is a snapshot for the visualiser (D-011).

## 8. Mix and I/O gain

- **`io.inGain`, `io.outGain`**: horde's standard exactly (B435, RS-4.6): dB −24 … +24, law 48·(v − ½), exactly unity
  at 0 dB, a 20 ms ramp linear in amplitude, opening at the saved gain, Device class (never in a preset, untouched by
  a load), meter taps with clip latches after each (§16.1). Echo owns them (the slot adds none).
- **`mix`** 0 – 100 %, **equal-power**: dry = cos(πm/2), wet = sin(πm/2), ramped over 20 ms. Mix 0 is exactly the dry
  signal; mix 100 % is exactly the wet (no cos(π/2) leak).

## 9. The parameter manifest and switch declarations

Authoritative: [`params.json`](params.json) (29 keys). Morph classes use the local enum mapped one to one onto
OQ #33 (RS-2.2): **continuous** = `continuous` + `morphs`; **jump** (flip) = `stepped` + `morphs`; **device** =
`excluded`. Rate class is FOUNDATIONS' `ReadCadence`: every key is `kContinuous`. Every key has a display name and
a normalised law (ADR-203): `lin`, `log` (geometric between min and max), `io` (B435), `step`.

| key | name | unit | range | default | class | law | smoothing / switch |
|---|---|---|---|---|---|---|---|
| `io.inGain` | Input Gain | dB | −24 … 24 | 0 | device | io | 20 ms amplitude ramp |
| `io.outGain` | Output Gain | dB | −24 … 24 | 0 | device | io | 20 ms amplitude ramp |
| `mix` | Mix | % | 0 … 100 | 30 | continuous | lin | 20 ms ramp |
| `time.mode` | Time Mode | sec / hz / sync | — | sync | flip | step | moves the time when it changes it (below) |
| `time.ms` | Time | ms | 1 … 12000 | 375 | continuous | log | moves the time (§3.5) |
| `time.div` | Division | 22 names | 1/32 … 4 bars (§3.1) | 1/4 | flip | step | moves the time (below) |
| `time.offL` | Left Offset | % | −50 … 50 | 0 | continuous | lin | moves the time (§3.5) |
| `time.offR` | Right Offset | % | −50 … 50 | 0 | continuous | lin | moves the time (§3.5) |
| `time.change` | Time Change | repitch / crossfade / jump | — | repitch | flip | step | deferred |
| `time.law` | Repitch Law | tape / exponential | — | tape | flip | step | deferred |
| `time.tempoMode` | Tempo Follow | crossfade / glide / follow | — | glide | flip | step | deferred |
| `time.glide` | Glide | s | 0.01 … 5 | 0.3 | continuous | log | the law's time constant |
| `time.xfadeMs` | Crossfade | ms | 2 … 500 | 60 | continuous | log | latched per fade |
| `fb.amount` | Feedback | % | 0 … 120 | 35 | continuous | lin | 20 ms ramp |
| `route.mode` | Routing | standard / pingpong / midside | — | standard | flip | step | equal-gain crossfade, 20 ms (displayed Standard, Ping-Pong, Mid/Side) |
| `filt.in.on` | Input Filter | off / on | — | off | flip | step | equal-gain crossfade, 20 ms |
| `filt.in.hpHz` | Input Low Cut | Hz | 20 … 2000 | 20 | continuous | log | 10 ms log glide |
| `filt.in.lpHz` | Input High Cut | Hz | 500 … 20000 | 20000 | continuous | log | 10 ms log glide |
| `filt.loop.on` | Loop Filter | off / on | — | on | flip | step | equal-gain crossfade, 20 ms |
| `filt.loop.hpHz` | Loop Low Cut | Hz | 20 … 2000 | 60 | continuous | log | 10 ms log glide |
| `filt.loop.lpHz` | Loop High Cut | Hz | 500 … 20000 | 9000 | continuous | log | 10 ms log glide |
| `filt.out.on` | Output Filter | off / on | — | off | flip | step | equal-gain crossfade, 20 ms |
| `filt.out.hpHz` | Output Low Cut | Hz | 20 … 2000 | 20 | continuous | log | 10 ms log glide |
| `filt.out.lpHz` | Output High Cut | Hz | 500 … 20000 | 20000 | continuous | log | 10 ms log glide |
| `mod.depthMs` | Mod Depth | ms | 0 … 20 | 0 | continuous | lin | 250 ms ramp (§7) |
| `mod.rateHz` | Mod Rate | Hz | 0.05 … 10 | 0.6 | continuous | log | 100 ms log glide |
| `mod.shape` | Mod Shape | sine / drift | — | sine | flip | step | seeded jump of the offset (below) |
| `mod.spread` | Mod Spread | % | 0 … 100 | 0 | continuous | lin | 250 ms ramp (§7) |
| `mod.seed` | Mod Seed | integer | 0 … 65535 | 1 | flip | step | seeded jump (§7) |

**Hide conditions (GUI-21; D-053 ruling 4).** A key that cannot act in some state carries `shownWhen` in `params.json`: a list of alternatives, each an
object naming stepped keys and the labels under which it holds; the face draws the key when any alternative holds, an alternative holds when all its
entries hold, and a key without the field is always drawn. A condition names stepped keys' labels only, never a continuous value. Thirteen keys carry one
(`time.ms`, `time.div`, `time.tempoMode`, `time.law`, `time.glide`, `time.xfadeMs`, the six filter cuts, `mod.seed`); `time.ms` and `time.div` carry the
partition of `time.mode` that the keyed fixed row (§16.4) carries. The core suite proves each against the engine: with it false, moving the key leaves a
render bit-identical; with it true, moving the key changes the render. `time.xfadeMs` is drawn under repitch too, since a repitch move past the 3 s fallback
(§3.6) crossfades by it, and in every sync tempo mode (§3.8). The face (`docs/face.md`) states each condition in words, and `check_manifest.py` holds it equal.
**Hidden means a new move ignores the key** (D-053 A1, A2): a key is hidden when no move that STARTS in that state is affected by it. Three moves already under
way still finish with a hidden key's value, each until a stated end. A repitch or tempo-owned glide in flight reads `time.glide` live (§3.6, §3.8; `time.law` is
latched per move and does not act) until the head comes to a stop. The head usually stops a little short of its target, after some 25 - 30 glide time
constants (tape about 1e-6 samples short, exponential about 1e-8; some 8 s at the default 0.3 s, up to about 2.5 minutes at 5 s). The law still reads `time.glide`
once stopped (the engine's own rest, §10, lands every head exactly and ends the window). Under the exponential law a hidden Glide set faster later moves the head again, by under 1e-7 samples, at any time, which no one can hear. Set slower, it
changes nothing. The tape head ignores both. A queued fade reads `time.xfadeMs` when it STARTS, not when its move arrived (§3.5), so that window ends when the fade
starts. A filter's cuts act through its 20 ms off-blend (§6). The suite measures both sides of each, on both repitch laws and in Sec and Sync: moved in flight, the
render differs; moved after the move has finished (a measured rest, the fade's start, the blend's end), it is bit-identical, except the exponential head with Glide
set faster, which differs by under 1e-6 in the output.

**Switch declarations, in A11's vocabulary as amended** (§12.1: an equal-gain crossfade of a stated length, or
`gate`; §12.2: a seeded jump — the state that starts running is seeded from the value being applied, so the value
does not step and only its slope changes; it needs a reported click reading and a planted unseeded-jump control).
**Nine keys declare the §12.7 `switch` object** (ADR-309: `method`, `length_s` in seconds, `law`; `params.json`; D-050 A5 rulings 3, 8):
- **`route.mode`, `filt.in.on`, `filt.loop.on`, `filt.out.on`: `{"method": "crossfade", "length_s": 0.02, "law": "equal-gain"}`** — an equal-gain crossfade, 20 ms.
- **`time.change`, `time.law`, `time.tempoMode`: `{"method": "silent", "length_s": 0}`** — deferred: no signal-path state switches at the flip; it applies from the next time move (§3.5).
- **`mod.shape`: `{"method": "seeded-jump", "length_s": 0.25}`** — a seeded jump of the modulation offset (a 250 ms value blend, slew-limited), with a planted unseeded reseed as the control.
- **`mod.seed`: `{"method": "seeded-jump", "length_s": 0}`** — the seed's change is instant (§7); only the offset's slope is bounded, by its slew limit.

**`time.mode` and `time.div` declare §12.13's `by-key` object** (horde ADR-420, on Echo's `echo-005`; D-054): they move the read head by the
active time-change mode, so `time.change` chooses the method:
`{"method": "by-key", "of": "time.change", "map": {"repitch": {"method": "seeded-jump", "length_s": 0}, "crossfade": {"method": "crossfade", "length_of": "time.xfadeMs", "law": "equal-gain"}, "jump": {"method": "crossfade", "length_s": 0.003, "law": "equal-gain"}}}`.
**repitch = a seeded jump of the read position** (the position is continuous; only its slope changes, within the cap); **crossfade = equal-gain,
`time.xfadeMs`** (`length_of` names the key whose value is the length, in its own unit, ms); **jump = equal-gain, 3 ms**. The planted bare jump is
the unseeded control. **A flip of `time.mode` between sec and hz moves nothing**, because both read one `time.ms` and no signal-path state
switches; the form has no way to say that one pair of labels is silent, so this sentence says it. `tools/check_manifest.py` reads both object
forms and refuses a broken one, each refusal with its own planted manifest: horde's two (a `map` missing a label of its `of` key; an `of` that is
not a stepped key), and Echo's own (a `length_of` naming no key, or not a length; both `length_s` and `length_of`; a label the `of` key lacks; a
`by-key` chosen by its own key or nested in another; a field the form does not name). Prose is no longer admitted for any key.

**Display names.** `route.mode` also carries `display`, `["Standard", "Ping-Pong", "Mid/Side"]`, parallel to its labels, for horde's three buttons
(D-050 A5 ruling 4). The saved labels stay `standard`, `pingpong`, `midside`.

Keys freeze at the first release (B428). The defaults of `time.law` (tape) and `time.tempoMode` (glide: horde's
rule as written) were ratified with the spec (D-017).

## 10. Declarations, rest and load

| declaration | value |
|---|---|
| `latency()` | **0** samples. Nothing is buffered ahead. |
| `min_block` | **1**. Any block size 1 … 4096; parameters ramp per sample (A3; tempo, §3.3). |
| `channels()` | **2** in, 2 out (RS-2.8). |
| `tail()` | feedback g < 1: **(n + 2)·T_max + 0.25 s**, with n = ⌈(−120 dB − 6.03 dB) / (20·log₁₀ g)⌉ and T_max the longer resolved time plus the modulation depth plus the read kernel's 4 samples (g = 0: n = 0; D-019). **g ≥ 1: `kInfiniteTail`.** `may_change` = true. |
| `changes_image`, `changes_level` | both **true** (ping-pong and mid/side move the image; the wet adds level) (RS-2.4). |
| `LoadDecl` | **crossfade out, 20 ms** (below). |
| `morphPosition` | not declared (RS-4.10 is optional; Echo has no costly per-corner design). |
| `noteContext` | not declared (RS-4.11 is optional; Echo has no use for notes; §16.6). |
| `TailDecl` | the tail above in whole samples, rounded up; **saturates to `kInfiniteTail`** at or past 2³² − 1 (§16.5). |

**Why that tail.** After the input stops, one pass drains what the input wrote. After that the returning term is at
most the ceiling times the DC blocker's L1 gain (< 2, the +6 dB) and falls by g per pass (|H_loop| ≤ 1), so n
passes bring every write below −120 dBFS; one more pass is the gate's window; 0.25 s covers the filters and the DC
blocker settling.

**The tail gate and rest (A5, RS-7.3–7.6, A16 as amended).** When the input has been silent for a whole read span
and every line write **and every wet sample (after the loop and output filters; D-018)** in that span is below −120 dBFS — **or** when the declared tail has elapsed on the **tail clock** (D-019: it counts silent samples since the input stopped, the loop was last held at g ≥ 1, or the declared tail last changed, whichever is latest, and it restarts while any head still glides or crossfades,
D-025, because the tail is built from the target times and a shortening glide still sounds the old, longer time), since the input
went silent, whichever comes first — Echo clears its lines, filter states and DC state and is **at rest**. So the
output is exact zero at the end of the declared tail **by construction**, never as an estimate. At rest:
- the output is exact zero (silence in, silence out);
- every time-varying state holds: the modulation phase and drift, the tempo interpolation, the read heads;
- every parameter lands at its target with no ramp, the tempo lands on the host's value, and the heads land on the
  resolved times.

The first non-zero input sample wakes it. **Sleep** (RS-7.6): the declared tail is "the time until the instance is
at rest" (§12.1's reading). horde may stop calling an instance at rest; because rest holds everything that would
otherwise drift, an instance that slept and its never-slept twin are bit-identical from the wake on, with
parameters changed during sleep at their targets (A16's judge; the lab gate tests it with a planted modulation
that keeps running at rest). A held loop (g ≥ 1) never rests.

**Load (RS-6.7, ruled D-016, D-020).** A preset or state load lands every patch value with no ramp-in, at the load's block boundary (the dry path follows a new mix at once); **the old repeats fade out under their OLD routing, filters, feedback and wet level**, and a second load during the fade lands its values but never restarts the fade. **Device keys are
not part of a patch and are left alone**, a gain ramp in flight included (RS-4.5; B435 test 4). The old audio **fades out over 20 ms and ends**:
the lines and loop state are cleared and the heads land on the new times — never a glide (ADR-142). Whether the old
tail keeps ringing is horde's spill-over setting (a second instance, RS-6.3/6.5/6.13), never Echo's. (Input that
arrives during the 20 ms fade is lost from the line; the dry path is untouched.)

**Non-finite (RS-7.9, A9).** Input NaN/±Inf is replaced by 0, each repair counted and latched. A non-finite value
anywhere in the loop or at the output clears **all** loop state — lines, filters, DC — and is counted; zeroing one
sample would leave the poison in a filter's state.

## 11. Memory (1.0 bar MUST, RS-2.6)

All allocated at `prepare`, for the host rate (ADR-237). Lines: 2 × (⌈12.02 s × fs⌉ + 8) samples × 4 B (float32
storage; the loop state is double):

| rate | 44.1 kHz | 48 kHz | 96 kHz | 192 kHz |
|---|---|---|---|---|
| lines | 4.04 MiB | 4.40 MiB | 8.80 MiB | **17.61 MiB** |

(The manifest's 17.58 MiB is the bare 12 s; the 20 ms modulation margin adds 0.03 MiB. The drift clamp, §7, keeps
every read inside it.) **The tape law's position history**: one double per sample per line would be 35.2 MiB at
192 kHz, so the C++ keeps it at control rate (one value per 32 samples, interpolated: 1.1 MiB at 192 kHz) — a design
target, measured at M1 with the rest of the per-instance figure. **State size**: 29 keys, well inside the 4 KiB
budget per corner (RS-6.12, horde ADR-401).

## 12. Macros

Echo offers **none** (D-050; RS-5.1: a module "may"). Every preset's slots are empty, and what a preset holds is §16.3.
What the DAW sees by default is the fixed row, §16.4.

## 13. Constants

| constant | value | where |
|---|---|---|
| maximum delay | 12 s per line | §3.4 |
| minimum delay | 1 ms; the read never closer than 3 samples to the write | §3.4, §7 |
| ceiling | knee 0.9, asymptote 1.0 | §5.1 |
| DC blocker | 5 Hz, gain-normalised | §5.1 |
| repitch cap | 12 st both directions | §3.6 |
| read speed | s ∈ [0.25, 4] (hard); [0.25, 2.25] by construction (the head's [0.5, 2] and the offset's ±0.25) | §3.6 |
| repitch fallback | 3 s at the cap's rate | §3.6 |
| jump | 3 ms equal-gain crossfade | §3.7 |
| tempo follow cap | 50 cents | §3.8 |
| modulation | slope ±25 % of speed; offset slew ±0.25 sample/sample, its slope ≤ 1 unit of speed per 0.1 ms; drift clamped to [−1, 1] | §7 |
| ramps | 20 ms (gains, mix, feedback, routing and filter switches, load fade-out); 250 ms (modulation depth, spread, shape) | §4–10 |
| cutoff glide | 10 ms, log-frequency | §6 |
| tail gate | −120 dBFS; margin 0.25 s | §10 |
| crossfade queue | latest target wins | §3.5 |
| kernel | 4-point FIR (cubic Hermite in the lab; Hermite vs Lagrange left open by D-004, both in the lab) | D-004 |

## 14. Rulings and open items

| id | question | state |
|---|---|---|
| Q-A1 | the repitch law | **ruled** 2026-10-20 after a bench: tape and exponential both ship, as `time.law` (D-016) |
| Q-A2 | tempo moves | **ruled** 2026-10-20: (D), the `time.tempoMode` key (D-016) |
| Q-A5 | what "jump" means (raised by revision 1) | **ruled** 2026-10-20: a 3 ms crossfade (D-016) |
| load | what a load does to ringing repeats (raised by the critic) | **ruled** 2026-10-20: they end; spill-over is horde's (D-016) |
| Q-A4 | mid/side and B408 | **ruled** 2026-10-20: by construction (D-015) |
| B408 law | ping-pong's scale, the noise gate, the colouring flag (found by T-019 and its critic) | **ruled** 2026-10-27: ρ = ½ exact for ping-pong; exact impulses gated, noise reported; the flag stereo only, a convention (D-044) |
| offsets | L/R offset model | **ruled** 2026-10-20: % of base (D-015) |
| S-1 | the generation ratio against the DC blocker (§5.3) | **ruled** 2026-10-20: g within 10⁻³ (D-017) |
| defaults | `time.law` = tape, `time.tempoMode` = glide | **ruled** 2026-10-20 (D-017) |

**For horde (follow-ups, not blockers):** (1) a notice that two tempo modes amend the "glide through smoothers"
rule for the patches that choose them (§3.8); (2) the question whether a mode-dependent switch declaration is
admissible (§9); (3) the probe finding below, which applies to A11's pinned 1 kHz probe: every jump between
integer-millisecond times, and between 120-bpm divisions down to 1/16, is a whole number of 1 kHz cycles, so that
probe reads such jumps as clean and would under-report Echo's time-flip clicks.

## 15. The lab and the oracles

- The lab (`lab/echo-lab.html`) implements this spec, plus the unpicked candidates as lab-only references. Its
  smoke (`tools/lab_smoke.mjs`, in `./verify fast`, ~7 s) proves, each detector first proven on a planted fault:
  no clock and no `Math.random` in the engine (static and at run time); the lab's manifest, switch declarations
  included, equals `params.json`; two instances driven side by side each equal a solo render, and `reset()` from
  mid-ramp equals a fresh instance; silence gives exact silence in every routing and time-change mode at 120 %;
  the tail is exact zero from the declared tail on; the output stays finite under NaN/Inf at the input and in the
  loop state, every repair counted; the read speed stays in bounds with zero reverse reads, zero overruns and zero
  backstop hits across every law, move and modulation extreme; repeats land on their sample with the §5.3 ratio;
  synced time lands on the host tempo from the first block; settled-off filters are bit-identical bypasses; the dry
  path is untouched at mix 0 and absent at mix 100; the I/O gain law and ramp; routing and filter switches are
  click-free and the crossfade is equal-gain; deferred flips change nothing; the seed switch is seeded; a load ends
  the old repeats and leaves Device keys alone; mid/side folds to its M line; past unity the loop parks within its
  bound; the click reading separates the 3 ms jump from a bare one; a slept instance equals its twin.
- **Finding on D-009's M2**: M2 reads ≤ 1 for smooth speed changes, but a **speed kink** (a slew law's corners, a log
  one-pole's onset) reads a few (4.1 at 48 kHz on the 431.7 Hz probe; the exponential law is bounded since D-049 A1,
  §3.6, and its onsets read under 1.0 at the rates gated), and a bare jump reads tens. M2 ranks clicks
  above kinks above smooth glides; its floor on a steady sine at s_max = 2 is 0.25. It is a measurement; no
  perceptual threshold is claimed (D-009).
- **Finding on probes**: a 440 Hz probe is blind to a 0.5 → 0.25 s jump (exactly 110 cycles, the same phase). Click
  probes must be incommensurate with the test times; the lab uses 431.7 Hz.
- **Finding on vacuous checks**: once Echo rests, a check driven by an impulse into silence can pass because nothing
  is running. The lab's speed checks are fed a constant non-zero input and require that the gate never fired.
- M1's C++ invariant suite tests this spec directly (ROADMAP M1); the lab is never its reference.

## 16. Rack admission additions (revision 3, D-035)

Ruled by poll 2026-10-23 (T-011), against horde's contract as re-pinned at `d34cd13` (D-034).

### 16.1 Meter taps (RS-4.6, RS-4.7; A6)

- **Two taps.** *Input*: right after `io.inGain`, before every path and detector. *Output*: right after
  `io.outGain`, after every path and the tail.
- **Each tap publishes, once per block:** the block's peak |x| over both channels' samples, and a **clip latch**.
- **The latch sets on a sample with |x| > 1.0** (over 0 dBFS; a sample at exactly 1.0 is full scale, not a clip) and
  **holds until horde clears it.**
- Publishing allocates nothing and takes no lock: the GUI reads published values, never working buffers (contract
  §8, RC-8). Non-finite input is repaired and counted by the guard (§10), separately; the input tap reads the
  repaired sample.
- Peaks and latches are **live state**: never saved (A20).

### 16.2 Saved state (RS-6.10 – 6.12; A17 – A20)

```
echo-state 1
mix 30
time.mode sync
time.ms 375
time.div 1/4
...
mod.seed 1
[device]
io.inGain 0
io.outGain 0
```

- **Text.** The first line is the version, `echo-state 1`. Then one `key value` per line, every patch key in
  manifest order (`params.json`), then a `[device]` line and the Device keys (`io.inGain`, `io.outGain`), saved once
  per instance, outside every corner (RS-4.5).
- **Values by name:** stepped keys with labels (`time.mode`, `time.div`, `time.change`, `time.law`,
  `time.tempoMode`, `route.mode`, `filt.*.on`, `mod.shape`) are written by label, divisions by RC-7.4's names (§3.1; no alias is
  accepted). A division name may hold spaces (`time.div 1 bar T`), so **a line is the key, one space, and the rest of the line as
  the value**: a label matches whole, and a number is held to its strict grammar, so a stray space is still refused; `mod.seed` as a decimal integer.
- **Each value at its target**, never mid-ramp, so a state saved during a ramp, a ringing tail or a latched clip
  equals one saved at rest with the same parameters (A20).
- **Floats: the shortest decimal that reads back exactly**, proven by reading it back as it is written; never
  `%.6g` (RS-6.11). Save → load → save is byte-identical. This holds for `time.ms` at the values a Hz reading produces
  (§3.1): a saved Time reads back bit for bit.
- **At most 4 KiB** (4096 bytes, the whole text as Echo writes it; horde ADR-401 moved RS-6.12's 2 KiB). A larger text is **refused before anything is allocated** (A19).
- **Loading is all or nothing:** an unknown, missing, duplicated or out-of-range key, a label that is not the key's
  label (a retired division name included), or a different version refuses the whole text and changes nothing. Out of range is refused, never clamped.
- Nothing outside the saved state and `reset()` shapes the sound (A17): the 29 keys are the whole patch.

### 16.3 Module presets (SPEC-MODULE-MACROS §4; RS-5.1 – 5.6; D-050)

- **Format:** SPEC-MODULE-MACROS §4's `ModulePreset`, per preset: `id`, `label`, `description`, `internal_defaults` (every patch key, by
  name as in §16.2) and `slots`, which is **always `[]`**. The file names the module once, at its top (`module: echo`), with its `schema` and
  `module_version`; whether horde's reader takes that as it is, or wants `module` per preset, is asked in `echo-004` (D-050 A1). **No Device key** appears in a preset. The file carries no
  `macroLaw`: horde reads an absent one as `set`, and it means nothing with no slots.
- **Echo offers no macros** (D-050; RS-5.1: a module "may" offer macros, as modules with deep internals are expected
  to, and factory presets stay required). The bank is plain values, an init plus seven (`presets/echo-factory.json`,
  generated from `echo/presets.h`). The file keeps `slots: []`; whether horde's reader needs it is asked in `echo-004`.
- **A preset whose `slots` is not empty is refused**, with a message naming the preset. So is a `macroLaw` or any
  other field the writer does not produce, and a Device key, an unknown or missing key, or a value out of range.

### 16.4 Fixed controls (RS-5.8)

Echo declares **four**, in this order (also `params.json` → `fixedControls`; `core/include/echo/params.h` `kFixedControls` mirrors it and
`check_manifest.py` holds the two equal):

| k | label | key |
|---|---|---|
| 1 | Time | **keyed on `time.mode`:** `time.ms` in `sec` and `hz`, `time.div` in `sync` |
| 2 | Feedback | `fb.amount` |
| 3 | Mix | `mix` |
| 4 | Type | `route.mode` |

The Time entry is `{"k": 1, "label": "Time", "keyBy": {"key": "time.mode", "map": {"sec": "time.ms", "hz": "time.ms", "sync": "time.div"}}}`
(D-050 ruling 5; horde ADR-399 accepted the shape for its face, answer `response-fixed-row-modes` seq 3; D-050 A5, T-045). With `keyBy` an
entry has no plain `key`; at most one entry is keyed and its map names at most two keys (horde's proposed refusals, which
`check_manifest.py` enforces, each with a planted control).

- **On horde's face there is one Time control.** It shows the key `time.mode` names now, with that key's own law and unit: `time.ms` on its
  log law (read as Hz = 1000 / ms in `hz`), or `time.div` as its divisions. The triplet and dotted toggles are face gestures (D-050
  ruling 4; A5 ruling 5): no saved keys, and a DAW lane spans all 22 rows.
- **In the DAW there are two lanes** (D-050 A5 ruling 1, the refusal of D-050 ruling 5's single id, which the human accepted): `FX<n> Fixed 1` always
  carries `time.ms`, and the slot's second id (horde's proposed `FX<n> Fixed Alt`) always carries `time.div`, in every mode, on its step
  law (v = index / 21). A lane never changes meaning across a mode flip. The cost, as horde states it: in `sync` the Fixed 1 lane writes `time.ms`,
  which Echo stores and does not read, and in `sec` and `hz` the second lane writes `time.div` the same way.
- **The face hides what cannot act (GUI-21).** A key whose hide condition is false is not drawn; the conditions are `shownWhen` in `params.json` (§9), proved against the engine, and `docs/face.md` places every key (D-053).
- **Morph is per key:** `time.mode` flips at its threshold, `time.ms` blends, `time.div` flips (RS-4.3).
- **Type is `route.mode`, a stepped key drawn by horde as three buttons** (its widget rule, ADR-319 item 5). Its display names are
  **Standard, Ping-Pong, Mid/Side** (`params.json` `display`, parallel to the labels); the saved labels stay `standard`, `pingpong`,
  `midside`. horde maps its lane by v = index / 2 (0, 0.5, 1), so the three labels keep their order (a new label would shift every recorded lane).
- A fixed control is an ordinary parameter: saved in the state (§16.2), present in every preset, and in A12's round trip, which includes the keyed
  row: a Time lane written to the key the row names, across a `time.mode` flip, loses neither `time.ms` nor `time.div`.
- Both of `echo-005`'s asks are ruled (horde ADR-420, contract §12.13; D-054): the meter arrives beside bpm, so a bar row on the second lane is
  the time signature's bar (§3.1), and `time.mode` and `time.div` declare the `by-key` switch (§9).

### 16.5 The tail declaration's mapping

FOUNDATIONS' `TailDecl` counts samples in 32 bits. Echo's tail (§10) is rounded up to whole samples at the current
rate; a tail **at or past 2³² − 1 samples** (6.2 h at 192 kHz, reachable at feedback just under unity) **declares
`kInfiniteTail`**. It never under-declares, and the gate still brings Echo to rest at exact zero.

### 16.6 Not declared

`noteContext` (RS-4.11; A22 not applicable) and `morphPosition` (RS-4.10).

### 16.7 Actions (RS-4.12; A23)

Echo declares **one action** (also `params.json` → `actions`):

| key | label | what it does |
|---|---|---|
| `clear` | Clear | ends the repeats |

- **Fired at its sample offset** in the per-block context, before `process`. From that sample the old repeats **fade
  out over 20 ms under the current settings and end**: the lines and loop state are cleared, exactly as a load ends
  them (§10, D-020), but **no value lands** and the heads stay where they are. The dry path is untouched; input that
  arrives during the fade is lost from the line. **Clarified 2026-10-23 by poll (D-040):** "the heads stay where they
  are" means they are not landed: they **keep moving exactly as without the Clear** (a glide continues, a move keeps
  its mode), never frozen for the fade as a load's are. "Under the current settings" means the **live** mix: the
  fading wet follows a mix ramp, where a load's fade keeps the old wet level.
- **A performance event:** not a host parameter, never automated, no history node; the saved state and the patch are
  unchanged (ADR-267 A1). Only runtime state changes.
- A second Clear, or a load, during the fade lands nothing new on the fade: it never restarts it (as D-020). A Clear
  at rest does nothing.
- **Deterministic:** the same actions at the same offsets give the same output; no action, the output is unchanged
  (A23's judge). The must-fail control: a shim that applies the action at the block's start instead of its offset.
- Until FOUNDATIONS rules the action entry, Echo's local shim carries it (contract §12.6, the ABI map).
