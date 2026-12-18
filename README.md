# Tide & Talon — Duel of the Drowned Court

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/zeromix555/tide-and-talon/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/zeromix555/tide-and-talon/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original card duel, played in a desktop browser from static files with no network requests. The court sank a hundred years ago; its rival still deals. You bring a 30-card deck of four suits — ◆ Ember burns, ● Tide flows, ▲ Thorn holds, ★ Star falls — against the Drowned Rival, whose hand you can see only as card backs and whose intentions you read from the table.

Entry for the make.fun bounty: https://make.fun/bounty/best-card-game-20261218-0000

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Mouse plays everything: click a hand card to play it, click a glowing creature then its target to attack. Keyboard: `1`–`7` play cards, `←`/`→` + `Enter` choose, `E` ends the turn, `H` help, `M` mute. No network requests, no build step — `game/` is plain static files, and every game is seeded (`?seed=your-words`) so a duel can be replayed or shared.

## The game

- **A complete duel:** title screen with three difficulties (Squire ♥24, Knight ♥30, Drowned King ♥36), a full table — your hand face-up, the rival's as backs, both boards, life totals, mana, deck/discard counts, turn and score — and win and loss screens that recount the duel.
- **24 original cards:** 16 creatures and 8 spells across four suits told apart by colour *and* shape, each with readable mana cost, ⚔ attack, ♥ health and rules text. Keywords: 🛡 Guard (must be attacked first), ⚡ Swift (attacks at once), ♥ Drain (heals you), ✎ Draws.
- **Decisions every hand:** mana grows one per turn to 10; **Resonance** rewards playing beside a same-suit ally (+1/+1); spells blast, flood, heal, draw and buff; an empty deck means escalating fatigue.
- **A readable rival:** the AI plays its biggest affordable cards, removes your threats, floods back with Wildfire, heals when hurt, trades up when it can and goes for your life total when the table is clear — its Guard wall and open lanes tell you what is coming.
- **Painted and sounded in code:** parchment cards, sea-felt table and brass trim in CSS; WebAudio synth chimes per suit, hits, heals and win/loss stingers. No image or audio files at all.

## Layout

- `game/index.html` — the page shell; `game/style.css` — the drowned-court table, cards and screens.
- `game/src/cards.js` — the four suits, the 24-card pool and the 30-card court deck.
- `game/src/audio.js` — the WebAudio synth.
- `game/src/main.js` — the engine: seeded shuffle, turns, combat, the rival AI, rendering, input and the `?shot=` screenshot staging.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (mid-duel table, title, victory, defeat).

## License

MIT — see `LICENSE`.
