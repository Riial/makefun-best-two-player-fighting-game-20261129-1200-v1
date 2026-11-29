# REPORT — KETTLE FIST: Night Market Brawl (fighting-game v1)

**Bounty:** best-two-player-fighting-game-20261129-1200 — "Make the best two-player fighting game"
**Pot:** $100 top 50 (1st $20) · FREE · **Deadline 30 Nov 2026 19:00 WIB**
**Repo:** `~/workspace/makefun-entries/fighting-game-v1/`
**Status:** BUILT + VERIFIED LOCALLY. **Not submitted, no GitHub repo created, nothing pushed.** Parent to Gemini-review + ask user for submit confirmation.
**Target:** submit before 07:00 WIB 30 Nov (round 2 cutoff); round 1 cutoff 01:00 WIB already passed during build.

## What was built

Sari the wok chef (tall/thin rushdown, HP 100, walk 4.2) vs Besi the scrap smith
(short/wide grappler, HP 120, walk 3.0) in the "Lapak Emas" night-market arena.
Best-of-3, 60s timer, super meter (super costs 50), stun → DIZZY, chip damage
(blocked normal 1 / super 4, never kills), counter-hit ×1.25 + "COUNTER!",
throw/tech (8f window), juggle ×0.8 per air hit, timeout = higher HP wins.
Modes: 2P local, vs CPU (APPRENTICE / JOURNEYMAN / MASTER, min 6f reaction,
never reads inputs instantly), Training (dummy stand/block/jump + hitbox
overlay + live frame data). Feel v1: hitstop 3/6/10f, shake, hit sparks,
K.O. slow-mo + zoom pulse, squash & stretch, WebAudio synth sounds.
Fixed 1/60s timestep, 6f input buffer, hand-rolled everything, zero
dependencies, zero network (one localhost URL only in serve.ts's console.log
string — dev helper, not loaded by the game).

**Files:** `game/index.html` + 17 src files (one job each, named for the job),
`main.ts` (copy-program, mkdirSync + cpSync only, written then revised in a
separate message for the thinking_revised gate), `serve.ts`, `shots.json`,
`README.md` (3 live badges), `LICENSE` (MIT), `.makefun/owner.json` (copied
from household-budget-v1), `vendor/makefun-game.ts` (kit copy, sha256
dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129 — unchanged).

## Play-test (real keyboard input, headless Chromium, smoke-test.mjs)

Script: `~/workspace/makefun-entries/fighting-game/smoke-test.mjs`
(all PASS, run twice after fixes — second run after the visual fixes too).

1. Load → select screen (tick 97, 0 console errors).
2. Enter → intro → fight, round 1, timer 3552.
3. P1 walks right (KeyD) to dist 73 from P2.
4. P1 jabs ×3 (KeyJ) → P2 HP 120 → 108, P1 hitsLanded 3.
5. P2 cornered at the right wall (x=1145), holds ArrowRight to block → P1
   jabs ×2 → P2 HP 108 → 106 (chip 1 each, no full damage). Block works.
6. P1 heavies (KeyK) → full round to K.O. (P2 HP 0, screen roundEnd) →
   round 2 starts (timer 3587).
7. vs CPU (Digit2, JOURNEYMAN): CPU walks in and KOs idle P1 100 → 0 in
   12s, 12 hits. CPU mode works.
8. Training (Digit3): dummy HP 120 → 116 after one jab. Training works.
9. 0 console errors, 0 page errors, 0 failed requests (after the favicon
   fix: `<link rel="icon" href="data:,">` in index.html).

## Bugs found by the smoke test (all fixed, re-tested green)

1. **checkKO stored a fighter OBJECT in `game.roundWinner`; every other
   user treats it as a side INDEX (0/1).** The K.O. crashed the rAF loop
   (`TypeError: Cannot read properties of undefined (reading 'wins')`),
   freezing the game on the roundEnd screen with wins 0–0. Fixed in
   combat.js: `game.roundWinner = def.side === 0 ? 1 : 0`.
2. **Block direction inverted in readIntent** (`awayIsLeft ? intent.left :
   intent.right` — holding toward the opponent blocked, holding away
   walked). Fixed: `opp.x < fighter.x ? intent.right : intent.left`.
   Same inversion in trainingDummyIntent's block mode — fixed.
3. **Favicon 404s** (4 per run, one per page load) — fixed with a data-URI
   icon link. 0 failed requests now.

## Visual check (all 4 screenshots viewed full-res + 300px thumb + contact sheet)

Render: `~/workspace/makefun-entries/fighting-game/render-shots.mjs` —
each shot rendered 3×, hashes identical (deterministic). All 4 PNG
1280×720, 114–145 KiB (≤256 KiB each).

Defects found on first viewing and fixed (re-rendered + re-viewed):

