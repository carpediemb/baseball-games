import React from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { RemoteStoreProvider, useGameState, useStore } from '../store/StoreContext.jsx';
import Lobby from '../pages/Lobby.jsx';
import Moundball from '../games/Moundball.jsx';
import MiniFantasy from '../games/MiniFantasy.jsx';
import { firebaseConfigured } from '../firebase.js';

export default function RemoteGame() {
  const { code } = useParams();
  const upperCode = (code || '').toUpperCase();

  if (!firebaseConfigured) {
    return <Navigate to="/" replace />;
  }

  return (
    <RemoteStoreProvider code={upperCode}>
      <RemoteRouter />
    </RemoteStoreProvider>
  );
}

function RemoteRouter() {
  const state = useGameState();
  const myId = useStore().myPlayerId();

  // Player hasn't joined this device yet — bounce to join screen.
  if (!myId) {
    return <Navigate to={`/join/${state.code}`} replace />;
  }
  // Game data not loaded yet
  if (!state.hostId) {
    return (
      <div className="screen">
        <div className="card">Loading game...</div>
      </div>
    );
  }
  if (!state.currentGame) return <Lobby />;
  if (state.currentGame === 'moundball') return <Moundball />;
  if (state.currentGame === 'mini-fantasy') return <MiniFantasy />;
  return <Lobby />;
}
