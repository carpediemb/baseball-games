import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameState, useIsHost, useStore } from '../store/StoreContext.jsx';

export default function Moundball() {
  const state = useGameState();
  const isHost = useIsHost();
  const mb = state.moundball;

  if (!mb) return null;
  if (mb.status === 'setup') return isHost ? <MoundballSetup /> : <WaitingForHost label="Host is setting up Moundball..." />;
  return <MoundballPlay />;
}

function WaitingForHost({ label }) {
  return (
    <div className="screen">
      <header className="app-header"><span /><h2>Moundball</h2><span /></header>
      <div className="card">{label}</div>
    </div>
  );
}

function MoundballSetup() {
  const store = useStore();
  const [dirt, setDirt] = useState(1);
  const [grass, setGrass] = useState(1);

  const start = () => {
    store.moundballSetup({
      pointsDirt: clampInt(dirt, 0, 99),
      pointsGrass: clampInt(grass, 0, 99),
    });
  };

  return (
    <div className="screen">
      <header className="app-header"><span /><h2>Moundball setup</h2><span /></header>

      <div className="card">
        <p className="hint">Set the points awarded for a correct guess of each call.</p>
        <div className="num-row">
          <label>Dirt points</label>
          <NumberStepper value={dirt} onChange={setDirt} min={0} max={99} />
        </div>
        <div className="num-row">
          <label>Grass points</label>
          <NumberStepper value={grass} onChange={setGrass} min={0} max={99} />
        </div>
      </div>

      <div className="footer-actions">
        <button className="btn btn-primary btn-xl" onClick={start}>Start Game</button>
      </div>
    </div>
  );
}

function MoundballPlay() {
  const store = useStore();
  const state = useGameState();
  const isHost = useIsHost();
  const myId = store.myPlayerId();
  const mb = state.moundball;
  const isLocal = state.mode === 'local';
  const nav = useNavigate();

  const players = state.playerOrder.map(id => state.players[id]).filter(Boolean);
  const myPick = myId ? mb.picks?.[myId] : null;

  const submitResult = (result) => {
    if (!isHost) return;
    if (!confirm(`Submit Result: ${result.toUpperCase()}?`)) return;
    store.moundballSubmitResult(result);
  };

  const endGame = () => {
    if (!isHost) return;
    if (!confirm('End the game and return to the lobby?')) return;
    store.endGame();
    if (isLocal) nav('/local/games');
  };

  // ---------- Single-device: grid (host taps everyone's pick) ----------
  if (isLocal) {
    return (
      <div className="screen">
        <header className="app-header">
          <button className="back-link" onClick={endGame}>End</button>
          <h2>Moundball · Round {mb.currentRound}</h2>
          <span />
        </header>

        <PointsBanner mb={mb} />

        <div className="pick-grid">
          <div className="pick-grid-head">
            <span>Player</span>
            <span>Dirt ({mb.pointsDirt})</span>
            <span>Grass ({mb.pointsGrass})</span>
          </div>
          {players.map(p => {
            const pick = mb.picks?.[p.id];
            return (
              <div className="pick-grid-row" key={p.id}>
                <span className="name">{p.name}</span>
                <button
                  className={`pick-btn dirt ${pick === 'dirt' ? 'active' : ''}`}
                  onClick={() => store.moundballSetPick(p.id, pick === 'dirt' ? null : 'dirt')}
                >Dirt</button>
                <button
                  className={`pick-btn grass ${pick === 'grass' ? 'active' : ''}`}
                  onClick={() => store.moundballSetPick(p.id, pick === 'grass' ? null : 'grass')}
                >Grass</button>
              </div>
            );
          })}
        </div>

        {mb.lastResult && <LastResultBanner mb={mb} state={state} />}

        <h3 className="section-title">Scoreboard</h3>
        <Scoreboard state={state} scoreField={(p) => mb.scores?.[p.id] || 0} />

        <div className="result-actions">
          <div className="result-actions-label">Submit Result:</div>
          <div className="result-actions-row">
            <button className="big-result dirt" onClick={() => submitResult('dirt')}>Dirt</button>
            <button className="big-result grass" onClick={() => submitResult('grass')}>Grass</button>
          </div>
        </div>

        <div className="footer-actions">
          <button className="btn" onClick={endGame}>End Game</button>
        </div>
      </div>
    );
  }

  // ---------- Invite mode: each player picks themselves ----------
  const revealOthers = !!myPick;

  return (
    <div className="screen">
      <header className="app-header">
        {isHost
          ? <button className="back-link" onClick={endGame}>End</button>
          : <span />
        }
        <h2>Moundball · Round {mb.currentRound}</h2>
        <span />
      </header>

      <PointsBanner mb={mb} />

      <div className="card">
        <div className="my-pick-label">Your pick</div>
        <div className="my-pick-row">
          <button
            className={`pick-btn dirt big ${myPick === 'dirt' ? 'active' : ''}`}
            onClick={() => store.moundballSetPick(myId, myPick === 'dirt' ? null : 'dirt')}
          >Dirt</button>
          <button
            className={`pick-btn grass big ${myPick === 'grass' ? 'active' : ''}`}
            onClick={() => store.moundballSetPick(myId, myPick === 'grass' ? null : 'grass')}
          >Grass</button>
        </div>
        {!myPick && <div className="hint">Pick first — you'll see what others picked once you've locked in.</div>}
      </div>

      <h3 className="section-title">Other players</h3>
      <ul className="player-list">
        {players.filter(p => p.id !== myId).map(p => {
          const pick = mb.picks?.[p.id];
          return (
            <li key={p.id}>
              <span className="name">{p.name}</span>
              <span className="pick-tag">
                {revealOthers
                  ? (pick ? (pick === 'dirt' ? '🟫 Dirt' : '🟩 Grass') : 'thinking...')
                  : (pick ? '✓ picked' : 'thinking...')}
              </span>
            </li>
          );
        })}
      </ul>

      {mb.lastResult && <LastResultBanner mb={mb} state={state} />}

      <h3 className="section-title">Scoreboard</h3>
      <Scoreboard state={state} scoreField={(p) => mb.scores?.[p.id] || 0} />

      {isHost && (
        <div className="result-actions">
          <div className="result-actions-label">Submit Result:</div>
          <div className="result-actions-row">
            <button className="big-result dirt" onClick={() => submitResult('dirt')}>Dirt</button>
            <button className="big-result grass" onClick={() => submitResult('grass')}>Grass</button>
          </div>
        </div>
      )}

      {isHost && (
        <div className="footer-actions">
          <button className="btn" onClick={endGame}>End Game</button>
        </div>
      )}
    </div>
  );
}

