# t047-notice-filed — T-047 criterion 6: the notice to horde, filed (seq 6, `ball: none`)

- **Queue item:** T-047 (criterion 6; the item is done with this).
- **Why:** T-047 merged 2026-12-06 (Echo PR #49, `1745fed`). The human gave the go-ahead to file the notice the same day.
- **Evidence consulted:** `docs/filings/hypersaw-notice-meter-switch-landed.md` (the draft); horde `integrations/echo/` at origin/main (the
  thread's seq 5 is `response-meter-switch-form.md`; nothing newer from horde); autonomous `doctrine/INTEGRATIONS.md` (the mailbox exception:
  a PR touching only `integrations/echo/`).
- **What changed:** the draft is marked `status: filed`, `filed: 2026-12-06`, with the merge commit `1745fed` in place of the placeholder; the
  same bytes are filed in horde as `integrations/echo/notice-meter-switch-landed.md` (horde PR #1550, branch
  `mailbox/echo-notice-meter-landed`, one file). ROADMAP T-047 and the Status block, the outbound row in `integrations/README.md`, and the README
  status line record it.
- **Not done here:** horde still owes its own notice for §12.13's text (its seq 5 said so). The IR renderer still draws bar rows at 4/4 (T-034's).
- **Verify:** see the PR body.
