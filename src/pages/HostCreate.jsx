import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { newGameCode } from '../store/gameLogic.js';
import { RemoteStore } from '../store/RemoteStore.js';
import { firebaseConfigured } from '../firebase.js';

export default function HostCreate() {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const nav = useNavigate();

  if (!firebaseConfigured) {
    return (
      <div className="screen">
        <header className="app-header">
          <Link to="/mode" className="back-link">← Back</Link>
          <h2>Invite mode</h2>
          <span />
        </header>
        <div className="card warn-card">
          <p><strong>Firebase isn't configured yet.</strong></p>
          <p>Invite-mode multiplayer needs a free Firebase Realtime Database. See the README's "Enable invite mode" section.</p>
          <p>Single-device mode works without any setup.</p>
        </div>
      </div>
    );
  }

  const create = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    setErr(null);
    try {
      // Try a few codes in case of collision
      let code = null;
      let hostId = null;
      for (let i = 0; i < 5; i++) {
        const candidate = newGameCode();
        try {
          hostId = await RemoteStore.createGame(candidate, trimmed);
          code = candidate;
          break;
        } catch (e) {
          if (i === 4) throw e;
        }
      }
      localStorage.setItem(`bg_player_${code}`, hostId);
      localStorage.setItem(`bg_host_${code}`, '1');
      nav(`/game/${code}`);
    } catch (e) {
      console.error(e);
      setErr(e.message || 'Could not create game');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <header className="app-header">
        <Link to="/mode" className="back-link">← Back</Link>
        <h2>Host a game</h2>
        <span />
      </header>

      <form className="add-player" onSubmit={create}>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          maxLength={20}
        />
        <button type="submit" className="btn btn-primary" disabled={!name.trim() || busy}>
          {busy ? '...' : 'Create'}
        </button>
      </form>

      {err && <div className="error">{err}</div>}

      <p className="hint">You'll get a link to share with the players you invite.</p>
    </div>
  );
}
