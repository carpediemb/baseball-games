import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGameState, useStore } from '../store/StoreContext.jsx';

export default function LocalPlayerEntry() {
  const store = useStore();
  const state = useGameState();
  const nav = useNavigate();
  const [name, setName] = useState('');

  const add = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    store.addPlayer(trimmed);
    setName('');
  };

  const players = state.playerOrder.map(id => state.players[id]);
  const canContinue = players.length >= 1;

  return (
    <div className="screen">
      <header className="app-header">
        <Link to="/mode" className="back-link">← Back</Link>
        <h2>Add players</h2>
        <span />
      </header>

      <form
        className="add-player"
        onSubmit={(e) => { e.preventDefault(); add(); }}
      >
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Player name"
          maxLength={20}
        />
        <button type="submit" className="btn btn-primary" disabled={!name.trim()}>Add</button>
      </form>

      <ul className="player-list">
        {players.length === 0 && (
          <li className="empty">No players yet. Add at least one to continue.</li>
        )}
        {players.map(p => (
          <li key={p.id}>
            <span className="name">{p.name}</span>
            <button className="icon-btn" onClick={() => store.removePlayer(p.id)} aria-label="Remove">✕</button>
          </li>
        ))}
      </ul>

      <div className="footer-actions">
        <button
          className="btn btn-primary btn-xl"
          disabled={!canContinue}
          onClick={() => nav('/local/games')}
        >
          Continue →
        </button>
      </div>
    </div>
  );
}
