#!/usr/bin/env python3
"""check_manifest.py — the C++ parameter table equals spec/params.json.

spec/params.json is the authority (SPEC §9). `echo_manifest` prints
core/include/echo/params.h as JSON; this compares the two key by key: order,
name, unit, type, range, default, morph class, law, rate class, smoothing
and labels (rate and smoothing since T-016, closing T-007's item). A drift in
either file goes red. Since T-045 it also compares the fixed row (`echo_manifest
--fixed`, params.h kFixedControls) with params.json's `fixedControls`, validates
a keyed entry (`keyBy`) by horde's proposed refusals, and reads each flip key's
§12.7 `switch` object. Since T-047 (D-054; horde ADR-420, §12.13) a switch another key
chooses is a `by-key` object, and the older prose form is no longer admitted.

Usage: check_manifest.py <path to echo_manifest>

Before trusting a clean comparison, the detector is proven on planted drifts
(a default, a label, a missing key, a reordered pair): each must be reported,
or the check itself is vacuous and exits red.

Since T-022 (D-053) it also checks the hide conditions (`shownWhen` in params.json: form, labels,
the keyBy partition of time.ms / time.div, and the C++ mirror `echo_manifest --shown`) and the face
spec docs/face.md (every key once, the six-key face in order, the keyboard order, names, units and
hide conditions equal to params.json). Each refusal has its own message and its own planted fault,
and a plant counts only if it raises ITS message.
"""
import copy
import json
import pathlib
import re
import subprocess
import sys

FIELDS = ("key", "name", "unit", "type", "min", "max", "def", "morph", "law", "rate", "smoothing")


def diff(spec, cpp):
    """Every mismatch between the spec's params and the C++ table, as text."""
    out = []
    if len(spec) != len(cpp):
        out.append(f"{len(spec)} keys in the spec, {len(cpp)} in the C++ table")
    for i, (s, c) in enumerate(zip(spec, cpp)):
        for f in FIELDS:
            if s.get(f) != c.get(f):
                out.append(f"#{i} {s.get('key')}: {f} spec={s.get(f)!r} c++={c.get(f)!r}")
        if s.get("labels", []) != c.get("labels", []):
            out.append(f"#{i} {s.get('key')}: labels differ")
    return out


# §12.7 (ADR-309): a `switch` OBJECT: `method` one of four, `length_s` in seconds (0 for silent), `law` where it applies.
# `crossfade` is the equal-gain crossfade, the only law admitted, so it must say so and must have a length.
# §12.13 (ADR-420, on Echo's echo-005; T-047, D-054): where ANOTHER key chooses the method, the switch is
# {"method": "by-key", "of": <stepped key>, "map": {<label>: <plain object>, ...}}, and a plain object inside a map may
# give `length_of` (a key whose value is the length, in that key's own unit) in place of `length_s`. The older prose form
# is gone with it: every flip key now declares an object. Each refusal below has its own message and its own plant in
# main(), and a plant counts only if it raises ITS message.
SWITCH_METHODS = ("crossfade", "gate", "seeded-jump", "silent")
LENGTH_UNITS = ("s", "ms")  # a `length_of` key must hold a length


def switch_object_problems(key, sw, by_key=None):
    """A plain §12.7 object. `by_key` is the module's params by key when the object is an entry of a by-key map, the only
    place `length_of` is admitted (§12.13)."""
    out = []
    if sw.get("method") not in SWITCH_METHODS:
        out.append(f"{key}: switch method {sw.get('method')!r} is outside crossfade, gate, seeded-jump, silent")
    if "length_of" in sw and by_key is not None:
        if "length_s" in sw:
            out.append(f"{key}: a switch gives length_s or length_of, not both")
        ref = by_key.get(sw["length_of"]) if isinstance(sw["length_of"], str) else None
        if ref is None:
            out.append(f"{key}: switch length_of {sw['length_of']!r} names no key of the module")
        elif ref.get("type") != "scalar" or ref.get("unit") not in LENGTH_UNITS:
            out.append(f"{key}: switch length_of {sw['length_of']!r} is not a length (a scalar in {' or '.join(LENGTH_UNITS)}; got {ref.get('type')} in {ref.get('unit')!r})")
        elif sw.get("method") == "silent":
            out.append(f"{key}: a silent switch has length_s 0, not a length_of")
    else:
        length = sw.get("length_s")
        if isinstance(length, bool) or not isinstance(length, (int, float)) or length < 0:
            out.append(f"{key}: switch length_s {length!r} is missing or not a number of seconds")
        elif sw.get("method") == "crossfade" and length == 0:
            out.append(f"{key}: a crossfade of length 0 s is a bare jump")
        elif sw.get("method") == "silent" and length != 0:
            out.append(f"{key}: a silent switch has length_s 0, not {length!r}")
    if sw.get("method") == "crossfade" and sw.get("law") != "equal-gain":
        out.append(f"{key}: a crossfade declares law 'equal-gain' (the only law admitted), not {sw.get('law')!r}")
    if sw.get("method") == "silent" and "law" in sw:
        out.append(f"{key}: a silent switch blends nothing, so it declares no law (got {sw.get('law')!r})")
    known = {"method", "length_s", "law"} | ({"length_of"} if by_key is not None else set())
    for extra in sorted(set(sw) - known):
        out.append(f"{key}: switch field {extra!r} is not read here (a plain object has method, length_s and law; length_of only inside a by-key map)")
    return out


