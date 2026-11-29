// shown_when.h — Echo's C++ copy of the GUI-21 hide conditions, TEST AND TOOL ONLY.
//
// Not under core/include/echo/: horde links that directory, and the face is not the engine's (D-050 A5
// ruling 9, the same rule as fixed_row.h). Only the suite (core/tests/core_tests.cpp, the `hideConditions`
// proof) and `echo_manifest --shown` include this, so tools/check_manifest.py can hold it equal to the
// `shownWhen` fields of spec/params.json, which is the authority (D-053 ruling 4).
//
// A condition is a list of ALTERNATIVES; the key is drawn when ANY holds, and an alternative holds when ALL
// its entries hold; an entry names a stepped key and the labels under which it holds. A key with no entry
// here is always drawn. Labels are written by name and resolved against params.h's table at compile time, so
// a misspelt label is a build error, not a condition that never holds.
#pragma once
#include <array>
#include <cstdint>
#include <initializer_list>
#include <string_view>
#include <vector>

#include "echo/params.h"

namespace echo::hide {

struct Entry {
  int key;
  std::uint32_t labels;  // bit i = the stepped key's i-th label
};
struct Alt {
  std::array<Entry, 2> all{};
  int n = 0;
};
struct Cond {
  int key;
  std::array<Alt, 2> any{};
  int n = 0;
};

// The bitmask of the named labels of a stepped key. A name that is not a label throws, which in a constant
// expression is a compile error.
constexpr Entry E(int key, std::initializer_list<std::string_view> names) {
  std::uint32_t m = 0;
  for (const std::string_view n : names) {
    bool found = false;
    const auto& ls = kParams[static_cast<std::size_t>(key)].labels;
    for (std::size_t i = 0; i < ls.size(); ++i)
      if (ls[i] == n) { m |= 1u << i; found = true; }
    if (!found) throw "shown_when.h: a name that is not a label of its key";
  }
  return {key, m};
}
constexpr Alt A(Entry a) { return {{a, {}}, 1}; }
constexpr Alt A(Entry a, Entry b) { return {{a, b}, 2}; }
constexpr Cond C(int key, Alt a) { return {key, {a, {}}, 1}; }
constexpr Cond C(int key, Alt a, Alt b) { return {key, {a, b}, 2}; }

// params.json order. The rows rest on SPEC §3.1 (sec / hz / sync), §3.5 (time.change), §3.6 (the law and
// glide, and the 3 s fallback that crossfades a repitch move), §3.8 (time.tempoMode), §5 and §6 (a filter
// that is off is out of the circuit) and §7 (the seed feeds the drift only); the engine proof in core_tests.cpp
// is what makes each row true.
inline constexpr std::array<Cond, 13> kShownWhen{{
    C(kTimeMs, A(E(kTimeMode, {"sec", "hz"}))),
    C(kDiv, A(E(kTimeMode, {"sync"}))),
    C(kTempoMode, A(E(kTimeMode, {"sync"}))),
    // Repitch uses the law and glide; so does a tempo move under time.tempoMode glide, whatever time.change says.
    C(kLaw, A(E(kChange, {"repitch"})), A(E(kTimeMode, {"sync"}), E(kTempoMode, {"glide"}))),
    C(kGlide, A(E(kChange, {"repitch"})), A(E(kTimeMode, {"sync"}), E(kTempoMode, {"glide"}))),
    // A crossfade fades by time.xfadeMs: a key's crossfade, a repitch move past the 3 s fallback (§3.6), and in sync
    // every tempoMode (crossfade, follow past its cap, glide past the fallback). Only jump in sec or hz never does.
    C(kXfadeMs, A(E(kChange, {"repitch", "crossfade"})), A(E(kTimeMode, {"sync"}))),
    C(kInHp, A(E(kInOn, {"on"}))),
    C(kInLp, A(E(kInOn, {"on"}))),
    C(kLoopHp, A(E(kLoopOn, {"on"}))),
    C(kLoopLp, A(E(kLoopOn, {"on"}))),
    C(kOutHp, A(E(kOutOn, {"on"}))),
    C(kOutLp, A(E(kOutOn, {"on"}))),
    C(kModSeed, A(E(kModShape, {"drift"}))),
}};

// The conditions as the face reads them: the one read point the two plants substitute at (the table itself
// stays constexpr, so production reads it unchanged). hideWrongCondition hides a key where it acts;
// hideTooWide draws one where it does not.
inline std::vector<Cond> conditions() {
  std::vector<Cond> out(kShownWhen.begin(), kShownWhen.end());
  for (Cond& c : out) {
    if (plant::hideWrongCondition && c.key == kLoopLp) c = C(kLoopLp, A(E(kLoopOn, {"off"})));
    if (plant::hideTooWide && c.key == kInHp) c = C(kInHp, A(E(kInOn, {"off", "on"})));
  }
  return out;
}

// Whether the key is drawn in a state: `label[k]` is the label index of stepped key k (only the keys the
// condition names are read).
inline bool drawn(const Cond& c, const std::array<int, kNumParams>& label) {
  for (int a = 0; a < c.n; ++a) {
    bool all = true;
    for (int e = 0; e < c.any[static_cast<std::size_t>(a)].n; ++e) {
      const Entry& en = c.any[static_cast<std::size_t>(a)].all[static_cast<std::size_t>(e)];
      all = all && ((en.labels >> label[static_cast<std::size_t>(en.key)]) & 1u);
    }
    if (all) return true;
  }
  return false;
}

}  // namespace echo::hide
