import { getDb } from '../firebase.js';
import {
  ref, set, update, onValue, off, get, runTransaction, serverTimestamp, remove,
} from 'firebase/database';
import {
  emptyState, emptyMoundball, emptyMiniFantasy,
  applyMoundballResult, applyMiniFantasyAtBat,
  shufflePlayers, newId,
} from './gameLogic.js';

// Path helpers
const gameRef = (code) => ref(getDb(), `games/${code}`);
const childRef = (code, ...parts) => ref(getDb(), `games/${code}/${parts.join('/')}`);

// Normalize Firebase snapshot (objects only, no arrays) into our state shape.
function snapshotToState(raw, code) {
  if (!raw) return null;
  const players = raw.players || {};
  const playerOrder = Object.values(players)
    .sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0))
    .map(p => p.id);

  const moundball = raw.moundball
    ? {
        ...emptyMoundball(),
        ...raw.moundball,
        picks: raw.moundball.picks || {},
        scores: raw.moundball.scores || {},
        history: raw.moundball.history ? Object.values(raw.moundball.history) : [],
      }
    : null;

  const miniFantasy = raw.miniFantasy
    ? {
        ...emptyMiniFantasy(),
        ...raw.miniFantasy,
        points: { ...emptyMiniFantasy().points, ...(raw.miniFantasy.points || {}) },
        draftOrder: raw.miniFantasy.draftOrder ? Object.values(raw.miniFantasy.draftOrder) : [],
        draftPicks: raw.miniFantasy.draftPicks ? Object.values(raw.miniFantasy.draftPicks) : [],
        batterAssignments: raw.miniFantasy.batterAssignments || {},
        batterNames: raw.miniFantasy.batterNames || {},
        atBatHistory: raw.miniFantasy.atBatHistory ? Object.values(raw.miniFantasy.atBatHistory) : [],
        scores: raw.miniFantasy.scores || {},
      }
    : null;

  return {
    mode: 'remote',
    code,
    hostId: raw.hostId || null,
    players,
    playerOrder,
    currentGame: raw.currentGame || null,
    moundball,
    miniFantasy,
  };
}

function buildSnakeSeq(draftOrder, picksPerPlayer) {
  const seq = [];
  for (let r = 0; r < picksPerPlayer; r++) {
    const round = r % 2 === 0 ? draftOrder : [...draftOrder].reverse();
    for (const id of round) seq.push(id);
  }
  return seq;
}

export class RemoteStore {
  constructor(code, myPlayerId) {
    this.code = code;
    this._myPlayerId = myPlayerId;       // null until this client has joined as a player
    this.state = { ...emptyState(), mode: 'remote', code };
    this.listeners = new Set();
    this._unsub = null;
  }

  start() {
    const r = gameRef(this.code);
    const cb = (snap) => {
      const next = snapshotToState(snap.val(), this.code) || { ...emptyState(), mode: 'remote', code: this.code };
      this.state = next;
      for (const l of this.listeners) l(this.state);
    };
    onValue(r, cb);
    this._unsub = () => off(r, 'value', cb);
  }
  stop() { if (this._unsub) this._unsub(); }

  getState() { return this.state; }
  isHost() { return this.state.hostId && this.state.hostId === this._myPlayerId; }
  myPlayerId() { return this._myPlayerId; }
  setMyPlayerId(id) { this._myPlayerId = id; }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // ---- Game creation (called by host once) ----
  static async createGame(code, hostName) {
    const hostId = newId();
    const snap = await get(gameRef(code));
    if (snap.exists()) {
      // Extremely rare collision; bail
      throw new Error('Game code collision, please retry');
    }
    await set(gameRef(code), {
      hostId,
      createdAt: serverTimestamp(),
      currentGame: null,
      players: {
        [hostId]: { id: hostId, name: hostName, joinedAt: Date.now() },
      },
    });
    return hostId;
  }

  // ---- Players ----
  async addPlayer(name) {
    const id = newId();
    await set(childRef(this.code, 'players', id), { id, name, joinedAt: Date.now() });
    this._myPlayerId = id;
    return id;
  }
  async removePlayer(playerId) {
    await remove(childRef(this.code, 'players', playerId));
  }
  async renamePlayer(playerId, name) {
    await update(childRef(this.code, 'players', playerId), { name });
  }

