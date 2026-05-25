import Head from 'next/head';
import { useRouter } from 'next/router';
import { useState, useEffect, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { startGame, applyRoll, resetGame, nextTurn } from '../../../lib/games/snake-and-ladder/state';
import GameHeader from '../../../components/card-game/GameHeader';
import RulesButton from '../../../components/card-game/RulesButton';
import SoundControl from '../../../components/card-game/SoundControl';
import Board from '../../../components/games/snake-and-ladder/Board';
import DiceRoller from '../../../components/games/snake-and-ladder/DiceRoller';
import TurnBanner from '../../../components/games/snake-and-ladder/TurnBanner';
import { playDiceRoll, playYourTurn, playWin } from '../../../lib/sound';

const GAME_COLOR = '#3DBE5A';
const GAME_GLOW = 'rgba(61,190,90,0.4)';

const BG = '#07150c';
const SURFACE = '#0b2113';
const PANEL = '#10301b';
const PANEL_DARK = '#06120a';
const PANEL_BORDER = 'rgba(45,120,70,0.45)';
const TEXT = '#e8f0e0';
const TEXT_DIM = '#5a9068';
const GOLD = '#c8983a';

const TOKEN_EMOJI = {
  hat: '🎩', car: '🚗', dog: '🐶', iron: '🧲',
  ship: '🚢', boot: '👟', thimble: '🪡', wheelbarrow: '🛒',
};

const RULES_SECTIONS = [
  { title: 'Goal', body: 'Be the first to land your token exactly on cell 100.' },
  { title: 'Rolling', body: 'On your turn, press ROLL. Your token advances by the dice value, hopping cell by cell.' },
  { title: 'Ladders', body: 'Land on the bottom of a ladder and climb to the top — a shortcut up the board.' },
  { title: 'Snakes', body: 'Land on a snake head and slide down to its tail. Bad luck!' },
  { title: 'Exact Finish', body: 'By default you must land exactly on 100. Overshoot and your token stays put; turn passes.' },
  { title: 'Roll Again on 6', body: 'By default, rolling a 6 grants another roll. Three sixes in a row burns the turn (anti-stalling).' },
];

function VariantToggle({ on, onToggle, label, desc, disabled }) {
  return (
    <button
      onClick={disabled ? undefined : onToggle}
      disabled={disabled}
      style={{
        width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 12,
        backgroundColor: SURFACE, border: `1px solid ${PANEL_BORDER}`, borderRadius: 10,
        padding: '10px 12px', cursor: disabled ? 'default' : 'pointer', marginBottom: 8,
      }}
    >
      <div style={{
        width: 38, height: 22, borderRadius: 11, flexShrink: 0,
        backgroundColor: on ? GAME_COLOR : '#1c3d28', position: 'relative',
        transition: 'background-color 0.2s', opacity: disabled ? 0.5 : 1,
      }}>
        <div style={{
          position: 'absolute', top: 2, left: on ? 18 : 2, width: 18, height: 18, borderRadius: '50%',
          backgroundColor: '#fff', transition: 'left 0.2s',
        }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, fontWeight: 700, color: TEXT }}>{label}</div>
        <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, color: TEXT_DIM }}>{desc}</div>
      </div>
    </button>
  );
}

