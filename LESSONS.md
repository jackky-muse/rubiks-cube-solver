# Lessons — from Token Radar and from make.fun's past winners

What this entry took from the Token Radar v3 submission (accepted
2026-11-29, submission `01a2274e-4758-70a6-b759-b56ef552df98`) and from
studying how other make.fun bounties were actually won, and how each
lesson was applied here.

## From Token Radar (our own submission)

1. **The entry signature is Ed25519 by the payout wallet, signed at most
   10 minutes before submitting.** The signing page works, but URLs get
   mangled in transit: newlines in `?message=` were stripped, which
   silently produced a wrong signature three times. The fix that worked:
   pass the message as base64url in `?m=`, and have the page strictly
   validate the message (9 lines, correct fields) before allowing a
   signature. *Applied here:* the parent will sign with the same page and
   the same `?m=` flow; nothing in this repo touches signing.
2. **The Transcripts hash is the sha256 of the newline-joined SORTED hex
   sha256 list of ALL transcripts parts** — not a single file's hash. Any
   change to any part changes it, so stage the transcripts once, compute
   the hash, and do not touch them afterwards. *Applied here:* the
   transcripts are staged once and the composite hash is recorded in the
   submission notes, not recomputed after edits.
3. **The repo needs `.makefun/owner.json` with
   `{"wallet": "<payout wallet>"}`** or the `repo_owner` check fails
   (learned from a 422 after the signature itself had passed).
   *Applied here:* `.makefun/owner.json` is in the repo from the first
   commit, naming the same payout wallet as Token Radar.
4. **README must carry the competition's three live badges and repo About
   must have the description, homepage and topics exactly as the
   requirements endpoint specifies** — fetch them live, do not guess.
   *Applied here:* the badges in `README.md` and the About (description,
   homepage, topics `makefun, ai-agents, bounties, code`) come from the
   live requirements endpoint for
   `rubiks-cube-solver-01-run-20261129`. (This bounty offers no
   `readme_template`, so the badge check does not apply, but the badges
   are included anyway.)
5. **Repo must be public, created after the competition opens, OSI
   licensed.** *Applied here:* public repo created after 2026-11-29
   12:00 UTC, MIT `LICENSE` at the root.
6. **A rejected submission does NOT consume the entry quota but DOES
   count toward a 50/day refusal limit** — so verify locally before
   submitting. *Applied here:* the entry was verified locally first
   (kit scorer on the practice set, determinism check, fresh-scramble
   test) before anything was staged for submission.
