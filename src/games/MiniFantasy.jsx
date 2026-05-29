import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameState, useIsHost, useStore } from '../store/StoreContext.jsx';
import { AT_BAT_RESULTS, buildSnakePickOrder } from '../store/gameLogic.js';

export default function MiniFantasy() {
  const state = useGameState();
  const mf = state.miniFantasy;
  const isHost = useIsHost();

  if (!mf) return null;
  if (mf.status === 'setup')   return isHost ? <Setup /> : <Waiting label="Host is setting up Mini Fantasy..." />;
  if (mf.status === 'drafting') return <Draft />;
  if (mf.status === 'playing' || mf.status === 'ended') return <Play />;
  return null;
}

function Waiting({ label }) {
  return (
    <div className="screen">
      <header className="app-header"><span /><h2>Mini Fantasy</h2><span /></header>
      <div className="card">{label}</div>
    </div>
  );
}

function Setup() {
  const store = useStore();
  const state = useGameState();
  const mf = state.miniFantasy;

  const numPlayers = state.playerOrder.length;
  const maxPicks = Math.max(1, Math.floor(9 / Math.max(numPlayers, 1)));
  const [picks, setPicks] = useState(Math.min(mf.picksPerPlayer || 2, maxPicks));
  const [points, setPoints] = useState(mf.points);

  const startDraft = () => {
    store.miniFantasySetup({ picksPerPlayer: picks, points });
    store.miniFantasyStartDraft();
  };

  return (
    <div className="screen">
      <header className="app-header"><span /><h2>Mini Fantasy setup</h2><span /></header>

      <div className="card">
        <p className="hint">
          {numPlayers} player{numPlayers === 1 ? '' : 's'}. Each can draft up to {maxPicks} batter{maxPicks === 1 ? '' : 's'} (9 total slots).
        </p>
        <div className="num-row">
          <label>Picks per player</label>
          <NumberStepper value={picks} onChange={setPicks} min={1} max={maxPicks} />
        </div>
      </div>

      <div className="card">
        <p className="hint">Points per at-bat outcome. Defaults shown — change if you want.</p>
        {AT_BAT_RESULTS.map(({ key, label }) => (
          <div className="num-row" key={key}>
            <label>{label}</label>
            <NumberStepper
              value={points[key]}
              onChange={(v) => setPoints({ ...points, [key]: v })}
              min={-10}
              max={99}
            />
          </div>
        ))}
      </div>

      <div className="footer-actions">
        <button className="btn btn-primary btn-xl" onClick={startDraft}>Start Draft</button>
      </div>
    </div>
  );
}

