import Phaser from 'phaser';
import { MAP_SCALE, toWorld, type BuildingSpec, type RoofStyle } from '@sat/shared';

const S = MAP_SCALE;
const px = (n: number) => n * S;

const INK = 0x28352c;

const ROOF: Record<RoofStyle, { top: number; edge: number; wall: number; glass: number }> = {
  glass: { top: 0x9dc3cc, edge: 0x79a6b1, wall: 0x6d8f98, glass: 0x8fc3d4 },
  teal: { top: 0x5c9c8f, edge: 0x457c72, wall: 0x3f6f66, glass: 0x8bc4b9 },
  cream: { top: 0xe0d4b6, edge: 0xc2b391, wall: 0xa89a79, glass: 0x9ec2c9 },
  slate: { top: 0x97a1ae, edge: 0x79838f, wall: 0x6c757f, glass: 0x9dc4cc },
  sand: { top: 0xd3bb8b, edge: 0xb19d72, wall: 0x93815c, glass: 0x9cc0c4 },
  brick: { top: 0xbe8064, edge: 0x9e654d, wall: 0x8a563f, glass: 0x9cc2c8 },
  metal: { top: 0xa6b0b8, edge: 0x87929b, wall: 0x76828b, glass: 0x9cc4cc },
};

function shadow(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, alpha = 0.18) {
  g.fillStyle(0x1b2a1c, alpha);
  g.fillRoundedRect(x + px(6), y + px(8), w, h, px(5));
}