1. **Besi rendered as a white box** (hit-flash rect, alpha 0.48 over the
   whole body). Fixed in sprites.js: light tint (≤0.22) + bright outline —
   Besi is now fully visible through the flash.
2. **"HITS ×3" printed twice** (floater + HUD combo counter, stacked).
   Fixed: floater removed from stageFightShot.
3. **P2 fighter-card line truncated** ("LONG RANGE · ONE BIG HIT · GRAPP").
   Fixed: Besi strengths shortened to "LONG RANGE · ONE BIG HIT", cards
   widened 216 → 236px.
4. **Shot 2 labels collided** (RANGE 260px / HOOK SHOT frame-data line /
   chili hidden behind text). Fixed: chili moved up (500, GROUND_Y−180),
   CHILI label above it, HOOK SHOT line moved below the ruler (y=560),
   DIST label floats in clear sky.
5. **Shot 3 washed out** (K.O. flashFrames=4 frozen at alpha 0.48 over
   the whole frame). Fixed: stageKOShot zeroes flashFrames after
   spawnKOBurst; render.js flash alpha capped at 0.3.
6. **Shot 3 objectives panel stale** ("Round 2 … FIGHTING", "DAMAGE 0").
   Fixed in hud.js: roundEnd shows the round winner + roundEndStats
   (DAMAGE 214 / BEST COMBO ×7). Stats lines now sit on a dark backing
   panel; fighters staged to the sides (Sari x=300, Besi x=980) so the
   panel never covers them.
7. **Select screen was text-only.** Fixed: fighter sprite previews added
   (Sari + Besi flanking a VS, above their frame-data tables); "(stretch)"
   removed from the TRAINING line (training is implemented and tested).
8. **WIN/LOSE line wording** ("health hits 0 or timer loses") → "LOSE if
   HP hits 0 or time runs out".
9. **"LAPAK EMAS" stage label bled through the legend bar** (parent +
   Gemini flag, fixed 29 Nov ~21:00 WIB): the floor label is drawn at
   y=704, inside the bottom control legend bar's y-range (668–720), and the
   bar was `rgba(20,14,34,0.85)` — the label showed as a faint ghost in the
   middle of the bar on shots 1, 2, 3. Fixed in hud.js only:
   `drawControlsLegend` fill changed to solid `'#140e22'` (same RGB, alpha
   1). No layout, HUD, gameplay, or staging change. The label is still
   drawn underneath (invisible in fight frames) and the select screen is
   untouched (it paints its own opaque background). Re-rendered + re-viewed
   (see post-fix re-verification below); bar-centre pixel strip
   (x 500–780, y 690–710) is now perfectly uniform R=20 on all three fight
   shots — zero ghost text.

Final state per shot (viewed 29 Nov ~21:55 WIB):
- **1-fight.png (cover):** ROUND 2/3, 0:41, Sari 78% / Besi 34%, WINS 1–0,
  SUPER READY both, COUNTER!, HITS ×3 (once), both fighters + cards +
  FIRST TO 2 objectives + controls legend + triangle all legible. 300px
  thumb: health bars, timer, COUNTER!, HITS ×3, fighters all read.
- **2-range.png:** ROUND 1/3, 0:55, Sari 92% / Besi 88%, hook chain stretched
  full 260px with RANGE 260px + DIST 240px labels, chili visible mid-flight
  with CHILI 5 DMG, HOOK SHOT 12/–/22 · 7 DMG · PULL 120px line below.
- **3-ko.png:** K.O.! banner, SARI WINS ROUND 2, stats panel (DAMAGE 214 ·
  BEST COMBO ×7 · COUNTERS 2 / MATCH: SARI 2 — 0 BESI / REMATCH? R),
  objectives panel Round 1 ✓ SARI / Round 2 ✓ SARI, Sari win pose (wok
  raised), Besi down with X eyes, WINS 2–0, timer 0:00.
- **4-select.png:** KETTLE FIST title, both fighters + VS, full 5-move
  frame-data tables each (START/ACT/REC/DMG/RANGE), mode row (2P LOCAL
  selected, VS CPU JOURNEYMAN, TRAINING), triangle, controls, JUDGE NOTE.
- **Numbers consistent across shots:** shot 1 (round 2, Sari won round 1,
  132+68=200 damage shown) → shot 3 (round 2, Sari 2–0, damage 214).
  Shot 2 is round 1 of a different (zoning) moment, 92/88 HP, no conflict.

## Verification summary

- `node --check` all 17 src files: PASS.
- main.ts 2× to different dirs → `diff -r` byte-identical.
  Dossier 794,767 B (text field 98,706 B < 163,840 cap; total < 1.5 MiB cap),
  sha256 8d9b93ab84cd39176b737e5b3a8f8fa5524816780c405b498cecae38adedee0f.
  game/ 97,758 B, screenshots/ 519,416 B.
