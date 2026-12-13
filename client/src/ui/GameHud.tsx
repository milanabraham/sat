import { useEffect, useRef, useState } from 'react';
import type { RoomState } from '@sat/shared';
import { CATCH_RADIUS } from '@sat/shared';
import { gameView, leaveRoom, requestCatch, serverNow } from '../lib/store';
import { isMuted, playSfx, setMuted, unlockAudio } from '../lib/audio';
import { IconExit, IconLeaf, IconSoundOff, IconSoundOn, IconTarget, IconTimer, IconUsers } from './Icons';
import { JoystickZone } from './JoystickZone';

const formatTime = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

function useCountdown(endsAt: number | null): number | null {
  const [, force] = useState(0);
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => force((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [endsAt]);
  return endsAt ? Math.max(0, endsAt - serverNow()) : null;
}

function useHidden(): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const id = setInterval(() => {
      const h = Boolean(gameView.local?.hidden);
      setHidden((prev) => (prev === h ? prev : h));
    }, 180);
    return () => clearInterval(id);
  }, []);
  return hidden;
}

export function GameHud({ room, myId }: { room: RoomState; myId: string | null }) {
  const [muted, setMutedState] = useState(isMuted());
  const [touch] = useState(() => window.matchMedia('(any-pointer: coarse)').matches);
  const role = myId ? gameView.roles[myId] : undefined;
  const phase = room.phase;
  const remaining = useCountdown(room.endsAt);
  const hidden = useHidden();
  const me = room.players.find((p) => p.id === myId);
  const survivors = room.players.filter((p) => p.role === 'hider' && p.alive).length;
  const caughtCount = room.players.filter((p) => p.role === 'spectator').length;

  const toggleMute = () => {
    unlockAudio();
    const next = !muted;
    setMuted(next);
    setMutedState(next);
    if (!next) playSfx('join');
  };

  const exit = () => {
    if (window.confirm('Leave the round and the room?')) leaveRoom();
  };

  const doCatch = () => {
    unlockAudio();
    const local = gameView.local;
    let bestId: string | undefined;
    let bestD = Infinity;
    if (local) {
      for (const p of gameView.world?.players ?? []) {
        if (p.id === myId || !p.alive) continue;
        const d = Math.hypot(p.x - local.x, p.y - local.y);
        if (d < bestD && d <= CATCH_RADIUS + 44) {
          bestId = p.id;
          bestD = d;
        }
      }
    }
    requestCatch(bestId);
  };

  const banner =
    role === 'spectator'
      ? { title: 'Caught — spectating', sub: 'Following the Catcher', cls: 'spectator' }
      : phase === 'hiding'
        ? role === 'catcher'
          ? { title: 'You are the Catcher', sub: 'Stay put. The 10-minute seek starts soon.', cls: 'catcher' }
          : { title: 'You are a Hider', sub: hidden ? 'Hidden. Stay still.' : 'Find a bush — 20 seconds', cls: 'hider' }
        : phase === 'seeking'
          ? role === 'catcher'
            ? { title: 'Seek', sub: `${survivors} hider${survivors === 1 ? '' : 's'} left`, cls: 'catcher' }
            : { title: 'Hide', sub: hidden ? 'Hidden. Breathe.' : 'Get behind something', cls: 'hider' }
          : { title: 'Round over', sub: '', cls: '' };

  return (
    <>
      <div className="overlay-top">
        <div className="hud-left">
          <span className={`hud-pill ${room.phase === 'ended' ? 'offline' : ''}`}>
            <span className="dot" />
            {room.phase === 'hiding' ? 'Hiding phase' : room.phase === 'seeking' ? 'Seeking' : 'Round over'}
          </span>
          {remaining !== null && (
            <span className={`hud-pill timer ${remaining < 15000 ? 'low' : ''}`}>
              <IconTimer size={15} />
              {formatTime(remaining)}
            </span>
          )}
          <span className="hud-pill">
            <IconUsers size={15} />
            {survivors} left · {caughtCount} caught
          </span>
          {hidden && phase !== 'ended' && (
            <span className="hud-pill" style={{ borderColor: '#3f6b4d', color: '#c9f0d6' }}>
              <IconLeaf size={15} /> Hidden
            </span>
          )}
        </div>
        <div className="hud-right">
          <button
            className="icon-btn"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            aria-pressed={muted}
          >
            {muted ? <IconSoundOff /> : <IconSoundOn />}
          </button>
          <button className="icon-btn" onClick={exit} aria-label="Leave room">
            <IconExit />
          </button>
        </div>
      </div>

      <div className={`role-banner ${banner.cls}`}>
        <span className="title">{banner.title}</span>
        {banner.sub && <span className="sub">{banner.sub}</span>}
      </div>

      {role === 'catcher' && phase === 'seeking' && (
        <button className="catch-btn" onClick={doCatch} aria-label="Catch the nearest hider">
          <IconTarget size={20} />
          <span style={{ display: 'block', fontSize: 11, marginTop: 2, letterSpacing: '0.08em' }}>CATCH</span>
        </button>
      )}

      {role === 'spectator' && <div className="spectating-note">Spectating {me ? '' : ''}the Catcher — you are out of this round</div>}

      {role !== 'spectator' && phase !== 'ended' && (
        <>
          <JoystickZone />
          <div className="controls-hint">
            {touch ? 'Drag the stick to move' : 'WASD / arrows to move'}
            {role === 'catcher' ? (touch ? ' · CATCH to grab' : ' · Space to catch') : ''}
          </div>
        </>
      )}
    </>
  );
}