export function drawBuilding(scene: Phaser.Scene, b: BuildingSpec): void {
  const x = toWorld(b.x);
  const y = toWorld(b.y);
  const w = toWorld(b.w);
  const h = toWorld(b.h);
  const palette = ROOF[b.roof];

  const g = scene.add.graphics().setDepth(-958);
  shadow(g, x, y, w, h);

  // ground-level facade (visible around the roof)
  g.fillStyle(palette.wall, 1);
  g.fillRoundedRect(x, y, w, h, px(4));
  g.lineStyle(px(2.4), INK, 1);
  g.strokeRoundedRect(x, y, w, h, px(4));

  // roof slab
  const inset = px(9);
  const fl = b.floors;
  g.fillStyle(palette.edge, 1);
  g.fillRoundedRect(x + inset, y + inset, w - inset * 2, h - inset * 2, px(3));
  g.fillStyle(palette.top, 1);
  g.fillRoundedRect(x + inset + px(3), y + inset + px(3), w - inset * 2 - px(6), h - inset * 2 - px(6), px(3));
  g.lineStyle(px(1.4), palette.edge, 1);
  g.strokeRoundedRect(x + inset + px(3), y + inset + px(3), w - inset * 2 - px(6), h - inset * 2 - px(6), px(3));

  // glass bands across the roof (top-down skylights / atrium)
  const bands = fl >= 4 ? 4 : fl >= 3 ? 3 : fl >= 2 ? 2 : 1;
  const bh = (h - inset * 2 - px(12)) / (bands * 2 - 1);
  for (let i = 0; i < bands; i++) {
    const by = y + inset + px(6) + i * bh * 2;
    g.fillStyle(palette.glass, 0.85);
    g.fillRect(x + inset + px(10), by, w - inset * 2 - px(20), bh);
    g.lineStyle(px(0.8), 0xffffff, 0.25);
    g.strokeRect(x + inset + px(10), by, w - inset * 2 - px(20), bh);
  }

  // rooftop plant boxes
  g.fillStyle(0x5d8f4a, 1);
  for (let i = 0; i < Math.max(2, Math.round(w / px(90))); i++) {
    const bx = x + inset + px(16) + i * ((w - inset * 2 - px(32)) / Math.max(2, Math.round(w / px(90))));
    g.fillRoundedRect(bx, y + h - inset - px(18), px(16), px(8), px(3));
  }

  // front facade with windows facing the entrance
  const facadeDepth = px(17);
  if (b.entrance === 's') {
    g.fillStyle(palette.wall, 1);
    g.fillRect(x + px(4), y + h - facadeDepth, w - px(8), facadeDepth);
    g.fillStyle(0x2f4a4f, 0.9);
    for (let i = 0; i < Math.floor(w / px(30)); i++) {
      g.fillRect(x + px(10) + i * px(30), y + h - facadeDepth + px(4), px(18), facadeDepth - px(8));
    }
    // entrance canopy
    g.fillStyle(0xe8dfc8, 1);
    g.fillRoundedRect(x + w / 2 - px(34), y + h - px(3), px(68), px(16), px(4));
    g.lineStyle(px(1.6), INK, 0.8);
    g.strokeRoundedRect(x + w / 2 - px(34), y + h - px(3), px(68), px(16), px(4));
    g.fillStyle(0x6b7e85, 1);
    g.fillRect(x + w / 2 - px(28), y + h + px(8), px(56), px(6));
  } else if (b.entrance === 'n') {
    g.fillStyle(palette.wall, 1);
    g.fillRect(x + px(4), y + px(4), w - px(8), facadeDepth);
    g.fillStyle(0x2f4a4f, 0.9);
    for (let i = 0; i < Math.floor(w / px(30)); i++) {
      g.fillRect(x + px(10) + i * px(30), y + px(8), px(18), facadeDepth - px(6));
    }
    g.fillStyle(0xe8dfc8, 1);
    g.fillRoundedRect(x + w / 2 - px(34), y - px(13), px(68), px(16), px(4));
    g.lineStyle(px(1.6), INK, 0.8);
    g.strokeRoundedRect(x + w / 2 - px(34), y - px(13), px(68), px(16), px(4));
  } else {
    const side = b.entrance === 'e';
    g.fillStyle(0xe8dfc8, 1);
    g.fillRoundedRect(side ? x + w - px(3) : x - px(12), y + h / 2 - px(26), px(15), px(52), px(4));
    g.lineStyle(px(1.6), INK, 0.8);
    g.strokeRoundedRect(side ? x + w - px(3) : x - px(12), y + h / 2 - px(26), px(15), px(52), px(4));
  }

  // roof highlight
  g.lineStyle(px(1.2), 0xffffff, 0.22);
  g.lineBetween(x + inset + px(5), y + inset + px(5), x + w - inset - px(5), y + inset + px(5));

  // building name plate (only when the sign is not drawn on the roof)
  if (!b.signInside) {
    const tx = scene.add.text(x + w / 2, y + h / 2, b.name.toUpperCase(), {
      fontFamily: 'Arial, sans-serif',
      fontSize: `${Math.round(px(11))}px`,
      color: '#f6f0e2',
      fontStyle: 'bold',
      backgroundColor: '#4d5a4c',
      padding: { x: px(5), y: px(2) },
    });
    tx.setOrigin(0.5).setDepth(-955);
  }
}

