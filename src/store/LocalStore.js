import {
  emptyState,
  emptyMoundball,
  emptyMiniFantasy,
  applyMoundballResult,
  applyMiniFantasyAtBat,
  shufflePlayers,
  newId,
} from './gameLogic.js';

// In-memory store for single-device mode. Subscribers are React components.
export class LocalStore {
  constructor() {
    this.state = { ...emptyState(), mode: 'local' };
    this.listeners = new Set();
  }

  getState() { return this.state; }
  isHost() { return true; } // single device = host
  myPlayerId() { return null; } // single-device has no "me"

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _set(updater) {
    this.state = typeof updater === 'function' ? updater(this.state) : updater;
    for (const l of this.listeners) l(this.state);
  }

  // ---- Players ----
  addPlayer(name) {
    const id = newId();
    this._set(s => ({
      ...s,
      players: { ...s.players, [id]: { id, name, joinedAt: Date.now() } },
      playerOrder: [...s.playerOrder, id],
    }));
    return id;
  }
  removePlayer(playerId) {
    this._set(s => {
      const players = { ...s.players };
      delete players[playerId];
      return { ...s, players, playerOrder: s.playerOrder.filter(id => id !== playerId) };
    });
  }
  renamePlayer(playerId, name) {
    this._set(s => ({
      ...s,
      players: { ...s.players, [playerId]: { ...s.players[playerId], name } },
    }));
  }

  // ---- Game lifecycle ----
  selectGame(game) {
    this._set(s => ({
      ...s,
      currentGame: game,
      moundball: game === 'moundball' ? emptyMoundball() : null,
      miniFantasy: game === 'mini-fantasy' ? emptyMiniFantasy() : null,
    }));
  }
  endGame() {
    this._set(s => ({ ...s, currentGame: null, moundball: null, miniFantasy: null }));
  }

  // ---- Moundball ----
  moundballSetup({ pointsDirt, pointsGrass }) {
    this._set(s => ({
      ...s,
      moundball: { ...s.moundball, pointsDirt, pointsGrass, status: 'playing' },
    }));
  }
  moundballSetPick(playerId, choice) {
    this._set(s => {
      const picks = { ...s.moundball.picks };
      if (choice == null) delete picks[playerId];
      else picks[playerId] = choice;
      return { ...s, moundball: { ...s.moundball, picks } };
    });
  }
  moundballClearPick(playerId) {
    this._set(s => {
      const picks = { ...s.moundball.picks };
      delete picks[playerId];
      return { ...s, moundball: { ...s.moundball, picks } };
    });
  }
  moundballSubmitResult(result) {
    this._set(s => ({ ...s, moundball: applyMoundballResult(s.moundball, result) }));
  }

  // ---- Mini Fantasy ----
  miniFantasySetup({ picksPerPlayer, points }) {
    this._set(s => ({
      ...s,
      miniFantasy: { ...s.miniFantasy, picksPerPlayer, points },
    }));
  }
  miniFantasyStartDraft() {
    this._set(s => {
      const order = shufflePlayers(s.playerOrder);
      return { ...s, miniFantasy: { ...s.miniFantasy, status: 'drafting', draftOrder: order } };
    });
  }
  miniFantasyDraftPick(batterSlot) {
    this._set(s => {
      const mf = s.miniFantasy;
      if (mf.batterAssignments[batterSlot]) return s; // already taken
      const seq = buildSnakeSeq(mf.draftOrder, mf.picksPerPlayer);
      const pickNumber = mf.draftPicks.length;
      const playerId = seq[pickNumber];
      if (!playerId) return s;
      const draftPicks = [...mf.draftPicks, { playerId, batterSlot, pickNumber }];
      const batterAssignments = { ...mf.batterAssignments, [batterSlot]: playerId };
      const draftComplete = draftPicks.length >= seq.length;
      return {
        ...s,
        miniFantasy: {
          ...mf,
          draftPicks,
          batterAssignments,
          status: draftComplete ? 'playing' : 'drafting',
        },
      };
    });
  }
  miniFantasyAtBat(resultKey) {
    this._set(s => ({ ...s, miniFantasy: applyMiniFantasyAtBat(s.miniFantasy, resultKey) }));
  }
  miniFantasyRenameBatter(slot, name) {
    this._set(s => {
      const names = { ...(s.miniFantasy.batterNames || {}) };
      const clean = (name || '').trim();
      if (clean) names[slot] = clean;
      else delete names[slot];
      return { ...s, miniFantasy: { ...s.miniFantasy, batterNames: names } };
    });
  }
  miniFantasyEnd() {
    this._set(s => ({ ...s, miniFantasy: { ...s.miniFantasy, status: 'ended' } }));
  }
}

// local helper duplicate so we don't need to re-export from gameLogic
function buildSnakeSeq(draftOrder, picksPerPlayer) {
  const seq = [];
  for (let r = 0; r < picksPerPlayer; r++) {
    const round = r % 2 === 0 ? draftOrder : [...draftOrder].reverse();
    for (const id of round) seq.push(id);
  }
  return seq;
}