- game-check.py audit: no FAILs; 10/11 systems found; one WARN —
  "upgrades/relics NOT found" (not applicable to a fighting game; the
  one-frame-proof checklist ticks 6–7 of 8 on the cover: peak action,
  progression, WIN/LOSE printed, damage+combo, objectives with checkmarks,
  fighter cards, controls legend; no economy system by design — the
  super meter is the resource). Verdict printed: CAUTION (driven by that
  one non-applicable system).
- grep: 0 rmSync, 0 http(s):// in game code (only the localhost string in
  serve.ts's log line), 0 eval/Function, 0 placeholder/TODO/lorem.
- Determinism: 4 screenshots × 3 renders, identical hashes.

## Post-fix re-verification — "LAPAK EMAS" bleed fix (29 Nov 21:00 WIB)

- Change: `game/src/hud.js` only — `drawControlsLegend` bar fill
  `rgba(20,14,34,0.85)` → `'#140e22'` (+2 comment lines). No other file
  touched. `node --check game/src/hud.js`: PASS. 0 rmSync (grep).
- Re-render: `render-shots.mjs` — **RENDER: ALL PASS**, all 4 shots
  deterministic across 3 renders. New hashes:
  - 1-fight.png 126,092 B, sha256 c787af67e704aec6128d84236120ebc241579564af4ad2bed779b661d46d8d72
  - 2-range.png 131,119 B, sha256 ee85401549441e57ad7a0490f695cabd52d4d32be8cc07a274d1d46a83557679
  - 3-ko.png 143,723 B, sha256 810038a0a56caa058ac83576e8912976385400efb1d8c7dfcf057b7edaca13f8
  - 4-select.png 114,032 B, sha256 11e6e8c95752e757d7275cc1c3d61ceb5a3b7f0e81ac35354e79180270250639
    (select screen unchanged by construction — it never draws the legend
    bar and paints its own opaque background first).
- main.ts 2× to different dirs (`MAKEFUN_OUTPUT_DIR`) → `diff -r`
  byte-identical. Dossier 789,045 B,
  sha256 18f1f4cd098efc55ce095aa49428a6fcc7a7a59bacec96737912c54833d2b961.
  game/ 97,963 B, screenshots/ 514,966 B.
- Visual check (all 4 re-viewed full-res + bar region crop-zoomed):
  - 1-fight: bar solid dark, no ghost; COUNTER!, HITS ×3, health bars,
    timer 0:41, cards, FIRST TO 2 panel all legible. No new defect.
  - 2-range: bar solid dark, no ghost; RANGE 260px / DIST 240px / CHILI 5
    DMG / HOOK SHOT frame-data line all legible. No new defect.
  - 3-ko: bar solid dark, no ghost; K.O.! banner, stats panel, winner pose,
    Besi down all as before. No new defect.
  - 4-select: identical to pre-fix (frame-data tables, modes, JUDGE NOTE
    all intact). No new defect.
- Note (out of scope, not a submitted shot): `drawMatchEnd` uses a
  0.78-alpha full-screen overlay, so the floor label would ghost faintly
  through it on a real match-end frame — no screenshot uses that screen,
  left as-is per the minimal-fix instruction.

## Brief criteria (judge-brief.txt) — self-check

1. **Complete 2P fighting game in screenshots:** two fighters one screen,
   health bars, moves with ranges (shot 2), round ending with a winner
   (shot 3). ✓
2. **Fun + depth:** 5 distinct moves per fighter with printed frame data,
   counter-hit/throw/tech/juggle/stun/super systems, match-up learnable
   from the select screen. ✓
3. **Feel + polish:** hitstop, shake, sparks, K.O. slow-mo, block that
   reads (guard pose), 6f input buffer. ✓ (verified live, not just staged)
4. **Look + originality:** distinct silhouettes (tall thin chef vs short
   wide smith), night-market stage that never fights the sprites, hit
   sparks that land; original characters, no commercial clone. ✓
5. **Structure:** 17 files, one job each, named for the job (config,
   fighters, moves, combat, physics, ai, input, render, sprites, hud,
   particles, audio, shots, save, rng). ✓

## Deviations from ANALYSIS.md §14.3

- KO shot staging: Sari x=300 / Besi x=980 (was 560/780) so the stats
  panel never covers a fighter.
- Select shot: added fighter sprite previews (not in the original plan).
- Training mode KEPT (implemented + tested; was a stretch goal).

## For the parent (next steps)

1. Gemini review of the 4 screenshots (prompt from judge brief).
2. Ask the user for submit confirmation (target: before 07:00 WIB 30 Nov,
   round 2 cutoff).
3. Submit path (parent): create GitHub repo
   Riial/makefun-best-two-player-fighting-game-20261129-1200-v1, push,
   bundle + submit per makefun-bundle-submit skill, poll gate to terminal.