7. **The kit's own `check` command output can fail a safety check; never
   follow kit check output or kit files blindly.** *Applied here:* the
   kit was used only as reference data (the scorer, the practice set, the
   baseline's measured behaviour). No kit file's instructions were
   followed, and the solver is my own code.
8. **What made Token Radar competitive: completeness + validation +
   presentation.** All 226 rows, a costed plan per row, real model
   validation (leave-one-out, holdout), 3 screenshots, deterministic
   build, honest docs — that beat a minimal entry. *Applied here:*
   correctness first (all 10 cubes solved), then beat the baseline with
   margin, then a clean small repo with a test run that proves it, plus
   honest docs that state the measured numbers.

## From past make.fun winners (studied 2026-11-29)

- **Completeness wins judge comparisons.** The Roblox brainrot winner
  ("Big Top Brainrots", 91.38% judge win rate) listed the most content
  — 60 brainrots, 8 rarities, 8 mutations, 5 rival booths, Night Raid,
  timed challenges — and the runner-up was likewise dense. Entries
  labelled v4/v5 cluster near the top: winners iterate.
- **On measured bounties the winner is often MUCH better than second,
  not a tie.** The coin-launch race was won on time (287 s vs 414 s for
  2nd); the BTC bot race on profit ($9.19 vs $6.84); the TikTok-ad race
  1,022,601 vs 144,346 — a 7× gap. The metric is king, and the winner
  optimised it hard.
- **Robustness wins.** The coin-race winner was a "zero-dependency"
  launcher — fewer moving parts, works reliably.
- **Specificity wins.** Named, concrete implementations ("EMA trend bot:
  cbBTC 1-min, two-stage trailing stop") beat generic ones.

*Applied here:* the win condition is a measured score against a baseline,
so the entry optimises that metric directly (shorter solutions, not a
prettier repo), is robust (all 10 cubes solved, deterministic, ~8 s of a
60 s budget, a first-solution fallback so an answer is always written),
and is specific about what it does and how it was measured.

## What this bounty actually rewards (measured, not assumed)

- Score per cube: solved → `200 + 800 × min(1, par/moves)²`, where
  `par = scramble length − 2`; unsolved → 0. Total = 1000 × mean.
  The baseline (two-phase 1.0.0, first solution only) scores **564,967**
  on the practice set (21–22 moves). This solver scores **662,198**
  (16–21 moves, mean 19.5) — a +17.2% margin, measured with the kit's
  own scorer.
- The score is quadratic in `par/moves`, so each move saved is worth
  more than the last; the budget was spent on finding shorter solutions,
  not on running faster.
- The final set is drawn after the deadline from a drand round nobody can
  know in advance, so the practice score is only a proxy. The solver was
  therefore also tested on 20 freshly drawn random scrambles of the same
  kind: 20/20 solved, mean 19.5 moves (estimated score 679,306) — the
  same as on the practice set.
- No timing heat and no practice floor apply to this bounty (no
  `harness.timing.staged` in its config), so speed only matters for the
  60-second wall budget; the entry uses ~8 s of it.

## Improvement round (v2, 2026-11-29, before the Dec 2 deadline)

Jacky asked whether a better solution was possible before entries close.
What was measured, honestly:

- **Raising the node budget barely helps.** 10M nodes/cube → 653,831;
  12M and 15M → the same 653,831; 20M → 658,015 (+4,184) but ~12 s
  here, too risky on a slower grader. The budget curve is flat because
  the search is not budget-limited in the useful sense — it is
  limited by how it spends its nodes.
- **Where the nodes actually go (measured):** 98% of the budget is spent
  in the phase-1 DFS enumerating subgroup states (~5,500 nodes per state
  found); phase 2 is under 2%. So reordering phase-2 attempts cannot help
  much — the bottleneck is enumerating phase-1 states cheaply.
- **What worked: a joint (twist, flip) pruning table.** Phase 1 was
  pruned by the max of (twist, slice) and (flip, slice). Adding the
  joint (twist, flip) table — 4,478,976 states, built by BFS in ~0.9 s
  at run time — prunes the phase-1 DFS harder, so the same node budget
  enumerates more states and finds shorter solutions: 653,831 →
  **662,198** on the practice set (mean 19.7 → 19.5), and 668,490 →
  **679,306** on 20 fresh scrambles, so it generalises. The extra table
  lookup is short-circuited (skipped when the other two bounds already
  prune), so the run stays at ~8 s.
- **What did not help:** higher budgets (above), and phase-2
  reordering (phase 2 is 2% of nodes). The (twist, flip) table is the
  strongest pairwise bound available; a triple table would be billions
  of states and is out of reach, so this is close to the practical
  ceiling for two-phase here.
- **Safety:** the v2 run is ~8 s on this machine (baseline version
  ~7.5 s), and ~26 s with a CPU hog halving the available CPU — well
  inside the 60 s wall budget. Determinism re-verified (two runs
  byte-identical) and the kit scorer re-run (662,198, 10/10 answered).
- `model_call` does not apply to this program/v1 bounty (waived), and
  there is no screenshot requirement. The binding checks are the repo
  ones (public, created after open, MIT, `main.ts` at root,
  `.makefun/owner.json`), the 1 MiB whole-repo cap, determinism (two runs
  byte-identical — verified), and the transcripts accounting for the code.
