import Phaser from 'phaser';
import { PlayScene } from './PlayScene';

export function createGame(parent: HTMLElement): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#2a3b28',
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: parent.clientWidth || window.innerWidth,
      height: parent.clientHeight || window.innerHeight,
    },
    render: {
      antialias: true,
      powerPreference: 'high-performance',
    },
    fps: { target: 60, min: 30 },
    audio: { noAudio: true },
    scene: [PlayScene],
    input: { activePointers: 3, touch: { capture: true } },
    disableContextMenu: true,
  });
}