function Draft() {
  const store = useStore();
  const state = useGameState();
  const mf = state.miniFantasy;
  const myId = store.myPlayerId();
  const isHost = useIsHost();
  const isLocal = state.mode === 'local';
  const [editingSlot, setEditingSlot] = useState(null);

  const pickSequence = useMemo(
    () => buildSnakePickOrder(mf.draftOrder || [], mf.picksPerPlayer),
    [mf.draftOrder, mf.picksPerPlayer]
  );
  const pickNumber = (mf.draftPicks || []).length;
  const currentPickerId = pickSequence[pickNumber];
  const currentPicker = state.players[currentPickerId];
  const isMyTurn = isLocal || currentPickerId === myId;

  const myPicksRemaining = isLocal
    ? null
    : pickSequence.slice(pickNumber).filter(id => id === myId).length;

  const onPick = (slot) => {
    if (!isMyTurn) return;
    if (mf.batterAssignments?.[slot]) return;
    store.miniFantasyDraftPick(slot);
  };

  return (
    <div className="screen">
      <header className="app-header">
        {isHost ? <EndButton /> : <span />}
        <h2>Draft · Pick {pickNumber + 1}/{pickSequence.length}</h2>
        <span />
      </header>

      <div className="card">
        <div className="draft-turn">
          {currentPicker ? (
            <>
              <span className="onclock">On the clock:</span>
              <span className="picker-name">{currentPicker.name}</span>
              {!isLocal && currentPickerId === myId && <span className="badge me">you</span>}
            </>
          ) : (
            <>Draft complete!</>
          )}
        </div>
        {!isLocal && myPicksRemaining !== null && (
          <div className="hint">You have {myPicksRemaining} pick{myPicksRemaining === 1 ? '' : 's'} remaining.</div>
        )}
      </div>

      <h3 className="section-title">Tap a batter to draft</h3>
      <div className="batter-grid">
        {[1,2,3,4,5,6,7,8,9].map(slot => {
          const takenBy = mf.batterAssignments?.[slot];
          const takenName = takenBy ? state.players[takenBy]?.name : null;
          const disabled = !!takenBy || !isMyTurn;
          return (
            <div key={slot} className="batter-tile-wrap">
              <button
                className={`batter-tile ${takenBy ? 'taken' : ''} ${takenBy === myId ? 'mine' : ''}`}
                onClick={() => onPick(slot)}
                disabled={disabled}
              >
                <div className="batter-num">
                  <BatterName mf={mf} slot={slot} />
                </div>
                {takenName && <div className="batter-owner">{takenName}</div>}
              </button>
              {isHost && (
                <button
                  className="edit-batter-btn"
                  onClick={(e) => { e.stopPropagation(); setEditingSlot(slot); }}
                  aria-label={`Edit batter ${slot} name`}
                  title="Edit name"
                >
                  ✏
                </button>
              )}
            </div>
          );
        })}
      </div>

      <h3 className="section-title">Draft order (snake)</h3>
      <ol className="draft-order">
        {(mf.draftOrder || []).map((id, i) => (
          <li key={id} className={id === currentPickerId ? 'now' : ''}>
            {i + 1}. {state.players[id]?.name || '?'}
            {id === myId && !isLocal && <span className="badge me">you</span>}
          </li>
        ))}
      </ol>

      <h3 className="section-title">Picks so far</h3>
      <ul className="pick-history">
        {(mf.draftPicks || []).map((dp, i) => (
          <li key={i}>
            <span className="pick-no">#{dp.pickNumber + 1}</span>
            <span className="name">{state.players[dp.playerId]?.name || '?'}</span>
            <span className="batter"><BatterName mf={mf} slot={dp.batterSlot} /></span>
          </li>
        ))}
        {(mf.draftPicks || []).length === 0 && <li className="empty">No picks yet.</li>}
      </ul>

      {editingSlot != null && (
        <EditBatterModal
          slot={editingSlot}
          currentName={mf.batterNames?.[editingSlot] || ''}
          onCancel={() => setEditingSlot(null)}
          onSave={(name) => {
            store.miniFantasyRenameBatter(editingSlot, name);
            setEditingSlot(null);
          }}
        />
      )}
    </div>
  );
}