function PointsBanner({ mb }) {
  return (
    <div className="points-banner">
      🟫 Dirt = <strong>{mb.pointsDirt}</strong> pts · 🟩 Grass = <strong>{mb.pointsGrass}</strong> pts
    </div>
  );
}

function LastResultBanner({ mb, state }) {
  const lr = mb.lastResult;
  const winners = Object.entries(lr.scoreChanges || {})
    .filter(([, v]) => v > 0)
    .map(([id]) => state.players[id]?.name)
    .filter(Boolean);
  return (
    <div className={`last-result ${lr.result}`}>
      <div className="last-result-head">Round {lr.round}: {lr.result === 'dirt' ? '🟫 Dirt' : '🟩 Grass'}</div>
      <div className="last-result-sub">
        {winners.length === 0
          ? 'No correct guesses.'
          : `+${lr.result === 'dirt' ? mb.pointsDirt : mb.pointsGrass} to ${winners.join(', ')}`}
      </div>
    </div>
  );
}

function Scoreboard({ state, scoreField }) {
  const ranked = [...state.playerOrder]
    .map(id => state.players[id])
    .filter(Boolean)
    .map(p => ({ ...p, score: scoreField(p) }))
    .sort((a, b) => b.score - a.score);

  return (
    <ol className="scoreboard">
      {ranked.map((p, i) => (
        <li key={p.id} className={i === 0 && p.score > 0 ? 'leader' : ''}>
          <span className="rank">{i + 1}</span>
          <span className="name">{p.name}</span>
          <span className="score">{p.score}</span>
        </li>
      ))}
    </ol>
  );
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
        onChange={(e) => onChange(clampInt(e.target.value, min, max))}
      />
      <button className="step-btn" onClick={inc} aria-label="increase">+</button>
    </div>
  );
}

function clampInt(v, min, max) {
  const n = parseInt(v, 10);
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}
