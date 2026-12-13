import { useEffect, useRef, useState } from 'react';
import { createGame } from '../game/createGame';

export function GameCanvas({ roundKey }: { roundKey: string }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!hostRef.current) return;
    setReady(false);
    const game = createGame(hostRef.current);
    if (import.meta.env.DEV) {
      (window as unknown as { __satGame?: unknown }).__satGame = game;
    }
    const id = window.setTimeout(() => setReady(true), 700);
    return () => {
      window.clearTimeout(id);
      game.destroy(true);
    };
  }, [roundKey]);

  return (
    <>
      <div className="game-mount" ref={hostRef} />
      {!ready && <div className="loading-veil">Building Infopark Phase 1…</div>}
    </>
  );
}
