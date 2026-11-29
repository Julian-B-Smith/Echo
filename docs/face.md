# Echo — the face and the expanded view

Echo specifies its screen; horde's FX screens workshop draws it in house style (module 1.0 bar row 16,
B336/B531, D-028). **The GUI review is horde's.** This is the spec the drawing starts from, not a drawing.
It follows D-053 (ruling 3: the six-key face; ruling 4: the hide conditions are data).

- **Names, units, ranges, defaults, laws, hide conditions:** `spec/params.json` is the one source (SPEC §9). This file
  never restates a range, default or law; it says which key sits where, in what order, as what control, and
  when the face draws it. A key named here that is not in `params.json`, a `params.json` key missing here, a name,
  unit or hide condition that differs, or a face that is not the six keys in order, fails `./verify`
  (`tools/check_manifest.py`, each refusal with its own planted fault).
- **Keyboard:** every one of the 29 keys is reachable from the keyboard, in the keyboard order below
  (1 … 29, each number once): the face first, left to right, then the expanded view, top to bottom.
  **Clear** is not a key (below) and has no number; the keyboard reaches it after Type (6) and before the expanded
  view (7).
- **What the DAW sees:** horde shows the DAW the fixed row (SPEC §16.4), not these controls. Exposing more keys is
  horde's later choice, never Echo's (ADR-203). Echo offers no macros (D-050).
