import React, { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { LocalStore } from './LocalStore.js';
import { RemoteStore } from './RemoteStore.js';

const StoreContext = createContext(null);

// One global LocalStore for the session (lets users navigate without losing data).
let _localStoreSingleton = null;
function getLocalStore() {
  if (!_localStoreSingleton) _localStoreSingleton = new LocalStore();
  return _localStoreSingleton;
}
export function resetLocalStore() {
  _localStoreSingleton = new LocalStore();
}

// Remote stores keyed by code so we don't double-subscribe in StrictMode dev.
const _remoteStores = new Map();
export function getRemoteStore(code) {
  if (!_remoteStores.has(code)) {
    const myId = localStorage.getItem(`bg_player_${code}`);
    const store = new RemoteStore(code, myId);
    store.start();
    _remoteStores.set(code, store);
  } else {
    // Refresh playerId in case it was set after the store was first created
    const myId = localStorage.getItem(`bg_player_${code}`);
    if (myId) _remoteStores.get(code).setMyPlayerId(myId);
  }
  return _remoteStores.get(code);
}

export function LocalStoreProvider({ children }) {
  const store = getLocalStore();
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function RemoteStoreProvider({ code, children }) {
  const store = getRemoteStore(code);
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be inside a StoreProvider');
  return store;
}

export function useGameState() {
  const store = useStore();
  const subscribe = (cb) => store.subscribe(cb);
  const getSnapshot = () => store.getState();
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// Convenience hooks
export function useIsHost() {
  const store = useStore();
  useGameState(); // re-render on state change
  return store.isHost();
}
export function useMyPlayerId() {
  const store = useStore();
  useGameState();
  return store.myPlayerId();
}
