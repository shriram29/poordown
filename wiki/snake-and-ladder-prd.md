# PRD — Snake & Ladder (PoorDown)

> **Status:** Ready for build. This is a self-contained handoff doc. A builder agent should be able to implement the entire game from this file plus the existing codebase conventions. Read `CLAUDE.md` and skim `pages/flip-7/room/[code].js` + `lib/games/flip-7/state.js` first — Snake & Ladder follows the **Flip 7 pattern almost exactly**, just with a board instead of cards.

---

## 1. Overview

Snake & Ladder is the classic 100-cell race board game. 2–8 players take turns rolling a single die and moving their token along a 10×10 boustrophedon-numbered board. Ladders jump you up, snakes drag you down. First to land exactly on cell 100 wins.

It plugs into PoorDown's existing serverless multiplayer stack with **no new infrastructure**: Y.js + y-webrtc for P2P state sync, room codes, localStorage identity, the shared `GameShell`/`GameHeader`/`SoundControl` components, and the procedural Web Audio sound system.

- **Game ID:** `snake-and-ladder`
- **Display name:** `Snake & Ladder`
- **Players:** 2–8
- **Theme color:** `#3DBE5A` (green) · glow `rgba(61,190,90,0.35)` (snake-green, pairs with a board that's already in the palette family)

---

## 2. Goals & non-goals

**Goals**
- Faithful classic Snake & Ladder, multiplayer, hot-seat-free (each player on their own device).
- Smooth, readable token movement animation (step-by-step hop, then snake/ladder slide).
- Reuse the existing room/lobby/identity/sound/shell machinery — minimize net-new surface area.
- Mobile-friendly (the board must scale to fit small viewports).

**Non-goals**
- No AI/bot players.
- No persistence beyond a session (matches the rest of PoorDown — state lives in Y.js + localStorage only).
- No custom board editor in v1 (board layout is fixed; variants are config flags, see §6).
- No TypeScript. JavaScript only. Inline styles only. (Per `CLAUDE.md`.)

---

## 3. Game rules (the source of truth)

### Board
- 100 cells, numbered 1–100.
- **Boustrophedon ("ox-plow") layout**: cell 1 is bottom-left. Row 1 goes left→right (1–10). Row 2 sits above it and goes right→left (11–20). Row 3 left→right (21–30). And so on, so cell 100 ends up top-left.
- Players start **off the board at position 0** (not yet on cell 1).

### Standard snake & ladder positions (Milton Bradley classic — use these exact values)
```
Ladders (bottom → top):
  1 → 38,  4 → 14,  9 → 31,  21 → 42,  28 → 84,
  36 → 44, 51 → 67, 71 → 91, 80 → 100

Snakes (head → tail):
  16 → 6,  47 → 26, 49 → 11, 56 → 53, 62 → 19,
  64 → 60, 87 → 24, 93 → 73, 95 → 75, 98 → 78
```

### Turn flow
1. Active player rolls one die (1–6).
2. Token advances `diceValue` cells.
3. **Exact-finish rule (default):** if `position + diceValue > 100`, the token does **not** move (you must land exactly on 100). After the failed move, turn passes.
4. If the token lands on a **ladder bottom**, it climbs to the ladder top.
5. If the token lands on a **snake head**, it slides to the snake tail.
6. If the token lands exactly on **100**, that player wins → `phase: 'game-over'`.
7. **Roll-again-on-6 (default ON, configurable):** rolling a 6 grants another turn. Three consecutive 6s = no move that turn and turn passes (anti-stalling). Track `consecutiveSixes`.
8. Otherwise, turn passes to the next non-eliminated player (`currentPlayerIdx` advances, wrapping).

> A snake/ladder can chain visually but **not logically** — landing on a ladder top that is also a snake head does nothing extra (standard boards are designed so endpoints never collide; the classic set above has no collisions).

### Win / end conditions
- First player to land exactly on 100 wins. Game ends immediately (single-winner, no "play out the round").
- A "Play Again" flow resets positions to 0, keeps the same lobby, increments `roundNum`, and tracks cumulative wins per player (mirrors Flip 7's `cumulativeScores` → here `cumulativeWins`).

---

## 4. Architecture & file layout

Follow the established per-game convention exactly.

```
lib/games/snake-and-ladder/
  board.js     → BOARD_SNAKES, BOARD_LADDERS, cellToXY(), buildBoardData()
  state.js     → makePlayer, rollDie, resolveMove, startGame, applyRoll, nextTurn, endGame, resetGame

pages/snake-and-ladder/
  index.js          → lobby (create/join) — copy pages/flip-7/index.js, swap ids/colors/copy
  room/[code].js    → game room: Y.js setup + turn logic + UI assembly

components/games/snake-and-ladder/
  Board.jsx          → the 10×10 SVG/grid, snakes & ladders drawn on top
  PlayerToken.jsx    → a single animated token (absolute-positioned, animates between cells)
  DiceRoller.jsx     → animated die; enabled only on your turn
  TurnBanner.jsx     → "Your turn" / "Waiting for Alice" + last roll readout
```

Register the game in `pages/index.js` `GAMES` array (it currently has a disabled `ludo` entry — add `snake-and-ladder` similarly but `available: true`):
```js
{
  id: 'snake-and-ladder',
  name: 'Snake & Ladder',
  asset: '/assets/controller.svg', // or a new snake/ladder svg asset if added
  description: 'Roll, climb ladders, dodge snakes. First to land exactly on 100 wins. 2–8 players.',
  color: '#3DBE5A',
  glow: 'rgba(61,190,90,0.35)',
  available: true,
},
```

---

## 5. Multiplayer & state (Y.js)

**Reuse the Flip 7 networking setup verbatim.** In `pages/snake-and-ladder/room/[code].js`:

```js
const doc = new Y.Doc();
const signalingUrl = process.env.NEXT_PUBLIC_SIGNALING_URL || 'ws://localhost:4444';
const provider = new WebrtcProvider(`poordown-snake-and-ladder-${code}`, doc, {
  signaling: [signalingUrl],
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
  maxConns: 8,
});
provider.awareness.setLocalStateField('player', { uuid: identity.uuid });
```

### Y.js schema
```js
const meta   = doc.getMap('meta');           // serialized JSON game state
const yLobby = doc.getArray('lobbyPlayers');  // [{ uuid, name }] pre-game roster
```

`meta` keys:
```js
meta.set('hostId', uuid);
meta.set('phase', 'lobby' | 'playing' | 'game-over');
meta.set('players', JSON.stringify([
  { uuid, name, color, token, position: 0, isEliminated: false }
]));
meta.set('currentPlayerIdx', 0);
meta.set('lastRoll', JSON.stringify({
  by: uuid, value: 4, from: 12, to: 16, viaSnake: false, viaLadder: false, ts: Date.now()
}));   // null until first roll; drives the animation + sound on every client
meta.set('consecutiveSixes', 0);
meta.set('winner', null);          // uuid when phase === 'game-over'
meta.set('roundNum', 1);
meta.set('cumulativeWins', JSON.stringify({})); // { uuid: winCount }
meta.set('config', JSON.stringify({ rollAgainOnSix: true, exactFinish: true }));
```

### State-mutation model (matches card games — NOT strict host-authoritative)
The **active player's client** performs the roll, computes the result, and writes `players`, `lastRoll`, `currentPlayerIdx`, etc. into `meta`. All other clients `meta.observe(...)` and render. This mirrors how Flip 7/UNO mutate `meta` directly from the acting player. The host's only special role is starting the game and host-migration on disconnect (reuse existing pattern). Keep dice RNG client-side (`Math.random`) — this is a friendly game, no anti-cheat needed.

`lastRoll` is the animation trigger: when it changes, every client animates the moving token from `from` → `to` (with an intermediate snake/ladder slide if `viaSnake`/`viaLadder`).

### Disconnect / online tracking
Reuse the awareness `change` listener pattern (`onlineUuids` set, peer count). A player who disconnects mid-game is skipped on their turn after the existing grace period; do not block the game waiting on them. Host migration: lowest-`joinedAt` online player becomes host if current host drops (reuse existing helper / pattern).

---

## 6. Config / variants (v1 flags, default in parentheses)
- `rollAgainOnSix` (true) — rolling a 6 grants another roll; 3 sixes in a row burns the turn.
- `exactFinish` (true) — must land exactly on 100. If false, any roll ≥ the distance to 100 wins.

Surface these as toggles in the lobby (host-only, before `startGame`). Keep the UI minimal — two switches.

---

## 7. Core logic — `lib/games/snake-and-ladder/state.js`

Signatures to implement (pure functions where possible, following Flip 7's style):

```js
export function makePlayer(uuid, name, color, token) {
  return { uuid, name, color, token, position: 0, isEliminated: false };
}

export function rollDie() {
  return Math.floor(Math.random() * 6) + 1; // 1–6
}

// Returns { to, viaLadder, viaSnake } given a landing cell.
export function resolveMove(from, value, config) {
  const target = from + value;
  if (config.exactFinish && target > 100) return { to: from, viaLadder: false, viaSnake: false, blocked: true };
  let to = Math.min(target, 100);
  let viaLadder = false, viaSnake = false;
  if (BOARD_LADDERS[to] != null) { to = BOARD_LADDERS[to]; viaLadder = true; }
  else if (BOARD_SNAKES[to] != null) { to = BOARD_SNAKES[to]; viaSnake = true; }
  return { to, viaLadder, viaSnake, blocked: false };
}

export function startGame(meta, lobbyPlayers, config) { /* build players, phase=playing, idx=0, roundNum stays */ }

// Called by the active client. Mutates meta: updates the player, lastRoll, consecutiveSixes,
// then either keeps the turn (rolled 6) or advances it. Detects win → endGame.
export function applyRoll(meta) { /* ... */ }

export function nextTurn(meta) { /* advance currentPlayerIdx, skip eliminated/winner */ }

export function endGame(meta, winnerUuid) { /* phase=game-over, winner, bump cumulativeWins */ }

export function resetGame(meta) { /* positions→0, phase=playing, roundNum++, lastRoll=null */ }
```

`board.js`:
```js
export const BOARD_LADDERS = { 1:38, 4:14, 9:31, 21:42, 28:84, 36:44, 51:67, 71:91, 80:100 };
export const BOARD_SNAKES  = { 16:6, 47:26, 49:11, 56:53, 62:19, 64:60, 87:24, 93:73, 95:75, 98:78 };

// Map a cell number (1–100, or 0 = off-board start area) to grid coords for rendering.
// Boustrophedon: row = floor((n-1)/10) from bottom; even rows L→R, odd rows R→L.
export function cellToXY(cell, cellSize) { /* returns { x, y } pixel coords of cell center */ }
```

---

## 8. UI / UX

Assemble with the shared `GameShell` (props: `header`, `sidebar`, `tableArea`, `actionBar`, `overlay`, `rulesButton`, `cssAnimations`). Use `GameHeader` (room code, peer count, copy link, leave) and `ScoreboardSidebar` for the player list. Add `SoundControl` and `RulesButton`. All inline styles, dark theme.

### Color tokens (define as constants at top of room file, theme = green)
```js
const BG = '#07150c';
const SURFACE = '#0b2113';
const PANEL = '#10301b';
const PANEL_DARK = '#06120a';
const PANEL_BORDER = 'rgba(45,120,70,0.45)';
const TEXT = '#e8f0e0';
const TEXT_DIM = '#5a9068';
const GOLD = '#c8983a';
const GAME_COLOR = '#3DBE5A';
```

### Layout
- **Center (`tableArea`):** the board — a responsive square that fits within the available area (use a `useIsMobile` / container-measure pattern; the board must never overflow). On mobile it scales down; sidebar collapses (follow the existing scale/flex-collapse fix noted in the UI patterns memory).
- **Left (`sidebar`):** player list via `ScoreboardSidebar` — each row shows token emoji, name (host badge), current cell number, online dot, and a "← turn" marker on the active player. Cumulative wins shown as the score.
- **Bottom (`actionBar`):** `DiceRoller` (the die + ROLL button) + `TurnBanner`.
- **Overlay:** lobby (pre-game, host sees Start + variant toggles) and game-over (winner card + Play Again).

### The board (`Board.jsx`)
- Render a 10×10 grid. Each cell shows its number (dim in a corner) and alternating subtle shading for readability.
- Draw **ladders** as two parallel rails with rungs, and **snakes** as curved (SVG path, quadratic/cubic) bodies with a head at the source cell and tail at the destination — use the green theme + a contrasting snake color (e.g. warm orange/red `#E06B3A`) so they read against ladders.
- Cell 1 bottom-left, cell 100 top-left (boustrophedon). Label "START" near the off-board area and a flag/crown on 100.
- Use SVG overlaid on the grid (absolute-positioned `<svg>` sized to the board) for snakes/ladders; the grid itself can be CSS grid or SVG rects.

### Tokens (`PlayerToken.jsx`)
- One token per player, colored per `PLAYER_COLORS`, showing the player's emoji token.
- Absolute-positioned over the board using `cellToXY`. Multiple tokens on the same cell must **fan out / offset** (small radial scatter, ~6–10px) so they don't fully overlap.
- **Animation (the marquee feature):** on `lastRoll` change, animate the active token **hopping cell-by-cell** (`from`→`from+value`), ~120ms per hop with a small arc/bounce (Framer Motion or keyframes). Then, if `viaLadder`/`viaSnake`, a second **slide** tween along the ladder/snake to the final cell (~500ms, ease-in-out). Lock input (disable ROLL globally) until the animation settles, then commit/clear the "animating" UI flag. Drive timing off `lastRoll.ts` so late-joining/observing clients animate consistently.

### Dice (`DiceRoller.jsx`)
- A die face (CSS pip layout or SVG) that does a quick tumble animation on roll (~600ms shuffle showing random faces, then settles on `lastRoll.value`).
- ROLL button enabled **only** when `phase === 'playing'` && it's my turn && no animation in flight. Disabled state clearly greyed.

### Turn banner (`TurnBanner.jsx`)
- "🎲 Your turn — roll!" when active; "Waiting for {name}…" otherwise.
- Shows last result line: "{name} rolled a 6 — climbed a ladder to 38!" / "…hit a snake, slid to 6." / "…needs exactly {n} to finish."

### Lobby & game-over overlays
- **Lobby:** roster, share-link, host-only Start button (needs ≥2 players), variant toggles. Mirror Flip 7's lobby overlay.
- **Game-over:** winner's token + name, "🏆 Wins: N", confetti-ish celebratory motion, "Play Again" (host) → `resetGame`, "Leave".

---

## 9. Sound — `lib/sound.js`

Reuse existing exports (`playYourTurn`, `playRoundStart`, `playRoundEnd`, `setVolume`, `toggleMuted`) and **add** procedural Web Audio effects (NES-style, same `blip` helper, no audio assets):
- `playDiceRoll()` — rapid rising clicks/tumble (4–6 short blips ascending).
- `playHop()` — tiny tick per cell hop (optional, throttled so 6 hops don't get noisy).
- `playLadder()` — quick rising arpeggio (climb).
- `playSnake()` — descending downward slide (Bb→F→Eb chromatic drop, like `playBust`).
- `playWin()` — reuse/extend `playRoundEnd` victory jingle.

Trigger them off `lastRoll` transitions on every client. Respect existing mute/volume + autoplay-gesture handling.

---

## 10. Edge cases to handle
- **Win requires exact 100** (when `exactFinish`): a roll that overshoots → no move, turn passes, banner explains.
- **Three consecutive 6s** → forfeit the turn's movement, reset `consecutiveSixes`, pass turn.
- **Player disconnects mid-turn** → skip after grace period; never deadlock.
- **Host leaves** → migrate host (reuse existing election).
- **Player joins after `startGame`** → spectator until next `resetGame`/round (do not inject mid-game). Show them the live board.
- **Two tokens land on same cell** → visual fan-out, no logical interaction.
- **Snake/ladder endpoint collisions** → none in the classic set; `resolveMove` only applies one transform (ladder checked, else snake), never chains.
- **Rapid double-click ROLL** → guard with the in-flight animation lock + check `currentPlayerIdx` before writing.

---

## 11. Acceptance criteria
- [ ] `snake-and-ladder` appears on the landing page as available and routes to `/snake-and-ladder`.
- [ ] Two browser tabs can create/join the same room code and see each other in the lobby.
- [ ] Host starts a game with 2–8 players; non-hosts cannot start.
- [ ] On a turn, only the active player can roll; the die animates and settles on the rolled value; all clients see the same value.
- [ ] Token animates cell-by-cell, then slides up ladders / down snakes, on **all** clients.
- [ ] Ladders and snakes match the §3 standard positions exactly.
- [ ] Exact-finish and roll-again-on-6 rules behave per §3; toggles in lobby change behavior.
- [ ] First to exactly 100 wins; game-over overlay shows winner; Play Again resets and increments round + cumulative wins.
- [ ] Board scales to fit mobile viewport without overflow; sidebar collapses gracefully.
- [ ] Sounds fire for roll / ladder / snake / win and respect the mute/volume control.
- [ ] No console errors; clean disconnect (provider + doc destroyed on unmount).

---

## 12. Suggested build order (for sequencing sub-agents)
1. **Logic + board data** (`lib/games/snake-and-ladder/board.js`, `state.js`) — pure functions, unit-test `resolveMove` against the standard board.
2. **Lobby + room scaffold** — copy Flip 7's `index.js` and `room/[code].js`, wire Y.js, lobby overlay, register in landing `GAMES`. Get two tabs syncing a turn counter before any UI polish.
3. **Board + tokens rendering** (`Board.jsx`, `PlayerToken.jsx`) — static positions first via `cellToXY`.
4. **Dice + turn flow** (`DiceRoller.jsx`, `TurnBanner.jsx`) — hook ROLL → `applyRoll` → `meta` → observe.
5. **Animations** — hop + slide off `lastRoll`, input lock.
6. **Sound** — add effects to `lib/sound.js`, trigger on transitions.
7. **Game-over + Play Again**, variant toggles, mobile scaling, polish pass.

Each step should be runnable (`npm run dev`, two tabs) before moving on.
