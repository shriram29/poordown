import { BOARD_LADDERS, BOARD_SNAKES, cellToXY } from '../../../lib/games/snake-and-ladder/board';
import PlayerToken from './PlayerToken';

const CELL_LIGHT = '#10311c';
const CELL_DARK = '#0c2716';
const GRID_LINE = 'rgba(45,120,70,0.35)';
const SNAKE_COLOR = '#E06B3A';
const LADDER_COLOR = '#d8b24a';
const TEXT_DIM = '#5a9068';

function Ladder({ from, to, cellSize }) {
  const a = cellToXY(from, cellSize);
  const b = cellToXY(to, cellSize);
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  // perpendicular unit vector for the two rails
  const px = -dy / len, py = dx / len;
  const half = cellSize * 0.18;
  const r1a = { x: a.x + px * half, y: a.y + py * half };
  const r1b = { x: b.x + px * half, y: b.y + py * half };
  const r2a = { x: a.x - px * half, y: a.y - py * half };
  const r2b = { x: b.x - px * half, y: b.y - py * half };

  const rungs = [];
  const count = Math.max(2, Math.round(len / (cellSize * 0.5)));
  for (let i = 1; i < count; i++) {
    const t = i / count;
    rungs.push(
      <line key={i}
        x1={r1a.x + (r1b.x - r1a.x) * t} y1={r1a.y + (r1b.y - r1a.y) * t}
        x2={r2a.x + (r2b.x - r2a.x) * t} y2={r2a.y + (r2b.y - r2a.y) * t}
        stroke={LADDER_COLOR} strokeWidth={Math.max(2, cellSize * 0.05)} strokeLinecap="round"
      />
    );
  }

  const rail = Math.max(2.5, cellSize * 0.06);
  return (
    <g opacity={0.92}>
      <line x1={r1a.x} y1={r1a.y} x2={r1b.x} y2={r1b.y} stroke={LADDER_COLOR} strokeWidth={rail} strokeLinecap="round" />
      <line x1={r2a.x} y1={r2a.y} x2={r2b.x} y2={r2b.y} stroke={LADDER_COLOR} strokeWidth={rail} strokeLinecap="round" />
      {rungs}
    </g>
  );
}

function Snake({ from, to, cellSize }) {
  const a = cellToXY(from, cellSize); // head
  const b = cellToXY(to, cellSize);   // tail
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len, py = dx / len;
  const bend = cellSize * 0.9;
  const mid1 = { x: a.x + dx * 0.33 + px * bend, y: a.y + dy * 0.33 + py * bend };
  const mid2 = { x: a.x + dx * 0.66 - px * bend, y: a.y + dy * 0.66 - py * bend };
  const path = `M ${a.x} ${a.y} C ${mid1.x} ${mid1.y}, ${mid2.x} ${mid2.y}, ${b.x} ${b.y}`;
  const headR = Math.max(5, cellSize * 0.2);

  return (
    <g opacity={0.95}>
      <path d={path} fill="none" stroke={SNAKE_COLOR} strokeWidth={Math.max(4, cellSize * 0.16)} strokeLinecap="round" />
      <path d={path} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={Math.max(1, cellSize * 0.04)} strokeLinecap="round" />
      <circle cx={a.x} cy={a.y} r={headR} fill={SNAKE_COLOR} stroke="#7a2d12" strokeWidth={1.5} />
      <circle cx={a.x - headR * 0.35} cy={a.y - headR * 0.3} r={headR * 0.2} fill="#1a0a04" />
      <circle cx={a.x + headR * 0.35} cy={a.y - headR * 0.3} r={headR * 0.2} fill="#1a0a04" />
    </g>
  );
}

export default function Board({ cellSize, players = [], animatingUuid, lastRoll, onAnimationDone, gameColor = '#3DBE5A' }) {
  const boardPx = cellSize * 10;

  const cells = [];
  for (let n = 1; n <= 100; n++) {
    const { x, y } = cellToXY(n, cellSize);
    const left = x - cellSize / 2;
    const top = y - cellSize / 2;
    const row = Math.floor((n - 1) / 10);
    const col = (() => {
      const idx = (n - 1) % 10;
      return row % 2 === 0 ? idx : 9 - idx;
    })();
    const shaded = (row + col) % 2 === 0;
    cells.push(
      <div key={n} style={{
        position: 'absolute', left, top, width: cellSize, height: cellSize,
        backgroundColor: shaded ? CELL_LIGHT : CELL_DARK,
        boxSizing: 'border-box', border: `1px solid ${GRID_LINE}`,
        display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-start',
      }}>
        <span style={{
          fontFamily: 'JetBrains Mono, monospace', fontSize: Math.max(7, cellSize * 0.2),
          color: n === 100 ? '#c8983a' : `${TEXT_DIM}99`, fontWeight: n === 100 ? 800 : 600,
          padding: '2px 0 0 3px', lineHeight: 1,
        }}>{n}</span>
        {n === 100 && (
          <span style={{ position: 'absolute', right: 3, bottom: 1, fontSize: cellSize * 0.4 }}>🏁</span>
        )}
      </div>
    );
  }

  // group players by cell for fan-out
  const byCell = {};
  players.forEach(p => {
    (byCell[p.position] = byCell[p.position] || []).push(p);
  });

  return (
    <div style={{
      position: 'relative', width: boardPx, height: boardPx, boxSizing: 'content-box',
      borderRadius: 10, overflow: 'visible',
      border: `3px solid ${gameColor}`,
      boxShadow: `0 0 40px rgba(61,190,90,0.25), 0 12px 36px rgba(0,0,0,0.5)`,
      backgroundColor: CELL_DARK,
    }}>
      {cells}

      <svg width={boardPx} height={boardPx} style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }}>
        {Object.entries(BOARD_LADDERS).map(([from, to]) => (
          <Ladder key={`L${from}`} from={Number(from)} to={to} cellSize={cellSize} />
        ))}
        {Object.entries(BOARD_SNAKES).map(([from, to]) => (
          <Snake key={`S${from}`} from={Number(from)} to={to} cellSize={cellSize} />
        ))}
      </svg>

      {/* START label in the off-board gutter */}
      <div style={{
        position: 'absolute',
        left: -cellSize * 0.5 - cellSize / 2,
        top: 9.5 * cellSize - cellSize * 0.32,
        width: cellSize, textAlign: 'center',
        fontFamily: 'Inter, sans-serif', fontSize: Math.max(8, cellSize * 0.2),
        fontWeight: 800, color: TEXT_DIM, letterSpacing: '0.5px',
        transform: 'rotate(-90deg)', transformOrigin: 'center',
      }}>START</div>

      {Object.values(byCell).flatMap(group =>
        group.map((p, i) => (
          <PlayerToken
            key={p.uuid}
            player={p}
            cellSize={cellSize}
            offsetIndex={i}
            offsetCount={group.length}
            animate={p.uuid === animatingUuid}
            lastRoll={p.uuid === animatingUuid ? lastRoll : null}
            onAnimationDone={p.uuid === animatingUuid ? onAnimationDone : undefined}
          />
        ))
      )}
    </div>
  );
}
