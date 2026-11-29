# KETTLE FIST — Night Market Brawl

[![best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Riial/makefun-best-two-player-fighting-game-20261129-1200-v1/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Riial/makefun-best-two-player-fighting-game-20261129-1200-v1/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

A two-player fighting game: Sari the wok chef vs Besi the scrap smith,
brawling over the Golden Stall in a night market. Best-of-3 rounds, 60-second
timer, super meter, stun and dizzy, chip damage, counter-hits, throws with
tech, juggles — and a match-up you can learn, because every move's startup,
recovery and range is printed in the game.

**How it plays:** pick a fighter each, pick a mode (2P local, vs CPU in 3
difficulties, or Training with hitbox display), then fight. Build meter to
unleash a super; read your opponent — counter-hits deal ×1.25 and throws
beat blocks, blocks beat strikes, strikes beat throws.

**Controls**
- P1: WASD move (S crouch, W jump) · J jab · K heavy · L ranged · J+K super · S+K throw · double-tap A/D dash
- P2: arrows move · 1 jab · 2 heavy · 3 ranged · 1+2 super · ↓+2 throw · double-tap ←/→ dash
- P pause · M mute · R rematch · Esc menu · mouse for menus

**Tech:** hand-rolled fighting engine (no engine, no dependencies), fixed
1/60s timestep, 6-frame input buffer, hitstop, screen shake, procedural
canvas art, WebAudio synth sounds, no network. Play it with
`node serve.ts` → http://localhost:8080.