export function drawTree(scene: Phaser.Scene, rx: number, ry: number, kind: 'coconut' | 'rain' | 'palm'): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const g = scene.add.graphics({ x, y });
  g.setDepth(y);

  g.fillStyle(0x1b2a1c, 0.2);
  g.fillEllipse(0, 2, px(36), px(14));

  const trunkH = kind === 'coconut' ? px(34) : kind === 'palm' ? px(28) : px(26);
  g.fillStyle(0x8c6a46, 1);
  g.fillRect(-px(2.6), -trunkH, px(5.2), trunkH);
  g.lineStyle(px(1), 0x5d4429, 0.6);
  g.strokeRect(-px(2.6), -trunkH, px(5.2), trunkH);
  g.fillStyle(0x74563a, 1);
  g.fillRect(-px(5), -px(4), px(10), px(4));

  const cy = -trunkH - px(10);
  const outline = 0x2c5228;
  if (kind === 'rain') {
    const blobs: Array<[number, number, number]> = [
      [-px(12), -px(2), px(22)],
      [px(12), -px(2), px(22)],
      [0, -px(14), px(26)],
      [0, px(2), px(24)],
    ];
    for (const [bx, by, br] of blobs) {
      g.fillStyle(0x3f7233, 1);
      g.fillCircle(bx, cy + by, br + px(1.5));
    }
    for (const [bx, by, br] of blobs) {
      g.fillStyle(0x568e3f, 1);
      g.fillCircle(bx - px(1), cy + by - px(1), br);
    }
    g.fillStyle(0x6fa851, 1);
    g.fillCircle(-px(7), cy - px(12), px(9));
  } else if (kind === 'palm') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const lx = Math.cos(a) * px(19);
      const ly = Math.sin(a) * px(10) + cy;
      g.fillStyle(0x437c38, 1);
      g.fillEllipse(lx, ly, px(30), px(11));
      g.fillStyle(0x5d9a44, 1);
      g.fillEllipse(lx * 0.9, ly - px(1), px(26), px(9));
    }
    g.fillStyle(0x2f5c2a, 0.9);
    g.fillCircle(0, cy, px(5));
  } else {
    g.fillStyle(outline, 1);
    g.fillCircle(0, cy, px(25));
    g.fillStyle(0x487f39, 1);
    g.fillCircle(-px(2), cy, px(23));
    g.fillStyle(0x5d9645, 1);
    g.fillCircle(-px(8), cy - px(7), px(15));
    g.fillStyle(0x75ab55, 1);
    g.fillCircle(-px(12), cy - px(12), px(8));
    g.fillStyle(0x355f2f, 1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      g.fillCircle(Math.cos(a) * px(12), cy + Math.sin(a) * px(12), px(4));
    }
  }
}

export function drawBush(scene: Phaser.Scene, rx: number, ry: number, rr: number): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const r = toWorld(rr);
  const g = scene.add.graphics({ x, y });
  g.setDepth(y + 18);

  g.fillStyle(0x1b2a1c, 0.16);
  g.fillEllipse(0, r * 0.32, r * 2.1, r * 0.7);

  const blobs: Array<[number, number, number, number]> = [
    [-r * 0.62, 0, r * 0.72, 0x355f2c],
    [r * 0.6, 0, r * 0.68, 0x355f2c],
    [0, -r * 0.28, r * 0.86, 0x3c6b31],
    [-r * 0.28, r * 0.24, r * 0.64, 0x447a37],
    [r * 0.3, r * 0.3, r * 0.6, 0x447a37],
  ];
  for (const [bx, by, br, c] of blobs) {
    g.fillStyle(c, 1);
    g.fillCircle(bx, by, br);
  }
  g.fillStyle(0x5c9a45, 1);
  g.fillCircle(-r * 0.3, -r * 0.3, r * 0.44);
  g.fillStyle(0x76b45a, 0.9);
  g.fillCircle(-r * 0.42, -r * 0.44, r * 0.2);
  g.fillStyle(0x8ec76d, 0.65);
  g.fillCircle(r * 0.28, -r * 0.1, r * 0.12);
}

const CAR_COLORS = [0xe2e4e6, 0xc94f43, 0x3d7fb5, 0x3f8c5e, 0x8c8f96, 0xe0b03f];

