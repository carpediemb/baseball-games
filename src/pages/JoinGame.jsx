import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { getRemoteStore } from '../store/StoreContext.jsx';
import { firebaseConfigured } from '../firebase.js';

export default function JoinGame() {
  const { code } = useParams();
  const upperCode = (code || '').toUpperCase();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [gameState, setGameState] = useState(null);

  // Detect if you already joined this game from this device — skip the name prompt.
  useEffect(() => {
    if (!firebaseConfigured) return;
    const existing = localStorage.getItem(`bg_player_${upperCode}`);
    if (existing) {
      nav(`/game/${upperCode}`, { replace: true });
    }
  }, [upperCode, nav]);

  useEffect(() => {
    if (!firebaseConfigured) return;
    const store = getRemoteStore(upperCode);
    const unsub = store.subscribe(setGameState);
    setGameState(store.getState());
    return unsub;
  }, [upperCode]);

  if (!firebaseConfigured) {
    return (
      <div className="screen">
        <header className="app-header">
          <Link to="/" className="back-link">← Home</Link>
          <h2>Join</h2>
          <span />
        </header>
        <div className="card warn-card">
          This site doesn't have invite-mode set up. Ask the host to send you the link from their device's URL bar.
        </div>
      </div>
    );
  }

  const exists = gameState && Object.keys(gameState.players || {}).length > 0;
  const gameInProgress = gameState && gameState.currentGame;
  const miniFantasyLocked = gameState && gameState.miniFantasy && gameState.miniFantasy.status !== 'setup';

  const join = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    setErr(null);
    try {
      const store = getRemoteStore(upperCode);
      const id = await store.addPlayer(trimmed);
      localStorage.setItem(`bg_player_${upperCode}`, id);
      nav(`/game/${upperCode}`, { replace: true });
    } catch (e) {
      console.error(e);
      setErr(e.message || 'Could not join');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <header className="app-header">
        <Link to="/" className="back-link">← Home</Link>
        <h2>Join "{upperCode}"</h2>
        <span />
      </header>

      {!exists && (
        <div className="card warn-card">
          Waiting for game data... If this stays a while, double-check the link.
        </div>
      )}

      {exists && gameInProgress === 'mini-fantasy' && miniFantasyLocked && (
        <div className="card warn-card">
          Mini Fantasy has already drafted. You can't join this one — wait for the next game.
        </div>
      )}

      <form className="add-player" onSubmit={join}>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          maxLength={20}
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!name.trim() || busy || (gameInProgress === 'mini-fantasy' && miniFantasyLocked)}
        >
          {busy ? '...' : 'Join'}
        </button>
      </form>

      {err && <div className="error">{err}</div>}
    </div>
  );
}
