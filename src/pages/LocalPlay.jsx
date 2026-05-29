import React from 'react';
import { Navigate } from 'react-router-dom';
import { useGameState } from '../store/StoreContext.jsx';
import Moundball from '../games/Moundball.jsx';
import MiniFantasy from '../games/MiniFantasy.jsx';

export default function LocalPlay() {
  const state = useGameState();
  if (!state.currentGame) return <Navigate to="/local/games" replace />;
  if (state.currentGame === 'moundball') return <Moundball />;
  if (state.currentGame === 'mini-fantasy') return <MiniFantasy />;
  return <Navigate to="/local/games" replace />;
}
