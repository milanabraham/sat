/** Shared input vector between the React virtual joystick and the Phaser scene. */
export const joystick = { x: 0, y: 0, active: false };

export function setJoystick(x: number, y: number): void {
  const len = Math.hypot(x, y);
  if (len > 1) {
    joystick.x = x / len;
    joystick.y = y / len;
  } else {
    joystick.x = x;
    joystick.y = y;
  }
  joystick.active = len > 0.12;
}

export function resetJoystick(): void {
  joystick.x = 0;
  joystick.y = 0;
  joystick.active = false;
}
