import React, { useMemo, useState } from 'react';
import { useGameState, useIsHost, useStore } from '../store/StoreContext.jsx';

export default function Lobby() {
  const store = useStore();
  const state = useGameState();
  const isHost = useIsHost();
  const myId = store.myPlayerId();
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => `${window.location.origin}/join/${state.code}`, [state.code]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (e) {
      // ignore — user can long-press to copy
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join my Baseball Game',
          text: `Join the game (code ${state.code})`,
          url: shareUrl,
        });
      } catch (e) { /* user cancelled */ }
    } else {
      copy();
    }
  };

  return (
    <div className="screen">
      <header className="app-header">
        <span />
        <h2>Lobby · {state.code}</h2>
        <span />
      </header>

      <div className="card">
        <div className="invite-label">Share this link to invite players</div>
        <div className="invite-url">{shareUrl}</div>
        <div className="invite-actions">
          <button className="btn" onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</button>
          <button className="btn btn-primary" onClick={share}>Share</button>
        </div>
      </div>

      <h3 className="section-title">Players ({state.playerOrder.length})</h3>
      <ul className="player-list">
        {state.playerOrder.map(id => {
          const p = state.players[id];
          if (!p) return null;
          return (
            <li key={id}>
              <span className="name">
                {p.name}
                {id === state.hostId && <span className="badge">host</span>}
                {id === myId && <span className="badge me">you</span>}
              </span>
            </li>
          );
        })}
      </ul>

      {isHost ? (
        <>
          <h3 className="section-title">Pick a game</h3>
          <div className="card-list">
            <button className="card big" onClick={() => store.selectGame('moundball')}>
              <div className="card-title">🟫🟩 Moundball</div>
              <div className="card-sub">Dirt or Grass — guess every pitch.</div>
            </button>
            <button
              className="card big"
              onClick={() => store.selectGame('mini-fantasy')}
              disabled={state.playerOrder.length < 1}
            >
              <div className="card-title">⚾ Mini Fantasy</div>
              <div className="card-sub">Draft the lineup, score the at-bats.</div>
            </button>
          </div>
        </>
      ) : (
        <div className="card">
          Waiting for the host to start a game...
        </div>
      )}
    </div>
  );
}
