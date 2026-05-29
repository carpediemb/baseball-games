import React from 'react';
import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <div className="screen home">
      <div className="hero">
        <div className="logo">⚾</div>
        <h1>Baseball Games</h1>
        <p className="tagline">Pick a game, add your crew, and play.</p>
      </div>
      <div className="actions">
        <Link to="/mode" className="btn btn-primary btn-xl">Start a Game</Link>
      </div>
    </div>
  );
}