def by_key_problems(key, sw, by_key):
    """§12.13's form, and its two refusals as horde words them (a map missing a label of its `of` key; an `of` that is
    not a stepped key of the module), plus a label the `of` key does not have, and a field the form does not name."""
    out = []
    of = sw.get("of")
    src = by_key.get(of) if isinstance(of, str) else None
    if src is None or src.get("type") != "stepped":
        out.append(f"{key}: a by-key switch's of {of!r} is not a stepped key of the module")
    if of == key:
        out.append(f"{key}: a by-key switch cannot be chosen by its own key")
    m = sw.get("map")
    if not isinstance(m, dict) or not m:
        out.append(f"{key}: a by-key switch's map must be an object of label -> switch")
        return out
    labels = src.get("labels", []) if src is not None else []
    if src is not None and src.get("type") == "stepped":
        for lab in labels:
            if lab not in m:
                out.append(f"{key}: a by-key switch's map misses label {lab!r} of {of}")
        for lab in m:
            if lab not in labels:
                out.append(f"{key}: a by-key switch's map names {lab!r}, which is no label of {of}")
    for lab, entry in m.items():
        if not isinstance(entry, dict) or entry.get("method") == "by-key":
            out.append(f"{key}: by-key entry {lab!r} must be a plain §12.7 object")
            continue
        out += switch_object_problems(f"{key}[{lab}]", entry, by_key)
    for extra in sorted(set(sw) - {"method", "of", "map"}):
        out.append(f"{key}: by-key switch field {extra!r} is not part of the form (method, of, map)")
    return out


# The by-key object Echo filed in echo-005 (seq 4) and horde admitted as written (ADR-420): time.mode and time.div must
# declare exactly this (T-047 criterion 5). The form check above would admit another well-formed object, such as a 5 ms
# jump; this pin does not (critic T-047 L4).
ECHO_005_BY_KEY = {"method": "by-key", "of": "time.change", "map": {
    "repitch": {"method": "seeded-jump", "length_s": 0},
    "crossfade": {"method": "crossfade", "length_of": "time.xfadeMs", "law": "equal-gain"},
    "jump": {"method": "crossfade", "length_s": 0.003, "law": "equal-gain"}}}
BY_KEY_KEYS = ("time.mode", "time.div")


def switch_problems(params):
    """Every flip key's switch: a plain §12.7 object, or a §12.13 by-key object. Nothing else is admitted."""
    out = []
    by_key = {x["key"]: x for x in params}
    for k in BY_KEY_KEYS:
        if k in by_key and by_key[k].get("switch") != ECHO_005_BY_KEY:
            out.append(f"{k}: switch is not the by-key object echo-005 filed and ADR-420 admitted")
    for x in params:
        if x.get("morph") != "jump":
            continue
        decl = x.get("switch")
        if not isinstance(decl, dict):
            out.append(f"{x['key']}: switch {decl!r} is not a §12.7 object (prose is no longer admitted; §12.13)")
        elif decl.get("method") == "by-key":
            out += by_key_problems(x["key"], decl, by_key)
        else:
            out += switch_object_problems(x["key"], decl)
    return out


def display_problems(params):
    """`display` (the names a host shows; D-050 A5 ruling 10): required on route.mode, optional elsewhere; always a list of
    non-empty strings, one per label."""
    out = []
    for x in params:
        d = x.get("display")
        if d is None:
            if x["key"] == "route.mode":
                out.append("route.mode: display is required (Standard, Ping-Pong, Mid/Side for horde's buttons)")
            continue
        labels = x.get("labels", [])
        if not isinstance(d, list) or not all(isinstance(n, str) and n for n in d):
            out.append(f"{x['key']}: display must be a list of non-empty strings")
        elif len(d) != len(labels):
            out.append(f"{x['key']}: display has {len(d)} names for {len(labels)} labels")
    return out