export function drawCar(scene: Phaser.Scene, rx: number, ry: number, rot: number, color: number): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const g = scene.add.graphics({ x, y });
  g.setRotation(Phaser.Math.DegToRad(rot));
  g.setDepth(y);

  const w = px(24);
  const h = px(44);
  g.fillStyle(0x1b2a1c, 0.24);
  g.fillRoundedRect(-w / 2 + px(2), -h / 2 + px(4), w, h, px(6));

  g.fillStyle(CAR_COLORS[color % CAR_COLORS.length], 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, px(6));
  g.lineStyle(px(1.4), INK, 0.75);
  g.strokeRoundedRect(-w / 2, -h / 2, w, h, px(6));

  g.fillStyle(0x2c3d42, 0.85);
  g.fillRoundedRect(-w / 2 + px(3), -h / 2 + px(8), w - px(6), h * 0.3, px(3));
  g.fillRoundedRect(-w / 2 + px(3), h / 2 - px(13), w - px(6), h * 0.2, px(3));
  g.fillStyle(0x9fd3de, 0.85);
  g.fillRoundedRect(-w / 2 + px(4), -h / 2 + px(9), w - px(8), h * 0.16, px(2));
  g.fillStyle(0xdfe6e4, 0.75);
  g.fillRoundedRect(-w / 2 + px(4), h / 2 - px(12), w - px(8), h * 0.11, px(2));

  g.fillStyle(0x24282b, 1);
  for (const sy of [-h * 0.28, h * 0.28]) {
    g.fillRoundedRect(-w / 2 - px(2), sy - px(4), px(3.5), px(8), px(1.5));
    g.fillRoundedRect(w / 2 - px(1.5), sy - px(4), px(3.5), px(8), px(1.5));
  }
}

export function drawBench(scene: Phaser.Scene, rx: number, ry: number, rot: number): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const g = scene.add.graphics({ x, y });
  g.setRotation(Phaser.Math.DegToRad(rot));
  g.setDepth(y);

  g.fillStyle(0x1b2a1c, 0.2);
  g.fillEllipse(0, px(3), px(42), px(12));
  g.fillStyle(0x8a5f3c, 1);
  g.fillRoundedRect(-px(19), -px(4), px(38), px(8), px(2));
  g.fillStyle(0xa87749, 1);
  g.fillRect(-px(18), -px(4), px(36), px(3));
  g.fillStyle(0x5d5f62, 1);
  g.fillRect(-px(16), px(4), px(3), px(4));
  g.fillRect(px(13), px(4), px(3), px(4));
}

export function drawLamp(scene: Phaser.Scene, rx: number, ry: number): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const g = scene.add.graphics({ x, y });
  g.setDepth(y);
  g.fillStyle(0x1b2a1c, 0.22);
  g.fillEllipse(0, px(2), px(16), px(6));
  g.fillStyle(0x596266, 1);
  g.fillCircle(0, 0, px(3.2));
  g.fillStyle(0x8a9498, 1);
  g.fillCircle(-px(0.8), -px(0.8), px(1.6));
  g.fillStyle(0xfff2c4, 0.85);
  g.fillCircle(0, -px(5), px(2.2));
}

export function drawTable(scene: Phaser.Scene, rx: number, ry: number, umbrella: boolean): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const g = scene.add.graphics({ x, y });
  g.setDepth(y);
  g.fillStyle(0x1b2a1c, 0.2);
  g.fillEllipse(0, px(4), px(26), px(10));
  if (umbrella) {
    g.fillStyle(0xc4553f, 1);
    g.fillCircle(0, -px(8), px(17));
    g.fillStyle(0xd9694f, 1);
    for (let i = 0; i < 4; i++) {
      g.slice(0, -px(8), px(17), Phaser.Math.DegToRad(i * 90), Phaser.Math.DegToRad(i * 90 + 45), false);
      g.fillPath();
    }
    g.fillStyle(0x9b3f2e, 1);
    g.fillCircle(0, -px(8), px(2.4));
  } else {
    g.fillStyle(0xe6ddc7, 1);
    g.fillCircle(0, -px(2), px(10));
  }
  g.fillStyle(0xf1ead6, 1);
  g.fillCircle(0, px(2), px(6));
}

