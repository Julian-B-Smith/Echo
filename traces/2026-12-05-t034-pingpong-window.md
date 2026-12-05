# t034-pingpong-window — T-034 criterion 6: a generation's spectrum window holds that generation only (D-055)

- **Queue item:** none closed; T-034 amended (criterion 6). A ROADMAP and DECISIONS change; no code, spec or gate is touched.
- **Why:** the glass sketch (a private page drawn from Echo's renders of the eight factory presets) showed the factory Dotted
  Ping-Pong's generation-1 spectrum flat at the top. The human asked for it to be recorded.
- **Evidence consulted:** `core/include/echo/ir_view.h` (`irGenerationWindows`: ping-pong left first = t0, spacing = t0 + t1;
  `irGenerationSpectra`: a window one spacing wide centred on each arrival, so generation 1 is [0, 2·t0)); a scratch render of
  the factory bank through `renderIr` (Mix 32 %: the left window holds the dry impulse at 0); `core/tests/ir_tests.cpp`, the
  spectra rows (`mix` 100 on every routing).
- **What changed:** ROADMAP T-034 (criterion 6; `ir_view.h` in scope) and the Status block; DECISIONS D-055.
- **Verify:** see the PR body.