# The fixed row (RS-5.8, SPEC §16.4; T-045). A plain entry names `key`; a keyed one (horde ADR-399) names `keyBy`: the stepped
# key whose label picks the key the entry carries. horde's proposed refusals, each with a planted control in main().
def fixed_problems(params, fixed):
    out = []
    by = {x["key"]: x for x in params}
    keyed = [f for f in fixed if "keyBy" in f]
    if len(keyed) > 1:
        out.append(f"{len(keyed)} fixed entries are keyed: at most one keyBy entry")
    for f in fixed:
        if ("key" in f) == ("keyBy" in f):
            out.append(f"fixed entry {f.get('k')}: names exactly one of `key` and `keyBy`")
            continue
        if "key" in f:
            if f["key"] not in by:
                out.append(f"fixed entry {f['k']}: key {f['key']!r} is not a key of the module")
            elif by[f["key"]].get("morph") == "device":
                out.append(f"fixed entry {f['k']}: key {f['key']!r} is a Device-class key (RS-4.5)")
            continue
        kb = f["keyBy"]
        if not isinstance(kb, dict) or not isinstance(kb.get("map"), dict):
            out.append(f"fixed entry {f['k']}: keyBy must be an object with a `map` object")
            continue
        sel = by.get(kb.get("key"))
        if sel is None or sel.get("type") != "stepped":
            out.append(f"fixed entry {f['k']}: keyBy.key {kb.get('key')!r} is not a stepped key of the module")
            continue
        m = kb.get("map", {})
        for lab in sel.get("labels", []):
            if lab not in m:
                out.append(f"fixed entry {f['k']}: the label {lab!r} of {sel['key']} is missing from the keyBy map")
        for lab in m:
            if lab not in sel.get("labels", []):
                out.append(f"fixed entry {f['k']}: the keyBy map names {lab!r}, which is not a label of {sel['key']}")
        for lab, k in m.items():
            if k == kb.get("key"):
                out.append(f"fixed entry {f['k']}: the keyBy map sends {lab!r} to its own selector key {k!r}")
            elif k not in by:
                out.append(f"fixed entry {f['k']}: the keyBy map sends {lab!r} to {k!r}, which is not a key of the module")
            elif by[k].get("morph") == "device":
                out.append(f"fixed entry {f['k']}: the keyBy map sends {lab!r} to the Device-class key {k!r} (RS-4.5)")
        if len(set(m.values())) > 2:
            out.append(f"fixed entry {f['k']}: the keyBy map names {len(set(m.values()))} keys: at most two (one reserved host id per slot)")
    return out


# ---- the hide conditions (T-022, D-053 ruling 4; SPEC §9) -----------------------------------------------------------------
# `shownWhen` on a dependent key: a non-empty list of alternatives; each alternative is a non-empty object naming stepped keys
# and, for each, a non-empty list of that key's labels. The key is drawn when ANY alternative holds, an alternative holds when
# ALL its entries hold. time.ms and time.div carry the keyBy partition of their selector. Each refusal has its own plant.
def shown_problems(params, fixed):
    out = []
    by = {x["key"]: x for x in params}
    for x in params:
        if "shownWhen" not in x:
            continue
        k, sw = x["key"], x["shownWhen"]
        if not isinstance(sw, list) or not sw or not all(isinstance(a, dict) for a in sw):
            out.append(f"{k}: shownWhen must be a non-empty list of alternatives, each an object")
            continue
        for alt in sw:
            if not alt:
                out.append(f"{k}: shownWhen has an alternative that names no key")
            for key, labels in alt.items():
                if key == k:
                    out.append(f"{k}: shownWhen names the key itself")
                elif key not in by:
                    out.append(f"{k}: shownWhen names {key!r}, which is not a key of the module")
                elif by[key].get("type") != "stepped":
                    out.append(f"{k}: shownWhen names {key!r}, which is not a stepped key (a condition reads labels, never a value)")
                elif not isinstance(labels, list) or not labels or not all(isinstance(l, str) for l in labels):
                    out.append(f"{k}: shownWhen's entry for {key} must be a non-empty list of labels")
                else:
                    for lab in labels:
                        if lab not in by[key].get("labels", []):
                            out.append(f"{k}: shownWhen's label {lab!r} is not a label of {key}")
    # time.ms / time.div: the same partition of the selector's labels as the keyed fixed entry's map.
    for f in fixed:
        kb = f.get("keyBy")
        if not isinstance(kb, dict) or not isinstance(kb.get("map"), dict) or kb.get("key") not in by:
            continue
        sel = kb["key"]
        for target in sorted(set(kb["map"].values())):
            want = [lab for lab in by[sel].get("labels", []) if kb["map"].get(lab) == target]
            got = by.get(target, {}).get("shownWhen")
            if got != [{sel: want}]:
                out.append(f"{target}: shownWhen {got!r} is not the keyBy partition {[{sel: want}]!r} of {sel}")
    return out


def _normal(by, key, sw):
    """shownWhen with each entry's labels in the selector's own label order, for comparing two spellings."""
    return [{k: sorted(v, key=lambda l: by[k]["labels"].index(l) if k in by and l in by[k].get("labels", []) else -1) for k, v in alt.items()} for alt in sw]


def shown_mirror_problems(params, mirror):
    """The C++ mirror (core/tests/shown_when.h, via `echo_manifest --shown`) equals params.json's shownWhen fields."""
    out = []
    by = {x["key"]: x for x in params}
    spec = {x["key"]: x["shownWhen"] for x in params if "shownWhen" in x}
    cpp = {m["key"]: m["shownWhen"] for m in mirror}
    for k in spec:
        if k not in cpp:
            out.append(f"{k}: the C++ mirror (shown_when.h) has no row, params.json carries shownWhen")
        elif _normal(by, k, spec[k]) != _normal(by, k, cpp[k]):
            out.append(f"{k}: shownWhen spec={spec[k]!r} c++={cpp[k]!r}")
    for k in cpp:
        if k not in spec:
            out.append(f"{k}: the C++ mirror (shown_when.h) has a row, params.json has no shownWhen")
    return out


