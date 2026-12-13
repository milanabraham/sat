import { useEffect, useRef, useSyncExternalStore } from 'react';
import { getSocket, getState, subscribe, gameView } from './lib/store';
import { playSfx, unlockAudio } from './lib/audio';
import { Landing } from './ui/Landing';
import { Lobby, Results } from './ui/Lobby';
import { GameHud } from './ui/GameHud';
import { GameCanvas } from './ui/GameCanvas';

export default function App() {
  const state = useSyncExternalStore(subscribe, getState, getState);
  const prevPhase = useRef<string | undefined>(undefined);

  useEffect(() => {
    getSocket();
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const phase = state.room?.phase;

  useEffect(() => {
    if (phase === prevPhase.current) return;
    if (phase === 'hiding') playSfx('start');
    if (phase === 'seeking') playSfx('seek');
    prevPhase.current = phase;
  }, [phase]);

  useEffect(() => {
    if (!state.lastCaught) return;
    const myRole = state.myId ? gameView.roles[state.myId] : undefined;
    if (state.lastCaught.catcherId === state.myId) playSfx('catchSuccess');
    else if (state.lastCaught.hiderId === state.myId) playSfx('caught');
    else if (myRole === 'hider') playSfx('hide');
  }, [state.lastCaught, state.myId]);

  useEffect(() => {
    if (!state.results || !state.room) return;
    const me = state.room.players.find((p) => p.id === state.myId);
    const iAmCatcher = me?.id === state.results.catcherId;
    const won = iAmCatcher ? state.results.winner === 'catcher' : state.results.winner === 'hiders';
    playSfx(won ? 'win' : 'lose');
  }, [state.results, state.room, state.myId]);

  const room = state.room;
  const inGame = !!room && (room.phase === 'hiding' || room.phase === 'seeking' || room.phase === 'ended');
  const hasRole = !!state.myId && !!room && !!gameView.roles[state.myId];
  const showGame = inGame && hasRole;

  return (
    <div className="app-shell">
      {showGame && <GameCanvas roundKey={`${room.code}-${state.round}`} />}
      {!room && <Landing />}
      {room && room.phase === 'lobby' && <Lobby room={room} myId={state.myId} />}
      {showGame && <GameHud room={room} myId={state.myId} />}
      {inGame && !hasRole && (
        <div className="panel">
          <div className="card" style={{ textAlign: 'center' }}>
            <p className="lede" style={{ margin: 0 }}>Joining the round…</p>
          </div>
        </div>
      )}
      {state.results && room?.phase === 'ended' && <Results myId={state.myId} />}
      {state.toast && (
        <div className={`toast ${state.toast.tone}`} key={state.toast.id} role="status">
          {state.toast.text}
        </div>
      )}
      {!state.connected && room && (
        <div className="toast warn" style={{ top: 'auto', bottom: 96 }} role="status">
          Reconnecting to the campus…
        </div>
      )}
    </div>
  );
}
