import { BOARD_LADDERS, BOARD_SNAKES } from './board';

const COLOR_PALETTE = ['#FF3B30', '#0A84FF', '#30D158', '#FFD60A', '#BF5AF2', '#32D2D0', '#FF9F0A', '#FF375F'];

export function makePlayer(uuid, name, color, token) {
  return { uuid, name, color, token, position: 0, isEliminated: false };
}

export function rollDie() {
  return Math.floor(Math.random() * 6) + 1; // 1-6
}

export function resolveMove(from, value, config) {
  const target = from + value;
  if (config.exactFinish && target > 100) {
    return { to: from, viaLadder: false, viaSnake: false, blocked: true };
  }
  let to = Math.min(target, 100);
  let viaLadder = false;
  let viaSnake = false;
  if (BOARD_LADDERS[to] != null) {
    to = BOARD_LADDERS[to];
    viaLadder = true;
  } else if (BOARD_SNAKES[to] != null) {
    to = BOARD_SNAKES[to];
    viaSnake = true;
  }
  return { to, viaLadder, viaSnake, blocked: false };
}

export function startGame(meta, lobbyPlayers, config) {
  const players = lobbyPlayers.map((p, i) =>
    makePlayer(p.uuid, p.name, COLOR_PALETTE[i % COLOR_PALETTE.length], p.token ?? null)
  );

  meta.set('phase', 'playing');
  meta.set('players', JSON.stringify(players));
  meta.set('currentPlayerIdx', 0);
  meta.set('consecutiveSixes', 0);
  meta.set('lastRoll', null);
  meta.set('winner', null);
  meta.set('config', JSON.stringify(config));
  meta.set('roundNum', meta.get('roundNum') ?? 1);
  if (meta.get('cumulativeWins') == null) meta.set('cumulativeWins', JSON.stringify({}));
}

export function applyRoll(meta) {
  const players = JSON.parse(meta.get('players') || '[]');
  const config = JSON.parse(meta.get('config') || '{"rollAgainOnSix":true,"exactFinish":true}');
  const idx = meta.get('currentPlayerIdx') ?? 0;
  const player = players[idx];
  if (!player) return;

  const value = rollDie();
  const from = player.position;

  let consecutiveSixes = meta.get('consecutiveSixes') ?? 0;
  let move;

  // Three consecutive sixes (this roll being the third) burns the turn.
  if (config.rollAgainOnSix && value === 6 && consecutiveSixes >= 2) {
    move = { to: from, viaLadder: false, viaSnake: false, blocked: true };
    consecutiveSixes = 0;
  } else {
    move = resolveMove(from, value, config);
    if (config.rollAgainOnSix && value === 6) {
      consecutiveSixes += 1;
    } else {
      consecutiveSixes = 0;
    }
  }

  player.position = move.to;
  players[idx] = player;

  meta.set('players', JSON.stringify(players));
  meta.set('consecutiveSixes', consecutiveSixes);
  meta.set(
    'lastRoll',
    JSON.stringify({
      by: player.uuid,
      value,
      from,
      to: move.to,
      viaSnake: move.viaSnake,
      viaLadder: move.viaLadder,
      blocked: move.blocked,
      ts: Date.now(),
    })
  );

  if (move.to === 100) {
    endGame(meta, player.uuid);
    return;
  }

  // Rolling a (valid, non-burning) 6 keeps the turn; otherwise advance.
  const keepTurn = config.rollAgainOnSix && value === 6 && consecutiveSixes > 0;
  if (!keepTurn) {
    nextTurn(meta);
  }
}

export function nextTurn(meta) {
  const players = JSON.parse(meta.get('players') || '[]');
  if (players.length === 0) return;
  let idx = meta.get('currentPlayerIdx') ?? 0;
  for (let i = 0; i < players.length; i++) {
    idx = (idx + 1) % players.length;
    if (!players[idx].isEliminated) break;
  }
  meta.set('currentPlayerIdx', idx);
  meta.set('consecutiveSixes', 0);
}

export function endGame(meta, winnerUuid) {
  const wins = JSON.parse(meta.get('cumulativeWins') || '{}');
  wins[winnerUuid] = (wins[winnerUuid] ?? 0) + 1;
  meta.set('cumulativeWins', JSON.stringify(wins));
  meta.set('winner', winnerUuid);
  meta.set('phase', 'game-over');
}

export function resetGame(meta) {
  const players = JSON.parse(meta.get('players') || '[]');
  const reset = players.map(p => ({ ...p, position: 0, isEliminated: false }));
  meta.set('players', JSON.stringify(reset));
  meta.set('phase', 'playing');
  meta.set('roundNum', (meta.get('roundNum') ?? 1) + 1);
  meta.set('lastRoll', null);
  meta.set('winner', null);
  meta.set('currentPlayerIdx', 0);
  meta.set('consecutiveSixes', 0);
}
