import { useEffect, useRef } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import { cellToXY } from '../../../lib/games/snake-and-ladder/board';
import { playHop, playLadder, playSnake } from '../../../lib/sound';

const TOKEN_EMOJI = {
  hat: '🎩', car: '🚗', dog: '🐶', iron: '🧲',
  ship: '🚢', boot: '👟', thimble: '🪡', wheelbarrow: '🛒',
};

function fanOffset(index, count) {
  if (count <= 1) return { dx: 0, dy: 0 };
  const r = Math.min(7 + count, 12);
  const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
  return { dx: Math.cos(angle) * r, dy: Math.sin(angle) * r };
}

export default function PlayerToken({
  player, cellSize, offsetIndex = 0, offsetCount = 1,
  animate, lastRoll, size, onAnimationDone,
}) {
  const controls = useAnimationControls();
  const playedTsRef = useRef(null);
  const tokenSize = size || Math.max(14, cellSize * 0.46);
  const { dx, dy } = fanOffset(offsetIndex, offsetCount);

  const pointAt = (cell) => {
    const { x, y } = cellToXY(cell, cellSize);
    return { x: x + dx - tokenSize / 2, y: y + dy - tokenSize / 2 };
  };

  useEffect(() => {
    if (!animate || !lastRoll) return;
    if (playedTsRef.current === lastRoll.ts) return;
    playedTsRef.current = lastRoll.ts;

    let cancelled = false;
    const { from, value, to, viaLadder, viaSnake, blocked } = lastRoll;

    const run = async () => {
      const stepEnd = blocked ? from : Math.min(from + value, 100);

      if (!blocked && stepEnd !== from) {
        let lastHopAt = 0;
        for (let cell = from + 1; cell <= stepEnd; cell++) {
          if (cancelled) return;
          const p = pointAt(cell);
          const now = Date.now();
          if (now - lastHopAt > 90) { playHop(); lastHopAt = now; }
          await controls.start({
            x: p.x,
            y: [p.y - tokenSize * 0.45, p.y],
            transition: { duration: 0.12, ease: 'easeOut' },
          });
        }
      }

      if (!blocked && (viaLadder || viaSnake) && to !== stepEnd) {
        if (cancelled) return;
        if (viaLadder) playLadder(); else playSnake();
        const p = pointAt(to);
        await controls.start({
          x: p.x, y: p.y,
          transition: { duration: 0.5, ease: 'easeInOut' },
        });
      }

      if (!cancelled && onAnimationDone) onAnimationDone();
    };

    run();
    return () => { cancelled = true; };
  }, [animate, lastRoll?.ts]);

  useEffect(() => {
    if (animate) return;
    const p = pointAt(player.position);
    controls.set({ x: p.x, y: p.y });
  }, [player.position, cellSize, offsetIndex, offsetCount, animate]);

  const initial = (() => {
    if (animate && lastRoll) {
      const p = pointAt(lastRoll.from);
      return { x: p.x, y: p.y };
    }
    const p = pointAt(player.position);
    return { x: p.x, y: p.y };
  })();

  return (
    <motion.div
      initial={initial}
      animate={controls}
      style={{
        position: 'absolute', top: 0, left: 0,
        width: tokenSize, height: tokenSize, borderRadius: '50%',
        backgroundColor: player.color,
        border: '2px solid rgba(255,255,255,0.85)',
        boxShadow: `0 2px 6px rgba(0,0,0,0.55), 0 0 0 1px ${player.color}66`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: tokenSize * 0.55, lineHeight: 1, zIndex: animate ? 30 : 10,
        pointerEvents: 'none', willChange: 'transform',
      }}
      title={player.name}
    >
      {TOKEN_EMOJI[player.token] || '🎲'}
    </motion.div>
  );
}