export function drawGazebo(scene: Phaser.Scene, rx: number, ry: number, rr: number): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const r = toWorld(rr);
  const g = scene.add.graphics({ x, y });
  g.setDepth(y + 6);

  g.fillStyle(0x1b2a1c, 0.22);
  g.fillEllipse(px(4), px(6), r * 2.3, r * 1.7);

  g.fillStyle(0xa8473f, 1);
  g.fillCircle(0, 0, r);
  g.lineStyle(px(2), 0x6f2d28, 1);
  g.strokeCircle(0, 0, r);

  g.fillStyle(0xc96054, 1);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.slice(0, 0, r - px(2), a, a + Math.PI / 8, false);
    g.fillPath();
  }
  g.fillStyle(0xe8d7b8, 1);
  g.fillCircle(0, 0, r * 0.55);
  g.fillStyle(0x9b4a40, 1);
  g.fillCircle(0, -r * 0.08, r * 0.18);
  g.lineStyle(px(1.4), 0xf3e9d4, 0.8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.lineBetween(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
  }
}

export function drawSign(scene: Phaser.Scene, rx: number, ry: number, label: string): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const g = scene.add.graphics({ x, y });
  g.setDepth(y);
  g.fillStyle(0x1b2a1c, 0.2);
  g.fillEllipse(0, px(3), px(26), px(8));
  g.fillStyle(0x5e6a63, 1);
  g.fillRect(-px(1.6), -px(22), px(3.2), px(24));
  g.fillStyle(0x2f4a3a, 1);
  g.fillRoundedRect(-px(22), -px(34), px(44), px(13), px(2));
  g.lineStyle(px(1), 0xdfe8da, 0.9);
  g.strokeRoundedRect(-px(22), -px(34), px(44), px(13), px(2));
  const txt = scene.add.text(x, y - px(27.5), label, {
    fontFamily: 'Arial, sans-serif',
    fontSize: `${Math.round(px(6.4))}px`,
    color: '#eef4e9',
    fontStyle: 'bold',
  });
  txt.setOrigin(0.5).setDepth(y + 1);
}

export function drawRoundabout(scene: Phaser.Scene, rx: number, ry: number, rr: number): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const r = toWorld(rr);
  const g = scene.add.graphics({ x, y }).setDepth(-975);

  g.fillStyle(0x6d717b, 1);
  g.fillCircle(0, 0, r);
  g.lineStyle(px(4), 0xd8d2b8, 0.9);
  g.strokeCircle(0, 0, r - px(2));
  g.lineStyle(px(1.5), 0x4b4f58, 1);
  g.strokeCircle(0, 0, r);

  const gr = toWorld(30);
  g.fillStyle(0x547f3f, 1);
  g.fillCircle(0, 0, gr);
  g.lineStyle(px(2.4), 0xbfae8b, 1);
  g.strokeCircle(0, 0, gr);
  g.fillStyle(0x6b9a50, 1);
  g.fillCircle(0, 0, gr * 0.8);

  // fountain
  g.fillStyle(0x3f7f8f, 1);
  g.fillCircle(0, 0, gr * 0.56);
  g.fillStyle(0x66a9b8, 1);
  g.fillCircle(0, 0, gr * 0.48);
  g.fillStyle(0xd6ecf0, 0.95);
  g.fillCircle(0, 0, gr * 0.18);
  g.fillStyle(0x9fc9cf, 0.9);
  g.fillCircle(0, 0, gr * 0.3);
  g.lineStyle(px(1.2), 0xffffff, 0.45);
  g.strokeCircle(0, 0, gr * 0.55);
}

