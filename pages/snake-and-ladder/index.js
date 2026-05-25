import Head from 'next/head';
import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { generateRoomCode, sanitizeRoomInput } from '../../lib/roomCode';

const GAME_COLOR = '#3DBE5A';
const GAME_GLOW = 'rgba(61,190,90,0.35)';

export default function SnakeLadderLobby() {
  const router = useRouter();
  const [tab, setTab] = useState('create');
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeRoom, setActiveRoom] = useState(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('poordown_active_room');
      if (stored) {
        const room = JSON.parse(stored);
        if (room.gameId === 'snake-and-ladder') setActiveRoom(room);
      }
    } catch {}
  }, []);

  const handleCreate = (e) => {
    e.preventDefault();
    setLoading(true);
    const roomCode = generateRoomCode();
    localStorage.setItem('poordown_active_room', JSON.stringify({
      gameId: 'snake-and-ladder', gameName: 'Snake & Ladder', roomCode, isHost: true, lastSeen: Date.now(),
    }));
    router.push(`/snake-and-ladder/room/${roomCode}?host=true`);
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (joinCode.length !== 4) return;
    setLoading(true);
    const roomCode = joinCode.toUpperCase();
    localStorage.setItem('poordown_active_room', JSON.stringify({
      gameId: 'snake-and-ladder', gameName: 'Snake & Ladder', roomCode, isHost: false, lastSeen: Date.now(),
    }));
    router.push(`/snake-and-ladder/room/${roomCode}`);
  };

  const tabStyle = (active) => ({
    flex: 1, padding: '12px', border: 'none',
    borderBottom: active ? `3px solid ${GAME_COLOR}` : '3px solid transparent',
    backgroundColor: 'transparent', fontFamily: 'Inter, sans-serif',
    fontWeight: active ? '700' : '500', fontSize: '15px',
    color: active ? '#ffffff' : '#7fcf95', cursor: 'pointer',
    transition: 'color 0.15s, border-color 0.15s',
  });

  return (
    <>
      <Head>
        <title>Snake &amp; Ladder — PoorDown</title>
        <meta name="description" content="Play Snake & Ladder online with friends. Roll, climb ladders, dodge snakes!" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="icon" type="image/png" href="/favicon.png" />
      </Head>

      <div style={{ minHeight: '100vh', backgroundColor: '#0d0d1a', padding: '40px 20px', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '-80px', right: '-80px', width: '360px', height: '360px', borderRadius: '50%', background: `radial-gradient(circle, ${GAME_GLOW} 0%, transparent 70%)`, pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: '-60px', left: '-60px', width: '320px', height: '320px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(61,190,90,0.08) 0%, transparent 70%)', pointerEvents: 'none' }} />

        <div style={{ textAlign: 'center', marginBottom: '48px', position: 'relative', zIndex: 1 }}>
          <button
            onClick={() => router.push('/')}
            style={{ background: 'none', border: 'none', fontFamily: 'Inter, sans-serif', fontSize: '14px', color: '#7fcf95', cursor: 'pointer', marginBottom: '24px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#7fcf95')}
          >
            ← All Games
          </button>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px', marginBottom: '12px' }}>
            <span style={{ fontSize: 48, filter: `drop-shadow(0 0 12px ${GAME_GLOW})` }}>🐍</span>
            <motion.h1
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              style={{ fontFamily: 'Nunito, sans-serif', fontSize: '44px', fontWeight: '800', color: '#ffffff', margin: 0, letterSpacing: '-1.5px' }}
            >
              Snake <span style={{ color: GAME_COLOR }}>&amp;</span> Ladder
            </motion.h1>
          </div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            style={{ fontFamily: 'Inter, sans-serif', fontSize: '16px', color: '#7fcf95', margin: 0 }}
          >
            Roll, climb ladders, dodge snakes. First to land exactly on 100 wins.
          </motion.p>
        </div>

        {activeRoom && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              maxWidth: '440px', margin: '0 auto 20px',
              backgroundColor: '#1e1e38', borderRadius: '16px',
              border: `1px solid ${GAME_COLOR}66`, padding: '16px 20px',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
              boxShadow: `0 4px 20px ${GAME_GLOW}`, position: 'relative', zIndex: 1,
            }}
          >
            <div>
              <p style={{ fontFamily: 'Inter, sans-serif', fontSize: '10px', fontWeight: '700', color: GAME_COLOR, letterSpacing: '1px', textTransform: 'uppercase', margin: '0 0 3px 0' }}>
                Active Game
              </p>
              <p style={{ fontFamily: 'Inter, sans-serif', fontSize: '14px', color: '#ffffff', margin: 0 }}>
                Room{' '}
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: '700', letterSpacing: '2px' }}>
                  {activeRoom.roomCode}
                </span>
                {activeRoom.isHost && <span style={{ color: '#7fcf95', fontSize: '12px', marginLeft: '6px' }}>· Host</span>}
              </p>
            </div>
            <button
              onClick={() => router.push(`/snake-and-ladder/room/${activeRoom.roomCode}${activeRoom.isHost ? '?host=true' : ''}`)}
              style={{ padding: '8px 18px', backgroundColor: GAME_COLOR, color: 'white', border: 'none', borderRadius: '10px', fontFamily: 'Inter, sans-serif', fontSize: '13px', fontWeight: '700', cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: `0 4px 12px ${GAME_GLOW}` }}
            >
              Resume →
            </button>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.45 }}
          style={{
            maxWidth: '440px', margin: '0 auto',
            backgroundColor: '#1e1e38', borderRadius: '20px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
            border: '1px solid rgba(61,190,90,0.15)',
            overflow: 'hidden', position: 'relative', zIndex: 1,
          }}
        >
          <div style={{ display: 'flex', borderBottom: '1px solid rgba(61,190,90,0.15)' }}>
            <button style={tabStyle(tab === 'create')} onClick={() => setTab('create')}>Create Room</button>
            <button style={tabStyle(tab === 'join')} onClick={() => setTab('join')}>Join Room</button>
          </div>

          <div style={{ padding: '28px 28px 32px' }}>
            {tab === 'create' ? (
              <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <p style={{ fontFamily: 'Inter, sans-serif', fontSize: '14px', color: '#7fcf95', margin: 0, lineHeight: 1.6 }}>
                  Create a room and share the code. You&apos;ll wait in the lobby until everyone joins, then start the game together.
                </p>
                <button
                  type="submit"
                  disabled={loading}
                  style={{ padding: '14px 24px', backgroundColor: GAME_COLOR, color: 'white', border: 'none', borderRadius: '12px', fontSize: '16px', fontWeight: '600', fontFamily: 'Inter, sans-serif', cursor: 'pointer', boxShadow: `0 4px 16px ${GAME_GLOW}`, transition: 'opacity 0.15s', opacity: loading ? 0.7 : 1 }}
                >
                  {loading ? 'Creating...' : 'Create Room →'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontFamily: 'Inter, sans-serif', fontWeight: '600', color: '#7fcf95', fontSize: '14px' }}>
                    Room Code
                  </label>
                  <input
                    type="text"
                    value={joinCode}
                    onChange={e => setJoinCode(sanitizeRoomInput(e.target.value))}
                    placeholder="XXXX"
                    maxLength={4}
                    style={{ width: '100%', padding: '12px 16px', borderRadius: '12px', border: '2px solid rgba(61,190,90,0.2)', fontSize: '22px', fontFamily: 'JetBrains Mono, monospace', textAlign: 'center', letterSpacing: '6px', backgroundColor: '#16162a', color: '#ffffff', outline: 'none', boxSizing: 'border-box', transition: 'border-color 0.2s' }}
                    onFocus={e => (e.target.style.borderColor = GAME_COLOR)}
                    onBlur={e => (e.target.style.borderColor = 'rgba(61,190,90,0.2)')}
                  />
                </div>
                <button
                  type="submit"
                  disabled={joinCode.length !== 4 || loading}
                  style={{ padding: '14px 24px', backgroundColor: joinCode.length === 4 ? GAME_COLOR : 'rgba(61,190,90,0.15)', color: joinCode.length === 4 ? 'white' : 'rgba(127,207,149,0.4)', border: 'none', borderRadius: '12px', fontSize: '16px', fontWeight: '600', fontFamily: 'Inter, sans-serif', cursor: joinCode.length === 4 ? 'pointer' : 'not-allowed', boxShadow: joinCode.length === 4 ? `0 4px 16px ${GAME_GLOW}` : 'none' }}
                >
                  {loading ? 'Joining...' : 'Join Room →'}
                </button>
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </>
  );
}