def cond_text(sw):
    """A condition in words, as docs/face.md writes it: `time.mode is sec or hz`; `and` inside an alternative, `; or` between."""
    if not sw:
        return "always"
    return "; or ".join(" and ".join(f"{k} is {' or '.join(v)}" for k, v in alt.items()) for alt in sw)


# ---- the face spec (T-022, D-053 ruling 3; docs/face.md) ------------------------------------------------------------------
# A key row of its tables reads `| <keyboard> | `<key>` | <name> | <unit> | <control> | <shown when> |`; `## The face` and
# `## The expanded view` say where it sits ("—" is an empty unit). The face is the keyed fixed entry's selector and the keys of the
# fixed row, in the fixed row's order: derived from params.json's fixedControls, not written twice.
FACE_ROW = re.compile(r"^\|\s*(\d+)\s*\|\s*`([^`]+)`\s*\|(.*)\|\s*$")


def parse_face(text):
    """[(section, keyboard, key, name, unit, shown_when, heading)]; section is 'face' or 'expanded', heading the `###` line the row sits under
    ("" on the face). A row with fewer cells reads as empty ones."""
    rows, section, heading = [], None, ""
    for line in text.splitlines():
        if line.startswith("## "):
            section = "expanded" if line.startswith("## The expanded view") else ("face" if line.startswith("## The face") else None)
            heading = ""
            continue
        if line.startswith("### "):
            heading = line[4:].strip()
            continue
        m = FACE_ROW.match(line)
        if m and section:
            cells = [c.strip().replace("`", "") for c in m.group(3).split("|")]
            cells += [""] * (4 - len(cells))  # a short row reads as empty cells, which the comparisons then refuse
            rows.append((section, int(m.group(1)), m.group(2), cells[0], cells[1], cells[-1], heading))
    return rows


def face_expected(params, fixed):
    """The face, in order: the keyed entry's selector, then each fixed entry's keys (a keyed entry's two, in the selector's label order)."""
    by = {x["key"]: x for x in params}
    out = []
    for f in sorted(fixed, key=lambda f: f["k"]):
        if "keyBy" in f:
            sel = f["keyBy"]["key"]
            if sel not in out:
                out.append(sel)
            for lab in by[sel]["labels"]:
                k = f["keyBy"]["map"][lab]
                if k not in out:
                    out.append(k)
        else:
            out.append(f["key"])
    return out


def face_problems(rows, params, fixed):
    out = []
    by = {x["key"]: x for x in params}
    keys = [r[2] for r in rows]
    for k in by:
        if keys.count(k) == 0:
            out.append(f"face.md: {k} is on neither the face nor the expanded view")
        elif keys.count(k) > 1:
            out.append(f"face.md: {k} appears {keys.count(k)} times")
    for k in sorted(set(keys) - set(by)):
        out.append(f"face.md: {k} is not a key in params.json")
    want = face_expected(params, fixed)
    on_face = [r for r in rows if r[0] == "face"]
    extra = [r[2] for r in on_face if r[2] not in want]
    if extra:
        out.append(f"face.md: the face holds {extra}, which are not among its six keys {want}")
    for k in want:
        hit = [r for r in rows if r[2] == k]
        if hit and not any(r[0] == "face" for r in hit):
            out.append(f"face.md: fixed-row key {k} is not on the face")
    if sorted(r[2] for r in on_face) == sorted(want) and [r[2] for r in sorted(on_face, key=lambda r: r[1])] != want:
        out.append(f"face.md: the face reads {[r[2] for r in sorted(on_face, key=lambda r: r[1])]}, not in the order {want}")
    # What the file says about its numbering: the face is keyboard 1 ... 6 (Clear follows the last, with no number), the expanded rows rise down
    # the file, and its groups run Time, Filters, Modulation, I/O.
    face_nums = sorted(r[1] for r in on_face)
    if face_nums != list(range(1, len(want) + 1)):
        out.append(f"face.md: the face's keyboard numbers are {face_nums}, not 1 ... {len(want)} (Clear follows {len(want)} and has no number)")
    exp_rows = [r for r in rows if r[0] == "expanded"]
    exp_nums = [r[1] for r in exp_rows]
    if exp_nums != sorted(exp_nums):
        out.append(f"face.md: the expanded view's keyboard numbers {exp_nums} do not rise down the file")
    # The groups are the file's own `###` headings ("Filters: the Input stage" is the group Filters), and a key sits under the heading of its group.
    group_of = {"time": "Time", "filt": "Filters", "mod": "Modulation", "io": "I/O"}
    groups = []
    for r in exp_rows:
        g = r[6].split(":")[0].strip()
        if not groups or groups[-1] != g:
            groups.append(g)
        want_g = group_of.get(r[2].split(".")[0])
        if r[2] in by and g != want_g:
            out.append(f"face.md: {r[2]} sits under the heading {r[6]!r}, not a {want_g} group")
    if groups != ["Time", "Filters", "Modulation", "I/O"]:
        out.append(f"face.md: the expanded view's groups run {groups}, not Time, Filters, Modulation, I/O")
    nums = [r[1] for r in rows]
    for n in sorted(set(nums)):
        if nums.count(n) > 1:
            out.append(f"face.md: keyboard number {n} is used {nums.count(n)} times")
    gaps = [n for n in range(1, len(by) + 1) if n not in nums]
    if gaps:
        out.append(f"face.md: the keyboard order has no {gaps} (1 ... {len(by)} each once)")
    for n in sorted(set(nums) - set(range(1, len(by) + 1))):
        out.append(f"face.md: keyboard number {n} is outside 1 ... {len(by)}")
    for sec, kbd, k, name, unit, shown, _heading in rows:
        if k not in by:
            continue
        if name != by[k]["name"]:
            out.append(f"face.md: {k} is named {name!r} here, params.json says {by[k]['name']!r}")
        if unit != (by[k]["unit"] or "—"):
            out.append(f"face.md: {k} has unit {unit!r} here, params.json says {by[k]['unit'] or '—'!r}")
        if "shownWhen" in by[k]:
            if shown != cond_text(by[k]["shownWhen"]):
                out.append(f"face.md: {k} is shown when {shown!r} here, params.json has {cond_text(by[k]['shownWhen'])!r}")
        elif shown != "always":
            out.append(f"face.md: {k} has the hide condition {shown!r} here, params.json has none (always drawn)")
    return out


