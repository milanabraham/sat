import { useEffect, useRef, useState } from 'react';
import { setJoystick, resetJoystick } from '../lib/joystick';

/** Touch virtual joystick (left thumb zone). Renders nothing on desktop. */
export function JoystickZone() {
  const [stick, setStick] = useState<{ bx: number; by: number; dx: number; dy: number } | null>(null);
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerId = useRef<number | null>(null);

  useEffect(() => resetJoystick, []);

  const handleDown = (e: React.PointerEvent) => {
    if (pointerId.current !== null) return;
    pointerId.current = e.pointerId;
    (e.target as Element).setPointerCapture(e.pointerId);
    const rect = baseRef.current?.getBoundingClientRect();
    const bx = rect ? rect.left + rect.width / 2 : e.clientX;
    const by = rect ? rect.top + rect.height / 2 : e.clientY;
    setStick({ bx, by, dx: 0, dy: 0 });
    setJoystick(0, 0);
  };

  const handleMove = (e: React.PointerEvent) => {
    if (pointerId.current !== e.pointerId || !stick) return;
    const maxR = 52;
    let dx = e.clientX - stick.bx;
    let dy = e.clientY - stick.by;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    setStick({ ...stick, dx, dy });
    setJoystick(dx / maxR, dy / maxR);
  };

  const handleUp = (e: React.PointerEvent) => {
    if (pointerId.current !== e.pointerId) return;
    pointerId.current = null;
    setStick(null);
    resetJoystick();
  };

  return (
    <div
      className="joystick-zone"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      <div className="joystick-base" ref={baseRef}>
        {stick && (
          <div
            className="joystick-stick"
            style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }}
          />
        )}
      </div>
    </div>
  );
}