function Sidebar({ players, currentPlayerIdx, myUuid, cumulativeWins, onlineUuids, hostId, horizontal }) {
  return (
    <div style={{
      width: horizontal ? '100%' : 200, flexShrink: 0, boxSizing: 'border-box',
      backgroundColor: PANEL_DARK,
      borderRight: horizontal ? 'none' : `1px solid ${PANEL_BORDER}`,
      borderTop: horizontal ? `1px solid ${PANEL_BORDER}` : 'none',
      display: 'flex', flexDirection: 'column',
      overflowY: 'auto', padding: '16px 0',
    }}>
      <div style={{ padding: '0 14px 12px' }}>
        <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 9, fontWeight: 700, color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '1.2px', margin: '0 0 10px 0' }}>
          Players
        </p>
        {players.map((p, i) => {
          const active = i === currentPlayerIdx;
          const offline = onlineUuids && !onlineUuids.has(p.uuid);
          return (
            <div key={p.uuid} style={{
              display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6,
              padding: '6px 8px', borderRadius: 8,
              backgroundColor: active ? `${p.color}22` : 'transparent',
              border: `1px solid ${active ? p.color : 'transparent'}`,
            }}>
              <span style={{
                width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
                backgroundColor: p.color, border: '1.5px solid rgba(255,255,255,0.7)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12,
              }}>{TOKEN_EMOJI[p.token] || '🎲'}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{
                    fontFamily: 'Inter, sans-serif', fontSize: 12, color: p.uuid === myUuid ? TEXT : TEXT_DIM,
                    fontWeight: p.uuid === myUuid ? 700 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>{p.name}</span>
                  {p.uuid === hostId && <span style={{ fontSize: 8, color: GAME_COLOR, fontWeight: 700 }}>H</span>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: GOLD }}>cell {p.position}</span>
                  <span style={{ fontFamily: 'Inter, sans-serif', fontSize: 9, color: TEXT_DIM }}>· {cumulativeWins[p.uuid] || 0}🏆</span>
                </div>
              </div>
              {offline
                ? <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: '#ff4d56', flexShrink: 0 }} title="offline" />
                : <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: '#30D158', flexShrink: 0 }} title="online" />}
              {active && <span style={{ fontFamily: 'Inter, sans-serif', fontSize: 9, color: p.color, fontWeight: 700, flexShrink: 0 }}>←</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MoveLog({ entries, players, horizontal }) {
  const scrollRef = useRef(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);

  return (
    <div style={{
      flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column',
      backgroundColor: PANEL_DARK, border: `1px solid ${PANEL_BORDER}`, borderRadius: 12,
      overflow: 'hidden',
    }}>
      <div style={{ padding: '8px 12px', borderBottom: `1px solid ${PANEL_BORDER}` }}>
        <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 9, fontWeight: 700, color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '1.2px', margin: 0 }}>Log</p>
      </div>
      <div ref={scrollRef} style={{
        flex: 1, minHeight: 0, overflowY: 'auto', padding: '8px 12px',
        display: 'flex', flexDirection: 'column', gap: 5,
      }}>
        {entries.length === 0 && (
          <span style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, color: `${TEXT_DIM}66` }}>No moves yet…</span>
        )}
        {entries.map((e) => {
          const p = players.find(pl => pl.uuid === e.by);
          const color = e.color || p?.color || TEXT_DIM;
          return (
            <div key={e.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 6, lineHeight: 1.3 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: color, flexShrink: 0, marginTop: 5 }} />
              <span style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, color: e.tone === 'ladder' ? GOLD : e.tone === 'snake' ? '#E06B3A' : e.tone === 'system' ? TEXT_DIM : TEXT }}>
                {e.text}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function useElementSize() {
  const elRef = useRef(null);
  const roRef = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const measure = useCallback(() => {
    const el = elRef.current;
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    setSize(prev => (prev.w === w && prev.h === h ? prev : { w, h }));
  }, []);

  // Callback ref: wire up the ResizeObserver exactly when the node mounts,
  // and measure immediately (handles the lobby→playing transition where the
  // measured element doesn't exist until the playing phase renders).
  const ref = useCallback((node) => {
    if (roRef.current) {
      roRef.current.disconnect();
      roRef.current = null;
    }
    elRef.current = node;
    if (!node) return;
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => measure());
      ro.observe(node);
      roRef.current = ro;
    }
  }, [measure]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  return [ref, size, measure];
}

