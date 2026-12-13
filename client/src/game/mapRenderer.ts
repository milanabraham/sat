import Phaser from 'phaser';
import {
  MAP,
  MAP_SCALE,
  toWorld,
  WORLD_WIDTH,
  WORLD_HEIGHT,
} from '@sat/shared';
import { makeTexture } from './textures';
import { drawBuilding, drawTree, drawBush, drawCar, drawBench, drawGazebo, drawLamp, drawTable, drawSign, drawRoundabout, drawPlayground, drawHelipad, drawPond } from './props';

const GRASS = 0x7fae57;
const GRASS_DARK = 0x6d9c4a;
const ROAD = 0x585c66;
const ROAD_EDGE = 0x494d56;
const FOOTPATH = 0xcdbfa3;
const PARKING = 0x6e727c;
const LAWN = 0x6fa452;

export function buildWorldTextures(scene: Phaser.Scene): void {
  makeTexture(scene, 'grass-tile', 256, 256, (g) => {
    g.fillStyle(GRASS, 1);
    g.fillRect(0, 0, 256, 256);
    const rnd = new Phaser.Math.RandomDataGenerator(['sat-grass']);
    for (let i = 0; i < 260; i++) {
      const x = rnd.between(0, 255);
      const y = rnd.between(0, 255);
      const dark = rnd.frac() < 0.5;
      g.fillStyle(dark ? GRASS_DARK : 0x8cbb62, 0.35);
      g.fillRect(x, y, 2, 2);
    }
  });

  makeTexture(scene, 'dirt-tile', 128, 128, (g) => {
    g.fillStyle(0x8a9a5b, 1);
    g.fillRect(0, 0, 128, 128);
  });

  makeTexture(scene, 'wall-block', 32, 32, (g) => {
    g.fillStyle(0x9c8f78, 1);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0xb5a88f, 1);
    g.fillRect(0, 0, 32, 3);
    g.fillStyle(0x867a64, 1);
    g.fillRect(0, 29, 32, 3);
  });

  makeTexture(scene, 'player-shadow', 64, 64, (g) => {
    g.fillStyle(0x000000, 0.28);
    g.slice(32, 32, 22, Phaser.Math.DegToRad(90), Phaser.Math.DegToRad(270), false);
    g.fillPath();
    g.slice(32, 32, 22, Phaser.Math.DegToRad(270), Phaser.Math.DegToRad(450), false);
    g.fillPath();
  });

  makeTexture(scene, 'glow-soft', 96, 96, (g) => {
    for (let r = 46; r > 0; r -= 2) {
      g.fillStyle(0xffffff, 0.02 * (1 - r / 46));
      g.fillCircle(48, 48, r);
    }
  });
}

