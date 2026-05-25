export default function TurnBanner({
  isMyTurn, activeName, lastRoll, lastRollName,
  gameColor = '#3DBE5A', text = '#e8f0e0', textDim = '#5a9068', gold = '#c8983a',
}) {
  let resultLine = null;
  if (lastRoll) {
    const who = lastRollName || 'Player';
    if (lastRoll.blocked) {
      const need = 100 - lastRoll.from;
      resultLine = `${who} rolled a ${lastRoll.value} — needs exactly ${need} to finish.`;
    } else if (lastRoll.viaLadder) {
      resultLine = `${who} rolled a ${lastRoll.value} — climbed a ladder to ${lastRoll.to}!`;
    } else if (lastRoll.viaSnake) {
      resultLine = `${who} rolled a ${lastRoll.value} — hit a snake, slid to ${lastRoll.to}.`;
    } else {
      resultLine = `${who} rolled a ${lastRoll.value} — moved to ${lastRoll.to}.`;
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0 }}>
      <span style={{
        fontFamily: 'Nunito, sans-serif', fontWeight: 800, fontSize: 15,
        color: isMyTurn ? gameColor : text, textAlign: 'center',
      }}>
        {isMyTurn ? '🎲 Your turn — roll!' : `Waiting for ${activeName || '…'}…`}
      </span>
      {resultLine && (
        <span style={{
          fontFamily: 'Inter, sans-serif', fontSize: 12,
          color: lastRoll?.viaLadder ? gold : lastRoll?.viaSnake ? '#E06B3A' : textDim,
          textAlign: 'center',
        }}>
          {resultLine}
        </span>
      )}
    </div>
  );
}
