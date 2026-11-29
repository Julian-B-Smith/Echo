// manifest.cpp — print echo/params.h as JSON, one parameter per line, for
// tools/check_manifest.py to compare with spec/params.json (the authority).
#include <cstdio>
#include <string_view>

#include "echo/params.h"
#include "fixed_row.h"  // core/tests: the fixed row is not part of what horde links
#include "shown_when.h"  // core/tests: nor are the hide conditions

int main(int argc, char** argv) {
  // --actions: the C++ action keys (params.h kActionKeys), for check_manifest.py.
  if (argc > 1 && std::string_view(argv[1]) == "--actions") {
    std::printf("[");
    for (std::size_t i = 0; i < echo::kActionKeys.size(); ++i)
      std::printf("%s\"%.*s\"", i ? "," : "", static_cast<int>(echo::kActionKeys[i].size()), echo::kActionKeys[i].data());
    std::printf("]\n");
    return 0;
  }
  // --fixed: the C++ fixed row (params.h kFixedControls) in params.json's shape, a keyed entry's map
  // spelled out label by label from its selector key's labels, for check_manifest.py (T-045).
  if (argc > 1 && std::string_view(argv[1]) == "--fixed") {
    auto q = [](std::string_view v) { std::printf("\"%.*s\"", static_cast<int>(v.size()), v.data()); };
    std::printf("[");
    for (std::size_t i = 0; i < echo::kFixedControls.size(); ++i) {
      const auto& f = echo::kFixedControls[i];
      std::printf("%s{\"k\":%d,\"label\":", i ? "," : "", f.k);
      q(f.label);
      if (f.keyBy.empty()) {
        std::printf(",\"key\":");
        q(f.key);
      } else {
        std::printf(",\"keyBy\":{\"key\":");
        q(f.keyBy);
        std::printf(",\"map\":{");
        const auto sel = echo::paramIndex(f.keyBy);
        for (std::size_t j = 0; sel && j < f.map.size(); ++j) {
          std::printf("%s", j ? "," : "");
          q(echo::kParams[static_cast<std::size_t>(*sel)].labels[j]);
          std::printf(":");
          q(f.map[j]);
        }
        std::printf("}}");
      }
      std::printf("}");
    }
    std::printf("]\n");
    return 0;
  }
  // --shown: the C++ hide conditions (core/tests/shown_when.h) in params.json's shape, for check_manifest.py (T-022):
  // each conditional key with its `shownWhen` list, a label set spelled out by name in the key's own label order.
  if (argc > 1 && std::string_view(argv[1]) == "--shown") {
    auto q = [](std::string_view v) { std::printf("\"%.*s\"", static_cast<int>(v.size()), v.data()); };
    std::printf("[");
    for (std::size_t i = 0; i < echo::hide::kShownWhen.size(); ++i) {
      const auto& c = echo::hide::kShownWhen[i];
      std::printf("%s{\"key\":", i ? "," : "");
      q(echo::kParams[static_cast<std::size_t>(c.key)].key);
      std::printf(",\"shownWhen\":[");
      for (int a = 0; a < c.n; ++a) {
        std::printf("%s{", a ? "," : "");
        for (int e = 0; e < c.any[static_cast<std::size_t>(a)].n; ++e) {
          const auto& en = c.any[static_cast<std::size_t>(a)].all[static_cast<std::size_t>(e)];
          const auto& ls = echo::kParams[static_cast<std::size_t>(en.key)].labels;
          std::printf("%s", e ? "," : "");
          q(echo::kParams[static_cast<std::size_t>(en.key)].key);
          std::printf(":[");
          bool first = true;
          for (std::size_t j = 0; j < ls.size(); ++j)
            if ((en.labels >> j) & 1u) {
              std::printf("%s", first ? "" : ",");
              q(ls[j]);
              first = false;
            }
          std::printf("]");
        }
        std::printf("}");
      }
      std::printf("]}");
    }
    std::printf("]\n");
    return 0;
  }
  const char* morph[] = {"continuous", "jump", "device"};
  std::printf("[\n");
  for (std::size_t i = 0; i < echo::kParams.size(); ++i) {
    const auto& p = echo::kParams[i];
    std::printf(" {\"key\":\"%.*s\",\"name\":\"%.*s\",\"unit\":\"%.*s\",\"type\":\"%s\",\"min\":%.17g,\"max\":%.17g,\"def\":%.17g,"
                "\"morph\":\"%s\",\"law\":\"%.*s\",\"rate\":\"%.*s\",\"smoothing\":\"%.*s\",\"labels\":[",
                static_cast<int>(p.key.size()), p.key.data(), static_cast<int>(p.name.size()), p.name.data(),
                static_cast<int>(p.unit.size()), p.unit.data(), p.stepped ? "stepped" : "scalar", p.min, p.max, p.def,
                morph[static_cast<int>(p.morph)], static_cast<int>(p.law.size()), p.law.data(), static_cast<int>(p.rate.size()),
                p.rate.data(), static_cast<int>(p.smoothing.size()), p.smoothing.data());
    for (std::size_t j = 0; j < p.labels.size(); ++j)
      std::printf("%s\"%.*s\"", j ? "," : "", static_cast<int>(p.labels[j].size()), p.labels[j].data());
    std::printf("]}%s\n", i + 1 < echo::kParams.size() ? "," : "");
  }
  std::printf("]\n");
  return 0;
}