export function drawPlayground(scene: Phaser.Scene, rx: number, ry: number, rr: number): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const r = toWorld(rr);
  const g = scene.add.graphics({ x, y }).setDepth(-975);

  g.fillStyle(0x1b2a1c, 0.12);
  g.fillEllipse(px(4), px(6), r * 2.2, r * 2.1);
  g.fillStyle(0xa5574d, 1);
  g.fillCircle(0, 0, r);
  g.fillStyle(0xb9675b, 1);
  g.fillCircle(0, 0, r * 0.9);
  g.lineStyle(px(3), 0xf1e6d2, 0.85);
  g.strokeCircle(0, 0, r * 0.78);
  g.lineStyle(px(1.6), 0xf1e6d2, 0.55);
  g.strokeCircle(0, 0, r * 0.5);
  g.lineStyle(px(1.6), 0xf1e6d2, 0.45);
  g.lineBetween(-r * 0.75, 0, r * 0.75, 0);
  g.lineBetween(0, -r * 0.75, 0, r * 0.75);
}

export function drawHelipad(scene: Phaser.Scene, rx: number, ry: number, rr: number): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const r = toWorld(rr);
  const g = scene.add.graphics({ x, y }).setDepth(-975);

  g.fillStyle(0x585c66, 1);
  g.fillCircle(0, 0, r);
  g.lineStyle(px(2.5), 0xe9e4d2, 0.9);
  g.strokeCircle(0, 0, r * 0.86);
  g.lineBetween(-r * 0.34, -r * 0.4, -r * 0.34, r * 0.4);
  g.lineBetween(r * 0.34, -r * 0.4, r * 0.34, r * 0.4);
  g.lineBetween(-r * 0.34, 0, r * 0.34, 0);
  g.lineStyle(px(1), 0xd8d2b8, 0.5);
  g.strokeCircle(0, 0, r * 0.95);
}

export function drawPond(scene: Phaser.Scene, rx: number, ry: number, rrx: number, rry: number): void {
  const x = toWorld(rx);
  const y = toWorld(ry);
  const rxw = toWorld(rrx);
  const ryw = toWorld(rry);
  const g = scene.add.graphics({ x, y }).setDepth(-975);

  g.fillStyle(0xc9b98f, 1);
  g.fillEllipse(0, 0, rxw * 2.3, ryw * 2.4);
  g.fillStyle(0x3f7c96, 1);
  g.fillEllipse(0, 0, rxw * 2, ryw * 2);
  g.fillStyle(0x4d93ac, 1);
  g.fillEllipse(0, 0, rxw * 1.82, ryw * 1.8);
  g.fillStyle(0x6ab0c2, 0.35);
  g.fillEllipse(-rxw * 0.25, -ryw * 0.25, rxw * 0.9, ryw * 0.7);
  g.lineStyle(px(1.5), 0xb8dbe4, 0.5);
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.arc(-rxw * 0.3 + i * rxw * 0.16, -ryw * 0.1 + (i % 2) * ryw * 0.2, rxw * 0.12, 0.2, Math.PI - 0.4);
    g.strokePath();
  }
  g.fillStyle(0x5f9a45, 1);
  for (const [lx, ly, lr] of [
    [-rxw * 0.55, ryw * 0.4, px(7)],
    [rxw * 0.5, -ryw * 0.45, px(6)],
    [rxw * 0.2, ryw * 0.55, px(5)],
  ]) {
    g.fillCircle(lx, ly, lr);
    g.fillStyle(0x86bb64, 1);
    g.fillCircle(lx + px(1.5), ly - px(1.5), lr * 0.5);
    g.fillStyle(0x5f9a45, 1);
  }

  // bridge
  g.fillStyle(0x9d7649, 1);
  g.fillRect(toWorld(96 - 165), toWorld(286 - 238) - px(4), toWorld(74), toWorld(18));
  g.fillStyle(0xb98f5a, 1);
  g.fillRect(toWorld(96 - 165), toWorld(286 - 238) - px(4), toWorld(74), px(4));
  g.lineStyle(px(1), 0x6f5231, 0.8);
  for (let i = 0; i < 7; i++) {
    g.lineBetween(toWorld(96 - 165) + i * toWorld(10), toWorld(286 - 238) - px(4), toWorld(96 - 165) + i * toWorld(10), toWorld(286 - 238) + toWorld(14));
  }
}