def main():
    root = pathlib.Path(__file__).resolve().parent.parent
    spec = json.loads((root / "spec" / "params.json").read_text())["params"]
    cpp = json.loads(subprocess.run([sys.argv[1]], check=True, capture_output=True, text=True).stdout)

    # The detector first sees its plants.
    plants = []
    p = copy.deepcopy(cpp); p[13]["def"] += 1; plants.append(("a drifted default", p))
    p = copy.deepcopy(cpp); p[14]["labels"][1] = "pong"; plants.append(("a renamed label", p))
    p = copy.deepcopy(cpp); del p[-1]; plants.append(("a missing key", p))
    p = copy.deepcopy(cpp); p[6], p[7] = p[7], p[6]; plants.append(("a reordered pair", p))
    p = copy.deepcopy(cpp); p[2]["smoothing"] = "law"; plants.append(("a drifted smoothing", p))
    p = copy.deepcopy(cpp); p[2]["rate"] = "block"; plants.append(("a drifted rate class", p))
    for what, planted in plants:
        if not diff(spec, planted):
            print(f"check_manifest: the detector did NOT see {what} (vacuous)", file=sys.stderr)
            return 1

    # The action keys (critic T-016 L2): the C++ table against params.json's actions, with its plant.
    spec_actions = [a["key"] for a in json.loads((root / "spec" / "params.json").read_text()).get("actions", [])]
    cpp_actions = json.loads(subprocess.run([sys.argv[1], "--actions"], check=True, capture_output=True, text=True).stdout)
    renamed = cpp_actions[:-1] + [cpp_actions[-1] + "X"] if cpp_actions else ["X"]  # a C++ action renamed
    if spec_actions == renamed:
        print("check_manifest: the detector did NOT see a renamed action (vacuous)", file=sys.stderr)
        return 1

    # A11's switch declarations (§12.7 and §12.13's by-key), each refusal proven on its own plant: the plant counts only if
    # switch_problems raises the message that names its fault (a substring of it), not merely some message.
    full_spec = json.loads((root / "spec" / "params.json").read_text())["params"]
    nswitch = 0
    XF = {"method": "crossfade", "length_of": "time.xfadeMs", "law": "equal-gain"}
    def bk(**over):  # time.div's by-key switch, with `over` replacing or (value None) removing top-level fields
        sw = copy.deepcopy(next(x for x in full_spec if x["key"] == "time.div")["switch"])
        for f, v in over.items():
            if v is None:
                sw.pop(f, None)
            else:
                sw[f] = v
        return sw
    def bk_map(**entries):  # the same with map entries replaced (value None removes the label)
        sw = bk()
        for lab, v in entries.items():
            if v is None:
                del sw["map"][lab]
            else:
                sw["map"][lab] = v
        return sw
    for what, key, decl, msg in (
            # plain §12.7 objects (T-045)
            ("prose (no longer admitted)", "route.mode", "equal-gain crossfade, 20 ms", "is not a §12.7 object"),
            ("a key with no switch at all", "route.mode", None, "is not a §12.7 object"),
            ("an object whose method is outside the four", "route.mode", {"method": "instant", "length_s": 0}, "outside crossfade"),
            ("an object crossfade with no length_s", "route.mode", {"method": "crossfade", "law": "equal-gain"}, "missing or not a number"),
            ("an object crossfade of length 0", "route.mode", {"method": "crossfade", "length_s": 0, "law": "equal-gain"}, "bare jump"),
            ("an object crossfade of another law", "route.mode", {"method": "crossfade", "length_s": 0.02, "law": "equal-power"}, "the only law admitted"),
            ("an object silent switch with a length", "route.mode", {"method": "silent", "length_s": 0.02}, "silent switch has length_s 0"),
            ("an object silent switch with a law", "route.mode", {"method": "silent", "length_s": 0, "law": "equal-gain"}, "blends nothing"),
            ("an object with a field this check does not know", "route.mode", {"method": "gate", "length_s": 0.01, "of": "the moon"}, "is not read here"),
            ("length_of outside a by-key map", "route.mode", {"method": "crossfade", "length_of": "time.xfadeMs", "law": "equal-gain"}, "is not read here"),
            # §12.13's by-key form (T-047): horde's two refusals first, then Echo's own
            ("a by-key map missing a label of its of key (horde's refusal 1)", "time.div", bk_map(jump=None), "misses label 'jump'"),
            ("a by-key of naming a key that is not stepped (horde's refusal 2)", "time.div", bk(of="time.xfadeMs"), "is not a stepped key"),
            ("a by-key of naming no key", "time.div", bk(of="time.nope"), "is not a stepped key"),
            ("a by-key entry whose length_of names no key", "time.div", bk_map(crossfade=dict(XF, length_of="time.nope")), "names no key"),
            ("a by-key entry whose length_of is not a length", "time.div", bk_map(crossfade=dict(XF, length_of="mix")), "is not a length"),
            ("a by-key entry with both length_s and length_of", "time.div", bk_map(crossfade=dict(XF, length_s=0.06)), "not both"),
            ("a by-key map naming a label its of key lacks", "time.div", bk_map(glide={"method": "silent", "length_s": 0}), "no label of"),
            ("a by-key chosen by its own key", "time.mode", dict(bk(), of="time.mode"), "by its own key"),
            ("a by-key with no map", "time.div", bk(map=None), "map must be"),
            ("a by-key entry that is itself by-key", "time.div", bk_map(jump=bk()), "must be a plain"),
            ("a by-key entry that is a bare crossfade", "time.div", bk_map(jump={"method": "crossfade", "length_s": 0, "law": "equal-gain"}), "bare jump"),
            ("a by-key with a field the form does not name", "time.div", bk(law="equal-gain"), "not part of the form"),
            ("a well-formed by-key that is not echo-005's (a 5 ms jump)", "time.mode", bk_map(jump={"method": "crossfade", "length_s": 0.005, "law": "equal-gain"}), "echo-005 filed")):
        planted = copy.deepcopy(full_spec)
        for x in planted:
            if x["key"] == key:
                if decl is None:
                    del x["switch"]
                else:
                    x["switch"] = decl
        got = switch_problems(planted)
        if not any(msg in g for g in got):
            print(f"check_manifest: the switch check did NOT see {what} (wanted {msg!r}, got {got!r})", file=sys.stderr)
            return 1
        nswitch += 1

    ndisplay = 0
    # `display` (D-050 A5 ruling 10): route.mode requires it, parallel to its labels; elsewhere optional, same shape.
    for what, key, val in (("a dropped display entry", "route.mode", ["Standard", "Ping-Pong"]),
                           ("an empty display name", "route.mode", ["Standard", "", "Mid/Side"]),
                           ("a display that is not a list", "route.mode", "Standard"),
                           ("route.mode with no display", "route.mode", None),
                           ("a display on a key with no labels", "mix", ["a"])):
        planted = copy.deepcopy(full_spec)
        for x in planted:
            if x["key"] == key:
                if val is None:
                    x.pop("display", None)
                else:
                    x["display"] = val
        if not display_problems(planted):
            print(f"check_manifest: the display check did NOT see {what} (vacuous)", file=sys.stderr)
            return 1
        ndisplay += 1

    # The fixed row (T-045): the C++ table against params.json, and a keyed entry's refusals, each proven on its plant.
    spec_fixed = json.loads((root / "spec" / "params.json").read_text()).get("fixedControls", [])
    cpp_fixed = json.loads(subprocess.run([sys.argv[1], "--fixed"], check=True, capture_output=True, text=True).stdout)
    row_plants = []
    p = copy.deepcopy(spec_fixed); p[0]["keyBy"]["map"]["sync"] = "time.ms"; row_plants.append(("the keyBy map's sync entry changed (the C++ row differs)", "diff", p))
    p = copy.deepcopy(spec_fixed); p[1]["key"] = "mix"; row_plants.append(("a plain entry's key changed (the C++ row differs)", "diff", p))
    p = copy.deepcopy(spec_fixed); p.pop(); row_plants.append(("a dropped entry (the C++ row differs)", "diff", p))
    p = copy.deepcopy(spec_fixed); p[0]["keyBy"]["key"] = "time.nope"; row_plants.append(("a keyBy on an unknown key", "rule", p))
    p = copy.deepcopy(spec_fixed); p[0]["keyBy"]["key"] = "time.ms"; row_plants.append(("a keyBy on a key that is not stepped", "rule", p))
    p = copy.deepcopy(spec_fixed); del p[0]["keyBy"]["map"]["hz"]; row_plants.append(("a label missing from the keyBy map", "rule", p))
    p = copy.deepcopy(spec_fixed); p[0]["keyBy"]["map"]["sync"] = "io.inGain"; row_plants.append(("a keyBy map sending a label to a Device-class key", "rule", p))
    p = copy.deepcopy(spec_fixed); p[0]["keyBy"]["map"]["sync"] = "time.nope"; row_plants.append(("a keyBy map sending a label to an unknown key", "rule", p))
    p = copy.deepcopy(spec_fixed); p[0]["keyBy"]["map"].update({"hz": "time.div", "sync": "mix"}); row_plants.append(("a keyBy map naming three keys", "rule", p))
    p = copy.deepcopy(spec_fixed); p[3] = {"k": 4, "label": "Type", "keyBy": {"key": "route.mode", "map": {"standard": "mix", "pingpong": "mix", "midside": "fb.amount"}}}
    row_plants.append(("a second keyBy entry", "rule", p))
    p = copy.deepcopy(spec_fixed); p[0]["key"] = "time.ms"; row_plants.append(("an entry naming both key and keyBy", "rule", p))
    p = copy.deepcopy(spec_fixed); p[1]["key"] = "io.outGain"; row_plants.append(("a plain entry on a Device-class key", "rule", p))
    p = copy.deepcopy(spec_fixed); p[0]["keyBy"]["map"]["sync"] = "time.mode"; row_plants.append(("a keyBy map sending a label to its own selector key", "rule", p))
    p = copy.deepcopy(spec_fixed); p[0]["keyBy"]["map"] = ["time.ms", "time.ms", "time.div"]; row_plants.append(("a keyBy map that is not an object (a refusal, not a crash)", "rule", p))
    for what, kind, planted in row_plants:
        # "diff": the planted params.json row is compared with the real C++ row; "rule": a refusal fixed_problems must raise.
        if not (planted != cpp_fixed if kind == "diff" else fixed_problems(full_spec, planted)):
            print(f"check_manifest: the fixed-row check did NOT see {what} (vacuous)", file=sys.stderr)
            return 1

    # The hide conditions (T-022): the form, and the C++ mirror against params.json. A plant counts only if it raises ITS message.
    def spec_with(key, **kw):
        planted = copy.deepcopy(full_spec)
        for x in planted:
            if x["key"] == key:
                for f, v in kw.items():
                    if v is None:
                        x.pop(f, None)
                    else:
                        x[f] = v
        return planted

    shown_plants = (
        ("a shownWhen that is not a list", spec_with("time.law", shownWhen="repitch"), "must be a non-empty list of alternatives"),
        ("an empty alternative", spec_with("time.law", shownWhen=[{}]), "names no key"),
        ("an entry with no labels", spec_with("time.law", shownWhen=[{"time.change": []}]), "must be a non-empty list of labels"),
        ("a label that is not the key's", spec_with("time.law", shownWhen=[{"time.change": ["glitch"]}]), "is not a label of"),
        ("an unknown key", spec_with("time.law", shownWhen=[{"time.nope": ["a"]}]), "which is not a key of the module"),
        ("a continuous key", spec_with("time.law", shownWhen=[{"mix": ["on"]}]), "which is not a stepped key"),
        ("a key naming itself", spec_with("time.law", shownWhen=[{"time.law": ["tape"]}]), "names the key itself"),
        ("time.ms's condition not the keyBy partition", spec_with("time.ms", shownWhen=[{"time.mode": ["sec"]}]), "is not the keyBy partition"),
    )
    for what, planted, expect in shown_plants:
        if not any(expect in line for line in shown_problems(planted, spec_fixed)):
            print(f"check_manifest: the hide-condition check did NOT see {what} (expected a message with {expect!r}; vacuous)", file=sys.stderr)
            return 1
    cpp_shown = json.loads(subprocess.run([sys.argv[1], "--shown"], check=True, capture_output=True, text=True).stdout)
    mirror_plants = []
    p = copy.deepcopy(cpp_shown); p[0]["shownWhen"][0]["time.mode"] = ["sec"]; mirror_plants.append(("a label changed in the C++ mirror", p, "shownWhen spec="))
    p = copy.deepcopy(cpp_shown); del p[0]; mirror_plants.append(("a row dropped from the C++ mirror", p, "has no row"))
    p = copy.deepcopy(cpp_shown); p.append({"key": "mix", "shownWhen": [{"time.mode": ["sync"]}]}); mirror_plants.append(("a row the spec lacks in the C++ mirror", p, "params.json has no shownWhen"))
    for what, planted, expect in mirror_plants:
        if not any(expect in line for line in shown_mirror_problems(full_spec, planted)):
            print(f"check_manifest: the hide-condition mirror check did NOT see {what} (expected a message with {expect!r}; vacuous)", file=sys.stderr)
            return 1

    # The face spec (T-022): docs/face.md against params.json. Each plant is one fault in a copy of the parsed file.
    face_rows = parse_face((root / "docs" / "face.md").read_text())

    def rows_with(key, **kw):  # a copy of the rows with one row's cells changed (section, kbd, name, unit, shown)
        idx = {"section": 0, "kbd": 1, "name": 3, "unit": 4, "shown": 5, "heading": 6}
        out = []
        for r in face_rows:
            if r[2] == key:
                r = list(r)
                for f, v in kw.items():
                    r[idx[f]] = v
                r = tuple(r)
            out.append(r)
        return out

    swap = {r[2]: r[1] for r in face_rows}

    def swap_face_expanded(rows):  # time.mode takes the number 7 and time.offL the number 1: still 1 ... 29 each once, the face no longer 1-6
        n = {"time.mode": 7, "time.offL": 1}
        return [(r[0], n.get(r[2], r[1])) + r[2:] for r in rows]

    def regroup(rows):  # the I/O rows moved ahead of Modulation, the expanded rows renumbered to keep rising: only the group sequence is wrong
        face = [r for r in rows if r[0] == "face"]
        exp = [r for r in rows if r[0] == "expanded"]
        io = [r for r in exp if r[2].startswith("io.")]
        rest = [r for r in exp if not r[2].startswith("io.")]
        k = next(i for i, r in enumerate(rest) if r[2].startswith("mod."))
        order = rest[:k] + io + rest[k:]
        return face + [(r[0], len(face) + 1 + i) + r[2:] for i, r in enumerate(order)]
    face_plants = (
        ("a key missing from the face spec", [r for r in face_rows if r[2] != "time.glide"], "is on neither the face"),
        ("a key listed twice", face_rows + [r for r in face_rows if r[2] == "time.glide"], "appears 2 times"),
        ("an unknown key", face_rows + [("expanded", 30, "time.bogus", "Bogus", "—", "always", "I/O")], "is not a key in params.json"),
        ("a seventh key on the face", rows_with("time.offL", section="face"), "which are not among its six keys"),
        ("a fixed-row key moved off the face", rows_with("mix", section="expanded"), "fixed-row key mix is not on the face"),
        ("the face out of its order", [(r[0], {"fb.amount": swap["mix"], "mix": swap["fb.amount"]}.get(r[2], r[1])) + r[2:] for r in face_rows], "not in the order"),
        ("a keyboard number used twice", rows_with("time.glide", kbd=swap["time.tempoMode"]), "is used 2 times"),
        ("a gap in the keyboard order", rows_with("io.outGain", kbd=30), "has no [29]"),
        ("the face not keyboard 1-6", swap_face_expanded(face_rows), "the face's keyboard numbers"),
        ("expanded rows that do not rise down the file", [(r[0], {"time.offL": swap["time.offR"], "time.offR": swap["time.offL"]}.get(r[2], r[1])) + r[2:] for r in face_rows], "do not rise down the file"),
        ("the groups out of sequence", regroup(face_rows), "the expanded view's groups run"),
        ("a filter row under the Modulation heading", rows_with("filt.loop.lpHz", heading="Modulation"), "sits under the heading"),
        ("a name that differs from params.json", rows_with("time.mode", name="Sync"), "is named"),
        ("a unit that differs from params.json", rows_with("fb.amount", unit="dB"), "has unit"),
        ("a hide condition that differs from params.json", rows_with("time.law", shown="time.change is crossfade"), "is shown when"),
        ("a hide condition on a key with none", rows_with("mix", shown="time.mode is sync"), "has the hide condition"),
    )
    for what, planted, expect in face_plants:
        if not any(expect in line for line in face_problems(planted, full_spec, spec_fixed)):
            print(f"check_manifest: the face check did NOT see {what} (expected a message with {expect!r}; vacuous)", file=sys.stderr)
            return 1

    problems = diff(spec, cpp) + switch_problems(full_spec) + display_problems(full_spec) + fixed_problems(full_spec, spec_fixed)
    problems += shown_problems(full_spec, spec_fixed) + shown_mirror_problems(full_spec, cpp_shown) + face_problems(face_rows, full_spec, spec_fixed)
    if spec_fixed != cpp_fixed:
        problems.append(f"fixedControls: spec={spec_fixed!r} c++={cpp_fixed!r}")
    if spec_actions != cpp_actions:
        problems.append(f"actions: spec={spec_actions!r} c++={cpp_actions!r}")
    for line in problems:
        print(f"check_manifest: {line}", file=sys.stderr)
    if problems:
        return 1
    flips = [x for x in full_spec if x.get("morph") == "jump"]
    nby = sum(1 for x in flips if isinstance(x.get("switch"), dict) and x["switch"].get("method") == "by-key")
    print(f"check_manifest: OK — {len(cpp)} keys, {len(cpp_actions)} action(s) and {len(cpp_fixed)} fixed controls equal spec/params.json; {len(plants)} planted drifts seen; "
          f"all {len(flips)} flip keys declare an admitted switch ({len(flips) - nby} as §12.7 objects, {nby} as §12.13 by-key; A11; {nswitch} planted switch faults seen); display names parallel to labels ({ndisplay} planted faults seen); "
          f"the keyed fixed row is valid ({len(row_plants)} planted row faults seen); "
          f"{len(cpp_shown)} hide conditions are well formed and equal the C++ mirror ({len(shown_plants) + len(mirror_plants)} planted faults seen); "
          f"docs/face.md places all {len(full_spec)} keys once, the six-key face in order, keyboard 1-{len(full_spec)} ({len(face_plants)} planted faults seen)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
