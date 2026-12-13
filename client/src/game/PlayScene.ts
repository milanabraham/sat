import Phaser from 'phaser';
import {
  BUSH_HIDE_PADDING,
  CATCH_RADIUS,
  CLIENT_POSITION_HZ,
  MAP,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_COLORS,
  REVEAL_RADIUS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  buildColliders,
  hideZoneAt,
  toWorld,
  type Collider,
  type Role,
} from '@sat/shared';
import { gameView, colorIndex, getSocket, requestCatch } from '../lib/store';
import { joystick } from '../lib/joystick';
import { createCharacterTextures, type Dir } from './characters';
import { buildWorldTextures, renderStaticMap } from './mapRenderer';

const SPEED_SLACK = 1.12;

interface Actor {
  id: string;
  name: string;
  colorIdx: number;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  tag: Phaser.GameObjects.Text;
  marker: Phaser.GameObjects.Image | null;
  x: number;
  y: number;
  tx: number;
  ty: number;
  dir: number;
  moving: boolean;
  hidden: boolean;
  alive: boolean;
}

function circleHits(c: Collider, x: number, y: number, r: number): boolean {
  if (c.kind === 'rect') {
    const cx = Math.max(c.x, Math.min(x, c.x + c.w));
    const cy = Math.max(c.y, Math.min(y, c.y + c.h));
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy < r * r;
  }
  if (c.kind === 'circle') {
    const dx = x - c.x;
    const dy = y - c.y;
    const rr = c.r + r;
    return dx * dx + dy * dy < rr * rr;
  }
  const nx = (x - c.x) / (c.rx + r);
  const ny = (y - c.y) / (c.ry + r);
  return nx * nx + ny * ny <= 1;
}

export class PlayScene extends Phaser.Scene {
  private actors = new Map<string, Actor>();
  private colliders: Collider[] = [];
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private catchQueued = false;
  private sendAccum = 0;
  private moveAccum = 0;
  private fxPopped = 0;
  private following: string | null = null;
  private hiddenNow = false;

  constructor() {
    super('Play');
  }

  create(): void {
    this.colliders = buildColliders();
    this.cameras.main.setBackgroundColor('#2a3b28');
    buildWorldTextures(this);
    renderStaticMap(this);
    createCharacterTextures(this, PLAYER_COLORS);

    for (const p of gameView.players) {
      if (p.id === gameView.localId) continue;
      this.spawnActor(p.id, p.name, colorIndex(p.color), this.spawnFor(p.id));
    }
    if (gameView.localId) {
      this.spawnActor(gameView.localId, this.localName(), colorIndex(this.localColor()), this.spawnFor(gameView.localId), true);
    }

    const kb = this.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys(
        'W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE',
      ) as Record<string, Phaser.Input.Keyboard.Key>;
      kb.on('keydown-SPACE', () => {
        this.catchQueued = true;
      });
    }

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.scale.on('resize', this.updateZoom, this);
    this.updateZoom();

