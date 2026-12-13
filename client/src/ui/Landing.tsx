import { useState } from 'react';
import { createRoom, joinRoom, readName, getState, leaveRoom } from '../lib/store';
import { IconLeaf, IconMapPin, IconTimer, IconUsers } from './Icons';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function Landing() {
  const [name, setName] = useState(readName());
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const { busy, error, connected, room } = getState();

  const cleanCode = (value: string) =>
    value
      .toUpperCase()
      .split('')
      .filter((c) => CODE_ALPHABET.includes(c))
      .join('')
      .slice(0, 6);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connected || busy) return;
    if (mode === 'create') createRoom(name);
    else if (code.length === 6) joinRoom(code, name);
  };

  if (room) {
    // A room exists but the lobby is rendering above; keep a way back out.
    return (
      <div className="panel">
        <div className="card" style={{ textAlign: 'center' }}>
          <p className="lede">Connecting you back to room {room.code}…</p>
          <button className="btn ghost" onClick={leaveRoom}>
            Leave room
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="landing">
      <div className="landing-art" aria-hidden="true">
        <img src="/assets/campus-map.png" alt="" />
        <div className="landing-art-caption">
          <span className="mono">SAT MAP 01</span>
          <span>Infopark Phase 1 · Kochi</span>
        </div>
      </div>

      <div className="landing-content">
        <div className="landing-brand">
          <span className="logo">SAT</span>
          <span className="tagline">Hide. Seek. Survive.</span>
        </div>

        <h1>
          22 hiding spots.
          <br />
          One frightened catcher.
        </h1>
        <p className="landing-lede">
          A private-room hide-and-seek across the Infopark Phase 1 campus. Thapasya, Park Centre, Vismaya, the pond
          gazebo, the central roundabout — every bush is a chance to vanish.
        </p>

        <form className="menu-card" onSubmit={submit}>
          <label className="field">
            <span className="field-label">Your name</span>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Anand"
              maxLength={14}
              autoComplete="nickname"
            />
          </label>

          <div className="mode-switch" role="tablist" aria-label="Play mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'create'}
              className={mode === 'create' ? 'active' : ''}
              onClick={() => setMode('create')}
            >
              Create room
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'join'}
              className={mode === 'join' ? 'active' : ''}
              onClick={() => setMode('join')}
            >
              Join with code
            </button>
          </div>

          {mode === 'join' && (
            <label className="field">
              <span className="field-label">Room code</span>
              <input
                className="input code-input"
                value={code}
                onChange={(e) => setCode(cleanCode(e.target.value))}
                placeholder="ABC123"
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                aria-label="Six character room code"
              />
            </label>
          )}

          <button className="btn primary menu-submit" type="submit" disabled={!connected || busy || (mode === 'join' && code.length !== 6)}>
            {busy ? 'Connecting…' : !connected ? 'Connecting to server…' : mode === 'create' ? 'Create private room' : 'Join room'}
          </button>

          <p className="error-text" role="status">
            {error ?? ''}
          </p>
        </form>

        <ul className="facts">
          <li>
            <IconUsers size={16} /> 2–8 players
          </li>
          <li>
            <IconTimer size={16} /> 20s hide · 10 min seek
          </li>
          <li>
            <IconLeaf size={16} /> 20 bush hiding spots
          </li>
          <li>
            <IconMapPin size={16} /> Infopark Phase 1
          </li>
        </ul>

        <p className="controls-note">
          <strong>Controls</strong> — WASD / arrow keys, or the on-screen stick. Catcher: Space or the Catch button.
        </p>
      </div>
    </div>
  );
}
