import { useEffect, useState } from 'react';
import type { PlayerPublic, RoomState } from '@sat/shared';
import { MAX_PLAYERS } from '@sat/shared';
import { leaveRoom, rematch, setReady, startGame, getState, colorIndex } from '../lib/store';
import { IconCheck, IconCopy, IconCrown, IconExit } from './Icons';

export function Lobby({ room, myId }: { room: RoomState; myId: string | null }) {
  const [copied, setCopied] = useState(false);
  const me = room.players.find((p) => p.id === myId);
  const isHost = me?.host ?? false;
  const others = room.players.filter((p) => !p.host && !p.ready);
  const canStart = isHost && room.players.length >= 2 && others.length === 0;

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="panel">
      <div className="card wide">
        <div className="section-label" style={{ marginTop: 0 }}>
          Private room
        </div>
        <div className="code-box">
          <span className="code">{room.code}</span>
          <button className="copy-btn" onClick={copy} aria-label="Copy room code">
            {copied ? <IconCheck size={15} /> : <IconCopy size={15} />}
            <span style={{ marginLeft: 6 }}>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <div className="section-label">
          Players ({room.players.length}/{MAX_PLAYERS})
        </div>
        <div className="players-grid">
          {room.players.map((p) => (
            <PlayerChip key={p.id} p={p} />
          ))}
        </div>

        {room.players.length < 2 && (
          <p className="hint">Share the code with friends. You need at least 2 players to start.</p>
        )}
        {room.players.length >= 2 && others.length > 0 && (
          <p className="hint">Waiting for {others.map((p) => p.name).join(', ')} to get ready.</p>
        )}

        <div className="section-label">How it plays</div>
        <p className="hint" style={{ marginTop: 0 }}>
          One random Catcher waits 20 seconds while Hiders scatter across Infopark Phase 1 — duck into bushes to
          disappear. Then the 10-minute seek begins. Survive to win.
        </p>

        <div className="btn-row" style={{ marginTop: 16 }}>
          {isHost ? (
            <button className="btn primary" disabled={!canStart} onClick={startGame}>
              Start round
            </button>
          ) : (
            <button className="btn primary" onClick={() => setReady(!me?.ready)}>
              {me?.ready ? 'Ready ✓' : 'Ready up'}
            </button>
          )}
          <button className="btn danger" onClick={leaveRoom}>
            <IconExit size={16} />
            Leave
          </button>
        </div>
        {isHost && !canStart && room.players.length >= 2 && (
          <p className="error-text">Everyone must ready up before you can start.</p>
        )}
      </div>
    </div>
  );
}

function PlayerChip({ p }: { p: PlayerPublic }) {
  const idx = colorIndex(p.color);
  return (
    <div className={`player-chip${p.connected ? '' : ' disconnected'}`}>
      <span className="swatch" style={{ background: p.color }} data-color-idx={idx} />
      <span className="name">{p.name}</span>
      <span className="badges">
        {p.host && <IconCrown size={13} />}
        {!p.host && p.ready && (
          <span className="badge ready">
            <IconCheck size={11} />
          </span>
        )}
      </span>
    </div>
  );
}

export function Results({ myId }: { myId: string | null }) {
  const { results, room } = getState();
  if (!results || !room) return null;
  const me = room.players.find((p) => p.id === myId);
  const iAmCatcher = me?.id === results.catcherId;
  const won = iAmCatcher ? results.winner === 'catcher' : results.winner === 'hiders';
  const byId = (id: string) => room.players.find((p) => p.id === id);
  const ordered = [
    ...results.survivorIds.map((id) => ({ id, survived: true })),
    ...results.caughtIds.map((id) => ({ id, survived: false })),
  ].filter((e, i, arr) => arr.findIndex((x) => x.id === e.id) === i);

  return (
    <div className="panel">
      <div className="card results-card">
        <div className={`outcome ${won ? 'win' : 'lose'}`}>
          {won ? 'You survived!' : iAmCatcher ? 'The hiders got away' : 'You were caught'}
        </div>
        <p className="reason">
          {results.reason === 'all-caught'
            ? 'The Catcher found every last hider.'
            : results.reason === 'time-up'
              ? 'Time ran out — the hiders held on.'
              : 'The Catcher left the campus.'}
        </p>

        <div className="section-label">Round {room.round} results</div>
        <div className="results-list">
          {ordered.map(({ id, survived }) => {
            const p = byId(id);
            if (!p) return null;
            return (
              <div key={id} className={`result-row ${survived ? 'survivor' : 'caught'}`}>
                <span className="swatch" style={{ background: p.color }} />
                <span>{p.name}{p.id === myId ? ' (you)' : ''}</span>
                <span className="status">{p.id === results.catcherId ? 'Catcher' : survived ? 'Survived' : 'Caught'}</span>
              </div>
            );
          })}
        </div>

        <div className="btn-row">
          {me?.host ? (
            <button className="btn primary" onClick={rematch}>
              Rematch
            </button>
          ) : (
            <button className="btn ghost" disabled>
              Waiting for host
            </button>
          )}
          <button className="btn danger" onClick={leaveRoom}>
            <IconExit size={16} />
            Exit room
          </button>
        </div>
      </div>
    </div>
  );
}