    this.events.once('shutdown', () => {
      this.scale.off('resize', this.updateZoom, this);
    });
  }

  private localName(): string {
    return gameView.players.find((p) => p.id === gameView.localId)?.name ?? 'You';
  }
  private localColor(): string {
    return gameView.players.find((p) => p.id === gameView.localId)?.color ?? PLAYER_COLORS[0];
  }

  private spawnFor(id: string): { x: number; y: number } {
    const s = gameView.positions[id] ?? gameView.spawns[id];
    if (s) return { x: s.x, y: s.y };
    const wp = gameView.world?.players.find((p) => p.id === id);
    if (wp) return { x: wp.x, y: wp.y };
    const c = MAP.spawns.catcher;
    return { x: toWorld(c.x), y: toWorld(c.y) };
  }

  private spawnActor(id: string, name: string, colorIdx: number, pos: { x: number; y: number }, isLocal = false): Actor {
    const dirKey: Dir = 'down';
    const shadow = this.add.image(pos.x, pos.y, 'player-shadow').setScale(0.62).setAlpha(0.85);
    const sprite = this.add.sprite(pos.x, pos.y, `char-${colorIdx}-${dirKey}-0`).setOrigin(0.5, 0.9).setScale(0.5);
    const tag = this.add
      .text(pos.x, pos.y - 62, isLocal ? `${name} (you)` : name, {
        fontFamily: 'Arial, sans-serif',
        fontSize: '11px',
        color: '#f3f0e4',
        backgroundColor: 'rgba(20,30,22,0.72)',
        padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5, 1);

    let marker: Phaser.GameObjects.Image | null = null;
    if (gameView.catcherId === id) {
      marker = this.add.image(pos.x, pos.y - 74, 'catch-marker').setScale(0.7);
    }

    const actor: Actor = {
      id,
      name,
      colorIdx,
      sprite,
      shadow,
      tag,
      marker,
      x: pos.x,
      y: pos.y,
      tx: pos.x,
      ty: pos.y,
      dir: 0,
      moving: false,
      hidden: false,
      alive: true,
    };
    this.actors.set(id, actor);
    return actor;
  }

  private role(id: string): Role {
    return gameView.roles[id] ?? 'hider';
  }

  private viewerSeesAll(): boolean {
    const myRole = gameView.localId ? this.role(gameView.localId) : 'spectator';
    return myRole === 'hider';
  }

  private tryMove(actor: { x: number; y: number }, dx: number, dy: number): void {
    const r = PLAYER_RADIUS;
    const minX = toWorld(MAP.bounds.x) + r;
    const maxX = toWorld(MAP.bounds.x + MAP.bounds.w) - r;
    const minY = toWorld(MAP.bounds.y) + r;
    const maxY = toWorld(MAP.bounds.y + MAP.bounds.h) - r;

    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
    for (let i = 0; i < steps; i++) {
      const sx = dx / steps;
      const sy = dy / steps;
      if (sx !== 0) {
        const nx = Math.min(maxX, Math.max(minX, actor.x + sx));
        if (!this.colliders.some((c) => circleHits(c, nx, actor.y, r))) actor.x = nx;
      }
      if (sy !== 0) {
        const ny = Math.min(maxY, Math.max(minY, actor.y + sy));
        if (!this.colliders.some((c) => circleHits(c, actor.x, ny, r))) actor.y = ny;
      }
    }
  }

  private updateLocal(dt: number): void {
    if (!gameView.localId) return;
    const me = this.actors.get(gameView.localId);
    if (!me) return;

    const role = this.role(me.id);
    const phase = gameView.phase;
    const frozen = phase === 'ended' || phase === 'lobby' || role === 'spectator' || (phase === 'hiding' && role === 'catcher');

    let vx = 0;
    let vy = 0;
    if (!frozen) {
      if (this.keys) {
        if (this.keys.A?.isDown || this.keys.LEFT?.isDown) vx -= 1;
        if (this.keys.D?.isDown || this.keys.RIGHT?.isDown) vx += 1;
        if (this.keys.W?.isDown || this.keys.UP?.isDown) vy -= 1;
        if (this.keys.S?.isDown || this.keys.DOWN?.isDown) vy += 1;
      }
      if (joystick.active) {
        vx += joystick.x;
        vy += joystick.y;
      }
      const len = Math.hypot(vx, vy);
      if (len > 1) {
        vx /= len;
        vy /= len;
      }
    }

    const speed = PLAYER_SPEED * (role === 'catcher' ? 1.06 : 1);
    this.moveAccum = Math.min(this.moveAccum + dt, 0.12);
    const step = 1 / 60;
    while (this.moveAccum >= step) {
      this.moveAccum -= step;
      this.tryMove(me, vx * speed * step, vy * speed * step);
    }

    me.moving = vx !== 0 || vy !== 0;
    if (me.moving) {
      me.dir = Math.abs(vx) >= Math.abs(vy) ? (vx > 0 ? 3 : 2) : vy > 0 ? 0 : 1;
    }
    const dirNames: Dir[] = ['down', 'up', 'left', 'right'];

    me.hidden = hideZoneAt(me.x, me.y, BUSH_HIDE_PADDING) !== null;
    if (me.hidden !== this.hiddenNow) {
      this.hiddenNow = me.hidden;
    }

    gameView.local = { x: me.x, y: me.y, hidden: me.hidden, moving: me.moving, dir: me.dir };

    // animation + visual state
    const animKey = `walk-${me.colorIdx}-${dirNames[me.dir]}`;
    if (me.moving) {
      me.sprite.play(animKey, true);
    } else {
      me.sprite.anims.stop();
      me.sprite.setTexture(`char-${me.colorIdx}-${dirNames[me.dir]}-0`);
    }
    const alpha = role === 'spectator' ? 0 : me.hidden ? 0.72 : 1;
    me.sprite.setAlpha(alpha);
    this.placeActor(me, alpha);

    if (this.catchQueued) {
      this.catchQueued = false;
      this.attemptCatch();
    }

    // server correction
    if (gameView.correction) {
      me.x = gameView.correction.x;
      me.y = gameView.correction.y;
      me.tx = me.x;
      me.ty = me.y;
      gameView.correction = null;
    }
  }

  private placeActor(a: Actor, alpha: number): void {
    a.sprite.setPosition(a.x, a.y);
    a.sprite.setDepth(a.y);
    a.sprite.setVisible(alpha > 0);
    a.sprite.setAlpha(Math.max(0, Math.min(1, alpha)));
    a.shadow.setPosition(a.x, a.y - 2);
    a.shadow.setVisible(alpha > 0 && a.alive);
    a.tag.setPosition(a.x, a.y - 56);
    a.tag.setVisible(alpha > 0);
    if (a.marker) {
      a.marker.setPosition(a.x, a.y - 70 + Math.sin(this.time.now / 220) * 3);
      a.marker.setVisible(alpha > 0);
    }
  }

  private updateRemotes(dt: number): void {
    const snapshot = gameView.world;
    const viewerIsHider = this.viewerSeesAll();
    if (snapshot) {
      const hiddenSet = new Set(snapshot.hiddenIds ?? []);
      for (const id of hiddenSet) {
        const a = this.actors.get(id);
        if (a && a.id !== gameView.localId) {
          a.alive = true;
          a.hidden = true;
          a.moving = false;
        }
      }
      for (const p of snapshot.players) {
        let a = this.actors.get(p.id);
        if (!a) {
          const meta = gameView.players.find((m) => m.id === p.id);
          if (!meta) continue;
          a = this.spawnActor(p.id, meta.name, colorIndex(meta.color), { x: p.x, y: p.y });
        }
        if (p.id === gameView.localId) continue;
        a.tx = p.x;
        a.ty = p.y;
        a.moving = p.moving;
        a.hidden = p.hidden;
        a.alive = p.alive;
        a.dir = p.dir;
      }
    }

    const dirNames: Dir[] = ['down', 'up', 'left', 'right'];

    for (const a of this.actors.values()) {
      if (a.id === gameView.localId) continue;
      const lerp = Math.min(1, dt * 13);
      a.x += (a.tx - a.x) * lerp;
      a.y += (a.ty - a.y) * lerp;

      const animKey = `walk-${a.colorIdx}-${dirNames[a.dir]}`;
      if (a.moving && a.alive) {
        a.sprite.play(animKey, true);
      } else {
        a.sprite.anims.stop();
        a.sprite.setTexture(`char-${a.colorIdx}-${dirNames[a.dir]}-0`);
      }

      let alpha = 1;
      if (!a.alive) {
        alpha = 0;
      } else if (a.hidden) {
        if (viewerIsHider) alpha = 0.55;
        else {
          const me = gameView.localId ? this.actors.get(gameView.localId) : undefined;
          const d = me ? Math.hypot(a.x - me.x, a.y - me.y) : 9999;
          alpha = d <= REVEAL_RADIUS ? 0.42 : 0;
        }
      }
      this.placeActor(a, alpha);
    }
  }

  private updateFx(): void {
    while (this.fxPopped < gameView.catchFx.length) {
      const fx = gameView.catchFx[this.fxPopped++];
      const burst = this.add.particles(fx.x, fx.y, 'char-spark', {
        speed: { min: 60, max: 190 },
        lifespan: 620,
        quantity: 18,
        scale: { start: 1.1, end: 0 },
        alpha: { start: 0.95, end: 0 },
        tint: [0xe2432f, 0xf2b53c, 0xffffff],
        emitting: false,
      });
      burst.setDepth(100000);
      burst.explode(18);
      this.time.delayedCall(900, () => burst.destroy());

      const ring = this.add.circle(fx.x, fx.y, 10).setStrokeStyle(3, 0xe2432f, 0.9).setDepth(99999);
      this.tweens.add({
        targets: ring,
        scale: 7.4,
        alpha: 0,
        duration: 460,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    }
  }

  private attemptCatch(): void {
    const myId = gameView.localId;
    if (!myId) return;
    if (this.role(myId) !== 'catcher' || gameView.phase !== 'seeking') return;
    const me = this.actors.get(myId);
    if (!me) return;

    let best: Actor | null = null;
    let bestD = Infinity;
    for (const a of this.actors.values()) {
      if (a.id === myId || !a.alive) continue;
      const d = Math.hypot(a.x - me.x, a.y - me.y);
      if (d < bestD && d <= CATCH_RADIUS + 44) {
        best = a;
        bestD = d;
      }
    }
    if (best) {
      const ring = this.add.circle(me.x, me.y, 10).setStrokeStyle(3, 0xf2b53c, 0.9).setDepth(99998);
      this.tweens.add({
        targets: ring,
        scale: CATCH_RADIUS / 10,
        alpha: 0,
        duration: 380,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
      requestCatch(best.id);
    } else {
      requestCatch();
    }
  }

  private updateCamera(): void {
    const cam = this.cameras.main;
    const myId = gameView.localId;
    const myRole = myId ? this.role(myId) : 'spectator';
    let targetId: string | null = null;
    if (myRole === 'spectator' || (myId && !this.actors.get(myId)?.alive)) {
      targetId = gameView.catcherId;
    } else {
      targetId = myId;
    }
    if (targetId !== this.following) {
      const target = targetId ? this.actors.get(targetId) : undefined;
      if (target) {
        cam.startFollow(target.sprite, true, 0.12, 0.12);
        this.following = targetId;
      }
    }
  }

  private updateZoom(): void {
    const cam = this.cameras.main;
    const zoom = Phaser.Math.Clamp(Math.max(this.scale.width / 1300, this.scale.height / 900), 0.66, 1.25);
    cam.setZoom(zoom);
  }

  private sendPosition(): void {
    if (!gameView.localId) return;
    const me = this.actors.get(gameView.localId);
    if (!me) return;
    const role = this.role(me.id);
    if (role === 'spectator' || gameView.phase === 'ended' || gameView.phase === 'lobby') return;
    getSocket().emit('player:pos', { x: me.x, y: me.y, dir: me.dir, moving: me.moving, hidden: me.hidden && role === 'hider' });
  }

  override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.updateLocal(dt);
    this.updateRemotes(dt);
    this.updateFx();
    this.updateCamera();

    this.sendAccum += dt;
    if (this.sendAccum >= 1 / CLIENT_POSITION_HZ) {
      this.sendAccum = 0;
      this.sendPosition();
    }
  }
}
