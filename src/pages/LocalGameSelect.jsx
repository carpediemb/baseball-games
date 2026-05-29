import React from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { useGameState, useStore } from '../store/StoreContext.jsx';

export default function LocalGameSelect() {
  const store = useStore();
  const state = useGameState();
  const nav = useNavigate();

  if (state.playerOrder.length === 0) {
    return <Navigate to="/local/players" replace />;
  }

  const pick = (game) => {
    store.selectGame(game);
    nav('/local/play');
  };

  return (
    <div className="screen">
      <header className="app-header">
        <Link to="/local/players" className="back-link">← Players</Link>
        <h2>Pick a game</h2>
        <span />
      </header>

      <div className="players-pill-row">
        {state.playerOrder.map(id => (
          <span key={id} className="pill">{state.players[id].name}</span>
        ))}
      </div>

      <div className="card-list">
        <button className="card big" onClick={() => pick('moundball')}>
          <div className="card-title">🟫🟩 Moundball</div>
          <div className="card-sub">Guess Dirt or Grass — first pitch of each half-inning.</div>
        </button>
        <button className="card big" onClick={() => pick('mini-fantasy')}>
          <div className="card-title">⚾ Mini Fantasy</div>
          <div className="card-sub">Snake-draft the lineup, score points as batters hit.</div>
        </button>
      </div>
    </div>
  );
}
