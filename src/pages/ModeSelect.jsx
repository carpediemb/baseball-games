import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { resetLocalStore } from '../store/StoreContext.jsx';
import { firebaseConfigured } from '../firebase.js';

export default function ModeSelect() {
  const nav = useNavigate();

  const startLocal = () => {
    resetLocalStore();
    nav('/local/players');
  };

  return (
    <div className="screen">
      <header className="app-header">
        <Link to="/" className="back-link">← Back</Link>
        <h2>Choose a mode</h2>
        <span />
      </header>

      <div className="card-list">
        <button className="card big" onClick={startLocal}>
          <div className="card-title">📱 Single Device</div>
          <div className="card-sub">One phone or tablet — the host enters everyone's picks.</div>
        </button>

        <button
          className="card big"
          onClick={() => nav('/host')}
          disabled={!firebaseConfigured}
          title={firebaseConfigured ? '' : 'Firebase not configured — see README'}
        >
          <div className="card-title">🔗 Invite Others</div>
          <div className="card-sub">
            Share a link — each player joins on their own phone.
            {!firebaseConfigured && <div className="warn">⚠️ Add Firebase config in .env to enable</div>}
          </div>
        </button>
      </div>
    </div>
  );
}