function Play() {
  const store = useStore();
  const state = useGameState();
  const isHost = useIsHost();
  const mf = state.miniFantasy;
  const isLocal = state.mode === 'local';
  const nav = useNavigate();
  const [editingSlot, setEditingSlot] = useState(null);

  const currentBatter = mf.currentBatter;
  const currentDrafterId = mf.batterAssignments?.[currentBatter];
  const currentDrafter = state.players[currentDrafterId];

  const ranked = [...state.playerOrder]
    .map(id => state.players[id])
    .filter(Boolean)
    .map(p => ({ ...p, score: mf.scores?.[p.id] || 0 }))
    .sort((a, b) => b.score - a.score);

  const endGame = () => {
    if (!isHost) return;
    if (!confirm('End the game and return to the lobby?')) return;
    store.endGame();
    if (isLocal) nav('/local/games');
  };

  const recordAtBat = (key) => {
    if (!isHost) return;
    store.miniFantasyAtBat(key);
  };

  return (
    <div className="screen">
      <header className="app-header">
        {isHost ? <button className="back-link" onClick={endGame}>End</button> : <span />}
        <h2>Mini Fantasy</h2>
        <span />
      </header>

      <div className="card current-batter-card">
        <div className="cb-label">At bat</div>
        <div className="cb-num">
          <BatterName mf={mf} slot={currentBatter} />
          {isHost && (
            <button
              className="edit-batter-btn inline"
              onClick={() => setEditingSlot(currentBatter)}
              aria-label={`Edit batter ${currentBatter} name`}
              title="Edit name"
            >
              ✏
            </button>
          )}
        </div>
        <div className="cb-owner">
          {currentDrafter
            ? <>Drafted by <strong>{currentDrafter.name}</strong></>
            : <em>Not drafted — no points awarded</em>}
        </div>
      </div>

      {isHost ? (
        <div className="atbat-grid">
          {AT_BAT_RESULTS.map(({ key, label }) => (
            <button key={key} className="atbat-btn" onClick={() => recordAtBat(key)}>
              <span className="atbat-label">{label}</span>
              <span className="atbat-pts">{formatPts(mf.points[key])} pt</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="card">Waiting for the host to record the at-bat...</div>
      )}

      {(mf.atBatHistory || []).length > 0 && (
        <>
          <h3 className="section-title">Last at-bat</h3>
          <LastAtBat mf={mf} state={state} />
        </>
      )}

      <h3 className="section-title">Lineup</h3>
      <ul className="lineup-list">
        {[1,2,3,4,5,6,7,8,9].map(slot => {
          const ownerId = mf.batterAssignments?.[slot];
          const owner = ownerId ? state.players[ownerId]?.name : null;
          return (
            <li key={slot} className={slot === currentBatter ? 'now' : ''}>
              <span className="lineup-name"><BatterName mf={mf} slot={slot} /></span>
              <span className="lineup-owner">{owner || <em>undrafted</em>}</span>
              {isHost && (
                <button
                  className="edit-batter-btn small"
                  onClick={() => setEditingSlot(slot)}
                  aria-label={`Edit batter ${slot} name`}
                  title="Edit name"
                >
                  ✏
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <h3 className="section-title">Scoreboard</h3>
      <ol className="scoreboard">
        {ranked.map((p, i) => (
          <li key={p.id} className={i === 0 && p.score > 0 ? 'leader' : ''}>
            <span className="rank">{i + 1}</span>
            <span className="name">{p.name}</span>
            <span className="score">{p.score}</span>
          </li>
        ))}
      </ol>

      {isHost && (
        <div className="footer-actions">
          <button className="btn" onClick={endGame}>End Game</button>
        </div>
      )}

      {editingSlot != null && (
        <EditBatterModal
          slot={editingSlot}
          currentName={mf.batterNames?.[editingSlot] || ''}
          onCancel={() => setEditingSlot(null)}
          onSave={(name) => {
            store.miniFantasyRenameBatter(editingSlot, name);
            setEditingSlot(null);
          }}
        />
      )}
    </div>
  );
}

function LastAtBat({ mf, state }) {
  const last = mf.atBatHistory[mf.atBatHistory.length - 1];
  if (!last) return null;
  const drafter = last.playerId ? state.players[last.playerId]?.name : null;
  const resultLabel = AT_BAT_RESULTS.find(r => r.key === last.result)?.label || last.result;
  return (
    <div className="last-result generic">
      <div className="last-result-head">
        <BatterName mf={mf} slot={last.batter} />: {resultLabel}
      </div>
      <div className="last-result-sub">
        {drafter
          ? `${last.pointsAwarded >= 0 ? '+' : ''}${last.pointsAwarded} to ${drafter}`
          : 'Undrafted — no points'}
      </div>
    </div>
  );
}

// Renders either "Batter N" (unrenamed) or "<Real name> <position>" (renamed),
// where <position> is shown in small font to indicate batting order.
function BatterName({ mf, slot }) {
  const custom = mf.batterNames?.[slot];
  if (custom) {
    return (
      <span className="batter-name-display">
        <span className="batter-real-name">{custom}</span>
        <span className="batter-pos" aria-label={`Batter ${slot}`}>{slot}</span>
      </span>
    );
  }
  return <span className="batter-name-display">Batter {slot}</span>;
}

function EditBatterModal({ slot, currentName, onSave, onCancel }) {
  const [name, setName] = useState(currentName || '');
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">Edit Batter {slot}</h3>
        <p className="hint">Enter the player's name, or leave blank to reset to "Batter {slot}".</p>
        <input
          type="text"
          className="modal-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`Batter ${slot}`}
          autoFocus
          maxLength={40}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSave(name);
            else if (e.key === 'Escape') onCancel();
          }}
        />
        <div className="modal-actions">
          <button className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary" onClick={() => onSave(name)}>Save</button>
        </div>
      </div>
    </div>
  );
}

function EndButton() {
  const store = useStore();
  const state = useGameState();
  const nav = useNavigate();
  const isLocal = state.mode === 'local';
  const onClick = () => {
    if (!confirm('End the game and return to the lobby?')) return;
    store.endGame();
    if (isLocal) nav('/local/games');
  };
  return <button className="back-link" onClick={onClick}>End</button>;
}

function NumberStepper({ value, onChange, min = 0, max = 99 }) {
  const dec = () => onChange(Math.max(min, Number(value) - 1));
  const inc = () => onChange(Math.min(max, Number(value) + 1));
  return (
    <div className="stepper">
      <button className="step-btn" onClick={dec} aria-label="decrease">−</button>
      <input
        type="number"
        inputMode="numeric"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          const n = parseInt(e.target.value, 10);
          if (Number.isNaN(n)) onChange(min);
          else onChange(Math.max(min, Math.min(max, n)));
        }}
      />
      <button className="step-btn" onClick={inc} aria-label="increase">+</button>
    </div>
  );
}

function formatPts(n) {
  if (n > 0) return `+${n}`;
  return `${n}`;
}