  // ---- Game lifecycle ----
  async selectGame(game) {
    const updates = { currentGame: game };
    if (game === 'moundball') {
      updates.moundball = emptyMoundball();
      updates.miniFantasy = null;
    } else if (game === 'mini-fantasy') {
      updates.miniFantasy = emptyMiniFantasy();
      updates.moundball = null;
    }
    await update(gameRef(this.code), updates);
  }
  async endGame() {
    await update(gameRef(this.code), { currentGame: null, moundball: null, miniFantasy: null });
  }

  // ---- Moundball ----
  async moundballSetup({ pointsDirt, pointsGrass }) {
    await update(childRef(this.code, 'moundball'), { pointsDirt, pointsGrass, status: 'playing' });
  }
  async moundballSetPick(playerId, choice) {
    if (choice == null) {
      await remove(childRef(this.code, 'moundball', 'picks', playerId));
    } else {
      await set(childRef(this.code, 'moundball', 'picks', playerId), choice);
    }
  }
  async moundballClearPick(playerId) {
    await remove(childRef(this.code, 'moundball', 'picks', playerId));
  }
  async moundballSubmitResult(result) {
    // host-only: compute next state from current and write the relevant pieces
    const snap = await get(childRef(this.code, 'moundball'));
    const mb = { ...emptyMoundball(), ...(snap.val() || {}) };
    const next = applyMoundballResult(mb, result);
    await update(childRef(this.code, 'moundball'), {
      scores: next.scores,
      lastResult: next.lastResult,
      history: next.history,
      currentRound: next.currentRound,
      picks: null, // remove
    });
  }

  // ---- Mini Fantasy ----
  async miniFantasySetup({ picksPerPlayer, points }) {
    await update(childRef(this.code, 'miniFantasy'), { picksPerPlayer, points });
  }
  async miniFantasyStartDraft() {
    const snap = await get(gameRef(this.code));
    const raw = snap.val() || {};
    const playerIds = Object.values(raw.players || {})
      .sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0))
      .map(p => p.id);
    const order = shufflePlayers(playerIds);
    await update(childRef(this.code, 'miniFantasy'), { status: 'drafting', draftOrder: order, draftPicks: [], batterAssignments: {} });
  }
  async miniFantasyDraftPick(batterSlot) {
    // Use a transaction on the whole miniFantasy node to prevent races
    const r = childRef(this.code, 'miniFantasy');
    await runTransaction(r, (mf) => {
      if (!mf) return mf;
      mf.batterAssignments = mf.batterAssignments || {};
      mf.draftPicks = mf.draftPicks ? Object.values(mf.draftPicks) : [];
      mf.draftOrder = mf.draftOrder ? Object.values(mf.draftOrder) : [];
      if (mf.batterAssignments[batterSlot]) return mf; // already taken, no-op
      const seq = buildSnakeSeq(mf.draftOrder, mf.picksPerPlayer);
      const pickNumber = mf.draftPicks.length;
      const playerId = seq[pickNumber];
      if (!playerId) return mf;
      // Only the player whose turn it is can pick
      if (this._myPlayerId && playerId !== this._myPlayerId) return mf;
      mf.draftPicks.push({ playerId, batterSlot, pickNumber });
      mf.batterAssignments[batterSlot] = playerId;
      if (mf.draftPicks.length >= seq.length) mf.status = 'playing';
      return mf;
    });
  }
  async miniFantasyAtBat(resultKey) {
    const snap = await get(childRef(this.code, 'miniFantasy'));
    const raw = snap.val() || {};
    const mf = {
      ...emptyMiniFantasy(),
      ...raw,
      points: { ...emptyMiniFantasy().points, ...(raw.points || {}) },
      batterAssignments: raw.batterAssignments || {},
      atBatHistory: raw.atBatHistory ? Object.values(raw.atBatHistory) : [],
      scores: raw.scores || {},
    };
    const next = applyMiniFantasyAtBat(mf, resultKey);
    await update(childRef(this.code, 'miniFantasy'), {
      atBatHistory: next.atBatHistory,
      scores: next.scores,
      currentBatter: next.currentBatter,
    });
  }
  async miniFantasyEnd() {
    await update(childRef(this.code, 'miniFantasy'), { status: 'ended' });
  }
  async miniFantasyRenameBatter(slot, name) {
    // host-only via UI; Firebase rules would also enforce. Empty string clears.
    const clean = (name || '').trim();
    await update(childRef(this.code, 'miniFantasy', 'batterNames'), {
      [slot]: clean || null, // null deletes the key in RTDB
    });
  }
}
