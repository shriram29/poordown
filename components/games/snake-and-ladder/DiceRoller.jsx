import { useEffect, useRef, useState } from 'react';

const PIP_LAYOUT = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DieFace({ value, color }) {
  const active = new Set(PIP_LAYOUT[value] || []);
  return (
    <div style={{
      width: 64, height: 64, borderRadius: 12,
      backgroundColor: '#f4f0e2', border: `3px solid ${color}`,
      boxShadow: '0 4px 12px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(0,0,0,0.06)',
      display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gridTemplateRows: 'repeat(3,1fr)',
      padding: 8, gap: 2, boxSizing: 'border-box',
    }}>
      {Array.from({ length: 9 }).map((_, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {active.has(i) && (
            <div style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: '#15281b' }} />
          )}
        </div>
      ))}
    </div>
  );
}

export default function DiceRoller({ value, rolling, canRoll, onRoll, gameColor = '#3DBE5A', gameGlow = 'rgba(61,190,90,0.4)', textDim = '#5a9068', panelBorder = 'rgba(45,120,70,0.45)' }) {
  const [face, setFace] = useState(value || 1);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (rolling) {
      intervalRef.current = setInterval(() => {
        setFace(Math.floor(Math.random() * 6) + 1);
      }, 80);
    } else {
      clearInterval(intervalRef.current);
      setFace(value || face || 1);
    }
    return () => clearInterval(intervalRef.current);
  }, [rolling, value]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <div style={{
        transition: 'transform 0.1s',
        transform: rolling ? 'rotate(8deg) scale(1.05)' : 'none',
        animation: rolling ? 'slTumble 0.6s linear infinite' : 'none',
      }}>
        <DieFace value={face} color={gameColor} />
      </div>
      <button
        onClick={canRoll ? onRoll : undefined}
        disabled={!canRoll}
        style={{
          width: 88, height: 64, borderRadius: 14,
          backgroundColor: canRoll ? gameColor : 'transparent',
          color: canRoll ? '#fff' : `${textDim}66`,
          border: canRoll ? 'none' : `2px solid ${panelBorder}66`,
          fontFamily: 'Nunito, sans-serif', fontSize: 18, fontWeight: 900, letterSpacing: '1px',
          cursor: canRoll ? 'pointer' : 'not-allowed',
          boxShadow: canRoll ? `0 4px 18px ${gameGlow}` : 'none',
          transition: 'transform 0.1s, background-color 0.2s',
        }}
        onMouseEnter={e => { if (canRoll) e.currentTarget.style.transform = 'scale(1.05)'; }}
        onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}
        onMouseDown={e => { if (canRoll) e.currentTarget.style.transform = 'scale(0.95)'; }}
      >
        ROLL
      </button>
    </div>
  );
}
