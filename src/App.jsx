import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home.jsx';
import ModeSelect from './pages/ModeSelect.jsx';
import LocalPlayerEntry from './pages/LocalPlayerEntry.jsx';
import LocalGameSelect from './pages/LocalGameSelect.jsx';
import LocalPlay from './pages/LocalPlay.jsx';
import HostCreate from './pages/HostCreate.jsx';
import JoinGame from './pages/JoinGame.jsx';
import RemoteGame from './pages/RemoteGame.jsx';
import { LocalStoreProvider } from './store/StoreContext.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/mode" element={<ModeSelect />} />

      {/* Single-device flow shares one LocalStore */}
      <Route
        path="/local/*"
        element={
          <LocalStoreProvider>
            <Routes>
              <Route path="players" element={<LocalPlayerEntry />} />
              <Route path="games" element={<LocalGameSelect />} />
              <Route path="play" element={<LocalPlay />} />
              <Route path="*" element={<Navigate to="players" replace />} />
            </Routes>
          </LocalStoreProvider>
        }
      />

      {/* Invite-mode flows */}
      <Route path="/host" element={<HostCreate />} />
      <Route path="/join/:code" element={<JoinGame />} />
      <Route path="/game/:code" element={<RemoteGame />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