- **The laws (ADR-203):** every key has a display name and a normalised law that maps [0, 1] onto its range and back;
  the four laws (`lin`, `log`, `io`, `step`, with a stepped key's value v = index / (n − 1)) are `echo::toNorm` /
  `echo::fromNorm` in `core/include/echo/params.h`, checked by `paramLaws` in the core suite. Nothing on the audio thread
  calls them. The law of each key is the `law` field of `params.json`.

## The face

Six keys, left to right, then Clear: the one Time place with its mode, then Feedback, Mix and Type (horde's
fixed row, `fixedControls` in `params.json`: Time, Feedback, Mix, Type), and the Clear button.

**Time Mode** is a three-way selector (Sec, Hz, Sync). **Time** is one place on the face, shared by two keys that keep
their own keyboard numbers: it shows `time.ms` in Sec and Hz and `time.div` in Sync, as the keyed fixed-row entry says
(SPEC §16.4). In Hz the same `time.ms` reads as a frequency: SPEC §3.1, "Sec and hz are two readings of one stored
`time.ms`: 1 s is 1 Hz, 500 ms is 2 Hz, 12 s is 0.083 Hz" (Hz = 1000 / ms). Flipping Sec and Hz moves no time (SPEC §3.5).

**The dot and triplet gestures** are two toggles on the Time place, **in Sync only** (SPEC §3.1). They add steps to the Time knob
(D-050 ruling 4): with both off the knob steps through the straight RC-7.4 values only; Dots adds the dotted values and
Triplets the triplets, in time order, so both on is all 22. They are face gestures, not keys: they save nothing and change no
sound (D-050 ruling 4, A5 ruling 5), and a DAW lane on the second fixed id still spans all 22 rows (D-050 A5).

**Type** is `route.mode`, drawn as three buttons by its `display` names (`params.json`); the face labels it Type and the
saved labels stay as they are.

| keyboard | key | name | unit | control | shown when |
|---|---|---|---|---|---|
| 1 | `time.mode` | Time Mode | — | selector: Sec, Hz, Sync | always |
| 2 | `time.ms` | Time | ms | the Time knob, one place with `time.div`; in Hz it reads as a frequency | time.mode is sec or hz |
| 3 | `time.div` | Division | — | the Time place as a selector of the 22 divisions, with the dot and triplet toggles | time.mode is sync |
| 4 | `fb.amount` | Feedback | % | knob | always |
| 5 | `mix` | Mix | % | knob | always |
| 6 | `route.mode` | Routing | — | selector: three buttons, by its display names; labelled Type on the face | always |

**Clear** is not a key: it is the one declared action in `params.json` (`actions`), a button on the face after Type. It
has no keyboard number among the 29. Its behaviour is SPEC §16.7: from the action's sample offset the old repeats fade out
over 20 ms under the current settings and end; no value lands, the heads keep moving, the dry path is untouched. A
performance event: never automated, no history.

## The expanded view

Every other key, in groups, top to bottom, continuing the keyboard order: Time, the three filter stages (Input, Loop,
Output, each its on/off switch then its cuts), Modulation, and I/O.

### Time

| keyboard | key | name | unit | control | shown when |
|---|---|---|---|---|---|
| 7 | `time.offL` | Left Offset | % | knob | always |
| 8 | `time.offR` | Right Offset | % | knob | always |
| 9 | `time.change` | Time Change | — | selector | always |
| 10 | `time.law` | Repitch Law | — | switch | time.change is repitch; or time.mode is sync and time.tempoMode is glide |
| 11 | `time.tempoMode` | Tempo Follow | — | selector | time.mode is sync |
| 12 | `time.glide` | Glide | s | knob | time.change is repitch; or time.mode is sync and time.tempoMode is glide |
| 13 | `time.xfadeMs` | Crossfade | ms | knob | time.change is repitch or crossfade; or time.mode is sync |

### Filters: the Input stage

| keyboard | key | name | unit | control | shown when |
|---|---|---|---|---|---|
| 14 | `filt.in.on` | Input Filter | — | switch | always |
| 15 | `filt.in.hpHz` | Input Low Cut | Hz | knob | filt.in.on is on |
| 16 | `filt.in.lpHz` | Input High Cut | Hz | knob | filt.in.on is on |

### Filters: the Loop stage

| keyboard | key | name | unit | control | shown when |
|---|---|---|---|---|---|
| 17 | `filt.loop.on` | Loop Filter | — | switch | always |
| 18 | `filt.loop.hpHz` | Loop Low Cut | Hz | knob | filt.loop.on is on |
| 19 | `filt.loop.lpHz` | Loop High Cut | Hz | knob | filt.loop.on is on |

### Filters: the Output stage

| keyboard | key | name | unit | control | shown when |
|---|---|---|---|---|---|
| 20 | `filt.out.on` | Output Filter | — | switch | always |
| 21 | `filt.out.hpHz` | Output Low Cut | Hz | knob | filt.out.on is on |
| 22 | `filt.out.lpHz` | Output High Cut | Hz | knob | filt.out.on is on |

### Modulation

| keyboard | key | name | unit | control | shown when |
|---|---|---|---|---|---|
| 23 | `mod.depthMs` | Mod Depth | ms | knob | always |
| 24 | `mod.rateHz` | Mod Rate | Hz | knob | always |
| 25 | `mod.shape` | Mod Shape | — | switch | always |
| 26 | `mod.spread` | Mod Spread | % | knob | always |
| 27 | `mod.seed` | Mod Seed | — | number entry (an integer) | mod.shape is drift |

### I/O

| keyboard | key | name | unit | control | shown when |
|---|---|---|---|---|---|
| 28 | `io.inGain` | Input Gain | dB | knob | always |
| 29 | `io.outGain` | Output Gain | dB | knob | always |

**I/O is Device class:** the two gains never morph and never appear in a preset (RS-4.5); a preset load or a
corner flip leaves them alone.

## Hide conditions (GUI-21)

A key that cannot act in some state is not drawn in it. The condition is data: `shownWhen` on the key in
`params.json` (SPEC §9), a list of alternatives; the key is drawn when ANY alternative holds, and an alternative holds
when ALL its entries hold; an entry names a stepped key and the labels under which it holds. It names stepped keys'
labels only, never a continuous value (D-053 ruling 4). The "shown when" column above states each in words
(`; or` between alternatives, `and` inside one); `always` is a key with no condition. `check_manifest.py` compares the
column with `params.json`; the core suite proves each condition against the engine: with it false, moving the key leaves
a render bit-identical, and with it true, moving the key changes the render (`hideConditions`).

**Hidden means a new move ignores the key** (D-053 A1 ruling 1, A2). A key is hidden when no move that STARTS in that state is
affected by it. A move already under way when the state changes still finishes with the key's value, in three places, each until a
stated end. A repitch or tempo-owned glide in flight reads `time.glide` live (SPEC §3.6, §3.8; `time.law` is latched per move and
does not act) until the head comes to a stop. The head usually stops a little short of its target, after some 25 - 30 glide
time constants: tape about 1e-6 samples short, exponential about 1e-8; some 8 s at the default 0.3 s, up to about 2.5 minutes at 5 s.
The law still reads `time.glide` once stopped (the engine's own rest, §10, lands every head exactly and ends the window). Under the exponential law a hidden Glide set faster later moves the head again, by under
1e-7 samples, at any time, which no one can hear. Set slower, it changes nothing. The tape head ignores both. A queued fade reads
`time.xfadeMs` when it starts, not when its move arrived (§3.5): that window ends when the fade starts. A filter's cuts act through
its 20 ms off-blend (§6). The core suite measures both sides of each (`hideInFlightWindow`), on both repitch laws and in Sec and
Sync, with Glide set both faster and slower: moved in flight, the render differs; moved after the move has finished, it is
bit-identical, except the exponential head with Glide set faster, which differs by under 1e-6 in the output.

Where the engine is wider than the first reading of SPEC: **`time.xfadeMs` acts under repitch**, not only under crossfade,
because a repitch move past the 3 s fallback crossfades by it (SPEC §3.6), and in **every** Sync tempo mode, because a
crossfade or follow tempo move fades by it and a glide past the fallback does too (SPEC §3.8).