export function renderStaticMap(scene: Phaser.Scene): void {
  const G = scene.add.graphics({ x: 0, y: 0 });
  G.setDepth(-1000);

  G.fillStyle(LAWN, 1);
  G.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const t = scene.add.tileSprite(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 'grass-tile').setOrigin(0);
  t.setDepth(-999);

  const rnd = new Phaser.Math.RandomDataGenerator(['lawn-texture']);
  const lawnG = scene.add.graphics().setDepth(-998);
  for (let i = 0; i < 900; i++) {
    const x = rnd.between(0, MAP.width);
    const y = rnd.between(0, MAP.height);
    lawnG.fillStyle(0x9cc46e, 0.4);
    lawnG.fillEllipse(toWorld(x), toWorld(y), toWorld(5), toWorld(2.5));
  }

  const roadG = scene.add.graphics().setDepth(-980);
  for (const road of MAP.roads) {
    const w = toWorld(road.width);
    const x1 = toWorld(road.x1);
    const y1 = toWorld(road.y1);
    const x2 = toWorld(road.x2);
    const y2 = toWorld(road.y2);
    roadG.lineStyle(w, ROAD, 1);
    roadG.lineBetween(x1, y1, x2, y2);
    roadG.lineStyle(w - toWorld(5), road.kind === 'main' ? 0x60646e : 0x5a5e68, 1);
    roadG.lineBetween(x1, y1, x2, y2);
  }
  const dashes = scene.add.graphics().setDepth(-979);
  dashes.lineStyle(3, 0xd8d2b8, 0.85);
  for (const road of MAP.roads) {
    const w = toWorld(road.width);
    const x1 = toWorld(road.x1);
    const y1 = toWorld(road.y1);
    const x2 = toWorld(road.x2);
    const y2 = toWorld(road.y2);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) continue;
    const nx = dx / len;
    const ny = dy / len;
    const px = -ny;
    const py = nx;
    const step = toWorld(30);
    for (let d = toWorld(14); d < len; d += step) {
      const mx = x1 + nx * d;
      const my = y1 + ny * d;
      dashes.lineBetween(mx + px * (w / 2), my + py * (w / 2), mx - px * (w / 2), my - py * (w / 2));
    }
  }

  const footG = scene.add.graphics().setDepth(-970);
  for (const f of MAP.groundRects) {
    if (f.kind === 'sports') continue;
    footG.fillStyle(FOOTPATH, 1);
    footG.fillRoundedRect(toWorld(f.x), toWorld(f.y), toWorld(f.w), toWorld(f.h), toWorld(6));
    footG.lineStyle(toWorld(1.6), 0xb3a582, 1);
    footG.strokeRoundedRect(toWorld(f.x), toWorld(f.y), toWorld(f.w), toWorld(f.h), toWorld(6));
  }

  const parkG = scene.add.graphics().setDepth(-969);
  for (const p of MAP.parking) {
    parkG.fillStyle(PARKING, 1);
    parkG.fillRoundedRect(toWorld(p.x), toWorld(p.y), toWorld(p.w), toWorld(p.h), toWorld(4));
    parkG.lineStyle(2, 0xe8e2cc, 0.9);
    const rows = p.w > p.h ? 1 : 2;
    if (rows === 1) {
      const n = Math.floor(p.w / 46);
      for (let i = 1; i < n; i++) {
        const lx = toWorld(p.x + i * (p.w / n));
        parkG.lineBetween(lx, toWorld(p.y + 6), lx, toWorld(p.y + p.h - 6));
      }
    } else {
      const n = Math.floor(p.h / 48);
      for (let i = 1; i < n; i++) {
        const ly = toWorld(p.y + i * (p.h / n));
        parkG.lineBetween(toWorld(p.x + 6), ly, toWorld(p.x + p.w - 6), ly);
      }
    }
  }

  for (const gc of MAP.groundCircles) {
    if (gc.kind === 'roundabout') drawRoundabout(scene, gc.x, gc.y, gc.r);
    else if (gc.kind === 'playground') drawPlayground(scene, gc.x, gc.y, gc.r);
    else drawHelipad(scene, gc.x, gc.y, gc.r);
  }

  drawPond(scene, MAP.pond.x, MAP.pond.y, MAP.pond.rx, MAP.pond.ry);

  const wallG = scene.add.graphics().setDepth(-960);
  for (const w of MAP.walls) {
    wallG.fillStyle(0xa79a80, 1);
    wallG.fillRect(toWorld(w.x), toWorld(w.y), toWorld(w.w), toWorld(w.h));
    wallG.fillStyle(0xc3b699, 1);
    wallG.fillRect(toWorld(w.x), toWorld(w.y), toWorld(w.w), Math.max(3, toWorld(w.h) * 0.3));
  }

  for (const b of MAP.bushes) drawBush(scene, b.x, b.y, b.r);
  for (const tr of MAP.trees) drawTree(scene, tr.x, tr.y, tr.kind);
  for (const c of MAP.cars) drawCar(scene, c.x, c.y, c.rot, c.color);
  for (const be of MAP.benches) drawBench(scene, be.x, be.y, be.rot);
  for (const l of MAP.lamps) drawLamp(scene, l.x, l.y);
  for (const tb of MAP.tables) drawTable(scene, tb.x, tb.y, tb.umbrella);
  for (const gz of MAP.gazebos) drawGazebo(scene, gz.x, gz.y, gz.r);
  for (const s of MAP.signs) drawSign(scene, s.x, s.y, s.label);

  for (const b of MAP.buildings) drawBuilding(scene, b);

  const signStyle = {
    fontFamily: 'Arial, sans-serif',
    fontSize: `${Math.round(toWorld(12))}px`,
    color: '#2f4a33',
    fontStyle: 'bold',
  } as Phaser.Types.GameObjects.Text.TextStyle;
  for (const b of MAP.buildings) {
    if (!b.signInside) continue;
    const cx = toWorld(b.x + b.w / 2);
    const cy = toWorld(b.y + b.h / 2);
    scene.add.text(cx, cy + toWorld(b.h * 0.18), b.name.toUpperCase(), signStyle)
      .setOrigin(0.5)
      .setDepth(-955)
      .setAlpha(0.85);
  }

  const gate = scene.add.text(toWorld(1010), toWorld(906), 'INFOPARK PHASE 1 — KOCHI', {
    fontFamily: 'Arial, sans-serif',
    fontSize: `${Math.round(toWorld(15))}px`,
    color: '#f4efe0',
    backgroundColor: '#3a4a3e',
    padding: { x: toWorld(6), y: toWorld(3) },
  }).setOrigin(0.5).setDepth(-950);
  gate.setScale(1);

  void GRASS;
  void ROAD_EDGE;
  void MAP_SCALE;
  void buildWorldTextures;
}
