// Pure functions that compute new state. Used by both Local and Remote stores.

export function emptyState() {
  return {
    mode: 'local',
    hostId: null,
    players: {},          // { id: { id, name, joinedAt } }
    playerOrder: [],      // insertion order, since RTDB objects are unordered
    currentGame: null,    // null | 'moundball' | 'mini-fantasy'
    moundball: null,
    miniFantasy: null,
  };
}

export function emptyMoundball() {
  return {
    status: 'setup',          // 'setup' | 'playing' | 'ended'
    pointsDirt: 1,
    pointsGrass: 1,
    currentRound: 1,
    picks: {},                // { playerId: 'dirt' | 'grass' }
    lastResult: null,         // { result, scoreChanges, round, picks }
    history: [],              // round results
    scores: {},               // { playerId: number }
  };
}

export function emptyMiniFantasy() {
  return {
    status: 'setup',          // 'setup' | 'drafting' | 'playing' | 'ended'
    picksPerPlayer: 2,
    points: { strikeOut: 0, groundFlyOut: 0, single: 1, double: 2, triple: 3, homeRun: 4 },
    draftOrder: [],           // [playerId, ...]  (snake-resolved per round below)
    draftPicks: [],           // history: [{ playerId, batterSlot, pickNumber }]
    batterAssignments: {},    // { batterSlot(1-9): playerId }
    batterNames: {},          // { batterSlot(1-9): "Mark Jones" }  -- optional override of "Batter N"
    currentBatter: 1,         // forced sequential 1..9 cycling
    atBatHistory: [],         // [{ batter, result, pointsAwarded, playerId|null }]
    scores: {},
  };
}

// Snake draft helper: given draft order [A,B,C,D] and picksPerPlayer 2,
// returns the full pick sequence: [A,B,C,D, D,C,B,A]
export function buildSnakePickOrder(draftOrder, picksPerPlayer) {
  const seq = [];
  for (let r = 0; r < picksPerPlayer; r++) {
    const round = r % 2 === 0 ? draftOrder : [...draftOrder].reverse();
    for (const id of round) seq.push(id);
  }
  return seq;
}

export function currentDrafter(mf) {
  const seq = buildSnakePickOrder(mf.draftOrder, mf.picksPerPlayer);
  return seq[mf.draftPicks.length] || null;
}

export function totalDraftPicks(mf) {
  return mf.draftOrder.length * mf.picksPerPlayer;
}

// Moundball: apply the host-submitted result. Awards points to players who picked correctly.
export function applyMoundballResult(mb, result) {
  const points = result === 'dirt' ? mb.pointsDirt : mb.pointsGrass;
  const scoreChanges = {};
  const newScores = { ...mb.scores };
  for (const [playerId, pick] of Object.entries(mb.picks || {})) {
    const earned = pick === result ? points : 0;
    scoreChanges[playerId] = earned;
    if (earned) newScores[playerId] = (newScores[playerId] || 0) + earned;
  }
  return {
    ...mb,
    scores: newScores,
    lastResult: {
      result,
      scoreChanges,
      round: mb.currentRound,
      picks: { ...(mb.picks || {}) },
    },
    history: [
      ...(mb.history || []),
      { round: mb.currentRound, picks: { ...(mb.picks || {}) }, result, scoreChanges },
    ],
    currentRound: mb.currentRound + 1,
    picks: {},
  };
}

// Mini Fantasy: apply at-bat result for the current batter (1..9), award points to drafter (if any), advance batter (cycle).
export function applyMiniFantasyAtBat(mf, resultKey) {
  const pointsAwarded = mf.points[resultKey] ?? 0;
  const batter = mf.currentBatter;
  const playerId = mf.batterAssignments[batter] || null;
  const newScores = { ...mf.scores };
  if (playerId && pointsAwarded) {
    newScores[playerId] = (newScores[playerId] || 0) + pointsAwarded;
  }
  const nextBatter = batter >= 9 ? 1 : batter + 1;
  return {
    ...mf,
    atBatHistory: [
      ...(mf.atBatHistory || []),
      { batter, result: resultKey, pointsAwarded, playerId },
    ],
    scores: newScores,
    currentBatter: nextBatter,
  };
}

export function shufflePlayers(playerIds) {
  const a = [...playerIds];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newId() {
  return Math.random().toString(36).slice(2, 10);
}

export function newGameCode() {
  // 4-char human-friendly code; avoid confusing characters
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 4; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

export const AT_BAT_RESULTS = [
  { key: 'strikeOut',    label: 'Strike Out' },
  { key: 'groundFlyOut', label: 'Ground/Fly Out' },
  { key: 'single',       label: 'Single' },
  { key: 'double',       label: 'Double' },
  { key: 'triple',       label: 'Triple' },
  { key: 'homeRun',      label: 'Home Run' },
];