function useViewport() {
  const [vp, setVp] = useState({ w: 1024, h: 768 });
  useEffect(() => {
    const check = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  return vp;
}

export default function SnakeLadderRoom() {
  const router = useRouter();
  const { code } = router.query;
  const vp = useViewport();

  const [myUuid, setMyUuid] = useState(null);
  const [peers, setPeers] = useState(0);
  const [copied, setCopied] = useState(false);
  const [lobbyPlayers, setLobbyPlayers] = useState([]);
  const [showRules, setShowRules] = useState(false);
  const [onlineUuids, setOnlineUuids] = useState(null);
  const [disconnectTimes, setDisconnectTimes] = useState({});
  const [animating, setAnimating] = useState(false);
  const [diceRolling, setDiceRolling] = useState(false);
  const [moveLog, setMoveLog] = useState([]);
  const [boardRef, boardArea] = useElementSize();
  const [variants, setVariants] = useState({ rollAgainOnSix: true, exactFinish: true });
  const [gameState, setGameState] = useState({
    phase: 'connecting', players: [], currentPlayerIdx: 0,
    lastRoll: null, consecutiveSixes: 0, winner: null, roundNum: 1,
    cumulativeWins: {}, config: { rollAgainOnSix: true, exactFinish: true }, hostId: null,
  });

  const metaRef = useRef(null);
  const yLobbyRef = useRef(null);
  const disconnectTimesRef = useRef({});
  const hasJoinedRef = useRef(false);
  const lastAnimatedTsRef = useRef(null);
  const soundPrevRef = useRef(null);
  const loggedRollTsRef = useRef(null);
  const loggedRoundRef = useRef(null);
  const loggedWinnerRef = useRef(null);

  useEffect(() => {
    if (!code || typeof window === 'undefined') return;

    const stored = localStorage.getItem('poordown_identity');
    const identity = stored ? JSON.parse(stored) : null;
    if (!identity) {
      localStorage.setItem('poordown_redirect', window.location.pathname + window.location.search);
      router.push('/');
      return;
    }
    setMyUuid(identity.uuid);

    const isHost = new URLSearchParams(window.location.search).get('host') === 'true';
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
    provider.awareness.on('change', () => {
      const states = Array.from(provider.awareness.getStates().values());
      const onlineSet = new Set(states.filter(s => s.player?.uuid).map(s => s.player.uuid));
      setOnlineUuids(onlineSet);
      setPeers(states.filter(s => s.player?.uuid && s.player.uuid !== identity.uuid).length);

      const lobbyAll = yLobbyRef.current ? yLobbyRef.current.toArray() : [];
      const now = Date.now();
      const next = { ...disconnectTimesRef.current };
      for (const p of lobbyAll) {
        if (!onlineSet.has(p.uuid) && !next[p.uuid]) next[p.uuid] = now;
      }
      for (const uuid of Object.keys(next)) {
        if (onlineSet.has(uuid)) delete next[uuid];
      }
      disconnectTimesRef.current = next;
      setDisconnectTimes(next);
    });

    const meta = doc.getMap('meta');
    const yLobby = doc.getArray('lobbyPlayers');
    metaRef.current = meta;
    yLobbyRef.current = yLobby;

    if (isHost && !meta.get('hostId')) {
      meta.set('hostId', identity.uuid);
      meta.set('phase', 'lobby');
      meta.set('cumulativeWins', '{}');
      meta.set('roundNum', 1);
      meta.set('config', JSON.stringify({ rollAgainOnSix: true, exactFinish: true }));
    }

    if (!hasJoinedRef.current) {
      hasJoinedRef.current = true;
      const existing = yLobby.toArray();
      if (!existing.find(p => p.uuid === identity.uuid)) {
        yLobby.push([{ uuid: identity.uuid, name: identity.name, token: identity.token }]);
      }
    }

    const syncMeta = () => {
      setGameState({
        phase: meta.get('phase') || (isHost ? 'lobby' : 'connecting'),
        players: JSON.parse(meta.get('players') || '[]'),
        currentPlayerIdx: meta.get('currentPlayerIdx') ?? 0,
        lastRoll: meta.get('lastRoll') ? JSON.parse(meta.get('lastRoll')) : null,
        consecutiveSixes: meta.get('consecutiveSixes') ?? 0,
        winner: meta.get('winner') || null,
        roundNum: meta.get('roundNum') ?? 1,
        cumulativeWins: JSON.parse(meta.get('cumulativeWins') || '{}'),
        config: JSON.parse(meta.get('config') || '{"rollAgainOnSix":true,"exactFinish":true}'),
        hostId: meta.get('hostId') || null,
      });
    };

    const syncLobby = () => {
      const all = yLobby.toArray();
      const seen = new Set();
      setLobbyPlayers(all.filter(p => {
        if (seen.has(p.uuid)) return false;
        seen.add(p.uuid);
        return true;
      }));
    };

    meta.observe(syncMeta);
    yLobby.observe(syncLobby);
    syncMeta();
    syncLobby();

    return () => {
      meta.unobserve(syncMeta);
      yLobby.unobserve(syncLobby);
      provider.destroy();
      doc.destroy();
    };
  }, [code]);

  // Sync local variant toggles from synced config (so non-hosts see them)
  useEffect(() => {
    if (gameState.phase === 'lobby' || gameState.phase === 'connecting') {
      setVariants(gameState.config);
    }
  }, [gameState.config, gameState.phase]);

  // Animation orchestration: when lastRoll.ts changes, lock input and play dice.
  useEffect(() => {
    const lr = gameState.lastRoll;
    if (!lr || gameState.phase === 'connecting' || gameState.phase === 'lobby') return;
    if (lastAnimatedTsRef.current === lr.ts) return;
    lastAnimatedTsRef.current = lr.ts;

    setAnimating(true);
    setDiceRolling(true);
    playDiceRoll();
    const t = setTimeout(() => setDiceRolling(false), 600);
    // Safety: clear the lock even if onAnimationDone never fires (token unmounts, etc.)
    const safety = setTimeout(() => setAnimating(false), 4000);
    return () => { clearTimeout(t); clearTimeout(safety); };
  }, [gameState.lastRoll?.ts, gameState.phase]);

  const handleAnimationDone = useCallback(() => {
    setAnimating(false);
  }, []);

  // Move log: accumulate a client-side entry whenever a new roll (by ts) arrives.
  useEffect(() => {
    const lr = gameState.lastRoll;
    if (!lr || gameState.phase === 'connecting' || gameState.phase === 'lobby') return;
    if (loggedRollTsRef.current === lr.ts) return;
    loggedRollTsRef.current = lr.ts;

    const p = gameState.players.find(pl => pl.uuid === lr.by);
    const who = p?.name || 'Player';
    const emoji = TOKEN_EMOJI[p?.token] || '🎲';
    let text, tone = 'roll';
    if (lr.blocked) {
      text = `${emoji} ${who} rolled ${lr.value} — needs exactly ${100 - lr.from} to finish`;
    } else if (lr.viaLadder) {
      text = `${emoji} ${who} rolled ${lr.value}, climbed a ladder to ${lr.to}!`;
      tone = 'ladder';
    } else if (lr.viaSnake) {
      text = `${emoji} ${who} rolled ${lr.value}, hit a snake — slid to ${lr.to}`;
      tone = 'snake';
    } else {
      text = `${emoji} ${who} rolled ${lr.value} → ${lr.to}`;
    }
    setMoveLog(prev => [...prev, { id: `r${lr.ts}`, by: lr.by, color: p?.color, text, tone }].slice(-100));
  }, [gameState.lastRoll?.ts, gameState.phase, gameState.players]);

  // Move log: round + game-over system entries.
  useEffect(() => {
    if (gameState.phase === 'playing' && loggedRoundRef.current !== gameState.roundNum) {
      loggedRoundRef.current = gameState.roundNum;
      loggedWinnerRef.current = null;
      setMoveLog(prev => [...prev, { id: `round${gameState.roundNum}`, by: null, text: `Round ${gameState.roundNum} started`, tone: 'system' }].slice(-100));
    }
    if (gameState.phase === 'game-over' && gameState.winner && loggedWinnerRef.current !== gameState.winner) {
      loggedWinnerRef.current = gameState.winner;
      const w = gameState.players.find(pl => pl.uuid === gameState.winner);
      setMoveLog(prev => [...prev, { id: `win${gameState.roundNum}`, by: gameState.winner, color: w?.color, text: `🏆 ${w?.name || 'Player'} reached 100 and wins!`, tone: 'ladder' }].slice(-100));
    }
  }, [gameState.phase, gameState.roundNum, gameState.winner, gameState.players]);

  // Sound: my-turn chime + win jingle on transitions
  useEffect(() => {
    if (!myUuid) return;
    const { phase, players, currentPlayerIdx, winner } = gameState;
    const active = players[currentPlayerIdx];
    const myTurn = phase === 'playing' && active?.uuid === myUuid;
    const snapshot = { phase, myTurn, winner };
    const prev = soundPrevRef.current;
    soundPrevRef.current = snapshot;
    if (!prev) return;

    if (phase === 'game-over' && prev.phase !== 'game-over') playWin();
    if (myTurn && !prev.myTurn && phase === 'playing') playYourTurn();
  }, [gameState, myUuid]);

  useEffect(() => {
    const refresh = () => {
      const stored = localStorage.getItem('poordown_active_room');
      if (!stored) return;
      try {
        const room = JSON.parse(stored);
        localStorage.setItem('poordown_active_room', JSON.stringify({ ...room, lastSeen: Date.now() }));
      } catch {}
    };
    refresh();
    const interval = setInterval(refresh, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const handleStart = useCallback(() => {
    const meta = metaRef.current;
    const yLobby = yLobbyRef.current;
    if (!meta || !yLobby) return;
    const all = yLobby.toArray();
    const seen = new Set();
    const unique = all.filter(p => { if (seen.has(p.uuid)) return false; seen.add(p.uuid); return true; });
    if (unique.length < 2) return;
    startGame(meta, unique, variants);
  }, [variants]);

  const handleRoll = useCallback(() => {
    const meta = metaRef.current;
    if (!meta || !myUuid) return;
    if (animating) return;
    const players = JSON.parse(meta.get('players') || '[]');
    const idx = meta.get('currentPlayerIdx') ?? 0;
    if (players[idx]?.uuid !== myUuid) return; // double-click / not-my-turn guard
    if (meta.get('phase') !== 'playing') return;
    applyRoll(meta);
  }, [myUuid, animating]);

  const handlePlayAgain = useCallback(() => {
    const meta = metaRef.current;
    if (!meta) return;
    resetGame(meta);
  }, []);

  const handleToggleVariant = useCallback((key) => {
    setVariants(v => {
      const next = { ...v, [key]: !v[key] };
      const meta = metaRef.current;
      if (meta) meta.set('config', JSON.stringify(next));
      return next;
    });
  }, []);

  // Host: skip a disconnected player's turn so the game never deadlocks
  useEffect(() => {
    if (myUuid !== gameState.hostId || gameState.phase !== 'playing' || !onlineUuids) return;
    if (animating) return;
    const current = gameState.players[gameState.currentPlayerIdx];
    if (!current) return;
    if (onlineUuids.has(current.uuid)) return;
    const ts = disconnectTimesRef.current[current.uuid];
    if (!ts || Date.now() - ts < 8000) return;
    const meta = metaRef.current;
    if (meta) nextTurn(meta);
  }, [myUuid, gameState.hostId, gameState.phase, gameState.players, gameState.currentPlayerIdx, onlineUuids, animating, disconnectTimes]);

  // Host migration: if current host is offline, lowest-index online lobby player takes over
  useEffect(() => {
    if (!onlineUuids || !myUuid) return;
    const meta = metaRef.current;
    if (!meta) return;
    const host = gameState.hostId;
    if (host && onlineUuids.has(host)) return;
    const candidate = lobbyPlayers.find(p => onlineUuids.has(p.uuid));
    if (candidate && candidate.uuid === myUuid) {
      meta.set('hostId', myUuid);
    }
  }, [onlineUuids, gameState.hostId, lobbyPlayers, myUuid]);

  const copyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/snake-and-ladder/room/${code}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const { phase, players, currentPlayerIdx, lastRoll, winner, roundNum, cumulativeWins, hostId } = gameState;
  const isHost = myUuid === hostId;
  const activePlayer = players[currentPlayerIdx];
  const isMyTurn = phase === 'playing' && activePlayer?.uuid === myUuid;
  const canRoll = isMyTurn && !animating;
  const winnerPlayer = winner ? (players.find(p => p.uuid === winner) || lobbyPlayers.find(p => p.uuid === winner)) : null;
  const lastRollName = lastRoll ? (players.find(p => p.uuid === lastRoll.by)?.name || 'Player') : null;
  const animatingUuid = animating && lastRoll ? lastRoll.by : null;

  // ── LOBBY ──
  if (phase === 'connecting' || phase === 'lobby') {
    const canStart = isHost && lobbyPlayers.length >= 2;
    return (
      <>
        <Head><title>Room {code} — Snake &amp; Ladder</title></Head>
        <div style={{ minHeight: '100vh', backgroundColor: BG, display: 'flex', flexDirection: 'column' }}>
          <GameHeader
            onLeave={() => router.push('/snake-and-ladder')}
            icon={<span style={{ fontSize: 18 }}>🐍</span>}
            name={<>Snake <span style={{ color: GAME_COLOR }}>&amp;</span> Ladder</>}
            code={code} copied={copied} onCopy={copyLink} peers={peers}
            panelDark={PANEL_DARK} panelBorder={PANEL_BORDER} text={TEXT} textDim={TEXT_DIM} gameColor={GAME_COLOR} gold={GOLD} surface={SURFACE}
          />
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <div style={{ width: '100%', maxWidth: 420 }}>
              <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>🪜🐍</div>
                <h2 style={{ fontFamily: 'Nunito, sans-serif', fontWeight: '800', fontSize: 22, color: TEXT, margin: '0 0 4px 0' }}>
                  {phase === 'connecting' ? 'Connecting...' : 'Waiting for players'}
                </h2>
                <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, color: TEXT_DIM, margin: 0 }}>
                  Share the room code · Need 2+ to start
                </p>
              </div>

              <div style={{ backgroundColor: PANEL, borderRadius: 16, border: `1px solid ${PANEL_BORDER}`, padding: '16px', marginBottom: 12 }}>
                {lobbyPlayers.map((p, i) => (
                  <div key={p.uuid} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', backgroundColor: SURFACE, borderRadius: 10, border: `1px solid ${PANEL_BORDER}`, marginBottom: i < lobbyPlayers.length - 1 ? 6 : 0 }}>
                    <span style={{ fontSize: 18 }}>{TOKEN_EMOJI[p.token] || '🎲'}</span>
                    <span style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: TEXT, fontWeight: p.uuid === myUuid ? '700' : '400', flex: 1 }}>{p.name}</span>
                    {p.uuid === hostId && <span style={{ fontFamily: 'Inter, sans-serif', fontSize: 10, color: GAME_COLOR, fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Host</span>}
                    {p.uuid === myUuid && p.uuid !== hostId && <span style={{ fontFamily: 'Inter, sans-serif', fontSize: 10, color: TEXT_DIM }}>you</span>}
                  </div>
                ))}
                {lobbyPlayers.length === 0 && (
                  <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, color: `${TEXT_DIM}55`, textAlign: 'center', margin: 0 }}>Connecting...</p>
                )}
              </div>

              {isHost && (
                <div style={{ backgroundColor: PANEL, borderRadius: 14, border: `1px solid ${PANEL_BORDER}`, padding: '12px 14px 4px', marginBottom: 12 }}>
                  <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 9, fontWeight: 700, color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '1.2px', margin: '0 0 10px 0' }}>Variants</p>
                  <VariantToggle on={variants.rollAgainOnSix} onToggle={() => handleToggleVariant('rollAgainOnSix')} label="Roll again on 6" desc="A 6 grants another roll (3 in a row burns the turn)" />
                  <VariantToggle on={variants.exactFinish} onToggle={() => handleToggleVariant('exactFinish')} label="Exact finish" desc="Must land exactly on 100 to win" />
                </div>
              )}

              {isHost ? (
                <button onClick={handleStart} disabled={!canStart}
                  style={{ width: '100%', padding: '14px', backgroundColor: canStart ? GAME_COLOR : 'rgba(61,190,90,0.12)', color: canStart ? '#fff' : 'rgba(127,207,149,0.35)', border: 'none', borderRadius: 12, fontFamily: 'Inter, sans-serif', fontSize: 15, fontWeight: '700', cursor: canStart ? 'pointer' : 'not-allowed', boxShadow: canStart ? `0 4px 16px ${GAME_GLOW}` : 'none' }}>
                  {canStart ? 'Start Game →' : `Need ${Math.max(0, 2 - lobbyPlayers.length)} more player${lobbyPlayers.length === 1 ? '' : 's'}`}
                </button>
              ) : (
                <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, color: GAME_COLOR, textAlign: 'center' }}>Waiting for host to start...</p>
              )}
            </div>
          </div>
        </div>
        <SoundControl gameColor={GAME_COLOR} panel={PANEL} panelBorder={PANEL_BORDER} textDim={TEXT_DIM} text={TEXT} />
      </>
    );
  }

  // ── PLAYING ──
  const stacked = vp.w < 820;
  const PAD = stacked ? 16 : 20;
  const GUTTER = 1; // ~1 cell of off-board space on the left for the START label
  const availW = Math.max(0, (boardArea.w || 0) - PAD * 2);
  const availH = Math.max(0, (boardArea.h || 0) - PAD * 2);
  const cellSize = availW > 0 && availH > 0
    ? Math.max(24, Math.floor(Math.min(availW / (10 + GUTTER), availH / 10)))
    : 32;
  const boardSide = cellSize * 10;
  const gutterPx = cellSize * GUTTER;

  const header = (
    <GameHeader
      onLeave={() => router.push('/snake-and-ladder')}
      icon={<span style={{ fontSize: 18 }}>🐍</span>}
      name={<>Snake <span style={{ color: GAME_COLOR }}>&amp;</span> Ladder</>}
      roundLabel={`Round ${roundNum}`}
      code={code} copied={copied} onCopy={copyLink} peers={peers}
      panelDark={PANEL_DARK} panelBorder={PANEL_BORDER} text={TEXT} textDim={TEXT_DIM} gameColor={GAME_COLOR} gold={GOLD} surface={SURFACE}
    />
  );

  const boardColumn = (
    <div ref={boardRef} style={{
      flex: 1, minWidth: 0, minHeight: 0,
      ...(stacked ? { height: '60vh' } : {}),
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden', padding: PAD, boxSizing: 'border-box',
    }}>
      <div style={{
        width: boardSide, height: boardSide, flexShrink: 0,
        marginLeft: gutterPx,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Board
          cellSize={cellSize}
          players={players}
          animatingUuid={animatingUuid}
          lastRoll={lastRoll}
          onAnimationDone={handleAnimationDone}
          gameColor={GAME_COLOR}
        />
      </div>
    </div>
  );

  const rightPanel = (
    <div style={{
      width: stacked ? '100%' : 280, flexShrink: 0, boxSizing: 'border-box',
      backgroundColor: PANEL_DARK,
      borderLeft: stacked ? 'none' : `1px solid ${PANEL_BORDER}`,
      borderTop: stacked ? `1px solid ${PANEL_BORDER}` : 'none',
      display: 'flex', flexDirection: 'column', gap: 12, padding: 14,
      minHeight: stacked ? 0 : undefined, height: stacked ? 'auto' : '100%',
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        <DiceRoller
          value={lastRoll?.value}
          rolling={diceRolling}
          canRoll={canRoll}
          onRoll={handleRoll}
          gameColor={GAME_COLOR} gameGlow={GAME_GLOW} textDim={TEXT_DIM} panelBorder={PANEL_BORDER}
        />
        <TurnBanner
          isMyTurn={isMyTurn}
          activeName={activePlayer?.name}
          lastRoll={lastRoll}
          lastRollName={lastRollName}
          gameColor={GAME_COLOR} text={TEXT} textDim={TEXT_DIM} gold={GOLD}
        />
      </div>
      <MoveLog entries={moveLog} players={players} horizontal={stacked} />
    </div>
  );

  const leftSidebar = (
    <Sidebar players={players} currentPlayerIdx={currentPlayerIdx} myUuid={myUuid} cumulativeWins={cumulativeWins} onlineUuids={onlineUuids} hostId={hostId} horizontal={stacked} />
  );

  const body = stacked ? (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
      {boardColumn}
      {leftSidebar}
      {rightPanel}
    </div>
  ) : (
    <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', overflow: 'hidden' }}>
      {leftSidebar}
      {boardColumn}
      {rightPanel}
    </div>
  );

  const cssAnimations = `
    @keyframes slTumble {
      0% { transform: rotate(0deg) scale(1.05); }
      100% { transform: rotate(360deg) scale(1.05); }
    }
  `;

  if (phase === 'playing') {
    return (
      <>
        <Head><title>Room {code} — Snake &amp; Ladder</title></Head>
        <div style={{ height: '100vh', maxHeight: '100dvh', backgroundColor: BG, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {header}
          {body}
        </div>
        <RulesButton open={showRules} onToggle={() => setShowRules(v => !v)} onClose={() => setShowRules(false)} sections={RULES_SECTIONS} gameColor={GAME_COLOR} panel={PANEL} panelBorder={PANEL_BORDER} textDim={TEXT_DIM} text={TEXT} />
        <style>{cssAnimations}</style>
        <SoundControl gameColor={GAME_COLOR} panel={PANEL} panelBorder={PANEL_BORDER} textDim={TEXT_DIM} text={TEXT} />
      </>
    );
  }

  // ── GAME OVER ──
  if (phase === 'game-over') {
    const sorted = Object.entries(cumulativeWins).sort(([, a], [, b]) => b - a);
    return (
      <>
        <Head><title>Game Over — Snake &amp; Ladder</title></Head>
        <div style={{ minHeight: '100vh', backgroundColor: BG, display: 'flex', flexDirection: 'column' }}>
          {header}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 20px' }}>
            <div style={{ maxWidth: 440, width: '100%', textAlign: 'center' }}>
              <div style={{ fontSize: 56, marginBottom: 4, animation: 'slTumble 1.4s ease-in-out infinite' }}>{TOKEN_EMOJI[winnerPlayer?.token] || '🏆'}</div>
              <div style={{ fontSize: 28, marginBottom: 6 }}>🏆</div>
              <h1 style={{ fontFamily: 'Nunito, sans-serif', fontWeight: '800', fontSize: 34, color: GOLD, margin: '0 0 6px 0' }}>{winnerPlayer?.name || '?'} wins!</h1>
              <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 15, color: TEXT_DIM, margin: '0 0 28px 0' }}>Reached 100 in round {roundNum}</p>

              <div style={{ backgroundColor: PANEL, borderRadius: 14, border: `1px solid ${PANEL_BORDER}`, overflow: 'hidden', marginBottom: 24 }}>
                <div style={{ padding: '10px 18px', borderBottom: `1px solid ${PANEL_BORDER}` }}>
                  <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 10, fontWeight: 700, color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '1px', margin: 0 }}>Wins</p>
                </div>
                {sorted.map(([uuid, wins], i) => {
                  const p = players.find(pl => pl.uuid === uuid) || lobbyPlayers.find(pl => pl.uuid === uuid);
                  return (
                    <div key={uuid} style={{ padding: '14px 18px', borderBottom: i < sorted.length - 1 ? `1px solid ${PANEL_BORDER}` : 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontFamily: 'Nunito, sans-serif', fontSize: 18, fontWeight: '800', color: i === 0 ? GOLD : TEXT_DIM, width: 28, flexShrink: 0, textAlign: 'left' }}>{['🥇', '🥈', '🥉'][i] || `${i + 1}.`}</span>
                      <span style={{ fontSize: 18, flexShrink: 0 }}>{TOKEN_EMOJI[p?.token] || '🎲'}</span>
                      <span style={{ flex: 1, fontFamily: 'Inter, sans-serif', fontSize: 14, color: TEXT, fontWeight: uuid === myUuid ? '700' : '400', textAlign: 'left' }}>{p?.name || '?'}{uuid === myUuid ? ' (you)' : ''}</span>
                      <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 18, fontWeight: '800', color: i === 0 ? GOLD : TEXT, flexShrink: 0 }}>{wins} 🏆</span>
                    </div>
                  );
                })}
                {sorted.length === 0 && <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, color: `${TEXT_DIM}66`, padding: 16, margin: 0 }}>No wins yet</p>}
              </div>

              {isHost
                ? <button onClick={handlePlayAgain} style={{ width: '100%', padding: '14px', backgroundColor: GAME_COLOR, color: '#fff', border: 'none', borderRadius: 12, fontFamily: 'Inter, sans-serif', fontSize: 16, fontWeight: '700', cursor: 'pointer', boxShadow: `0 4px 16px ${GAME_GLOW}` }}>Play Again →</button>
                : <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, color: TEXT_DIM }}>Waiting for host to start a new round...</p>}
            </div>
          </div>
        </div>
        <SoundControl gameColor={GAME_COLOR} panel={PANEL} panelBorder={PANEL_BORDER} textDim={TEXT_DIM} text={TEXT} />
        <style>{cssAnimations}</style>
      </>
    );
  }

  return null;
}
