import Phaser from 'phaser';

export type Dir = 'down' | 'up' | 'left' | 'right';
export const DIRS: Dir[] = ['down', 'up', 'left', 'right'];

const W = 40;
const H = 52;
const DPR = 2;

const SKIN = '#f0c49b';
const SKIN_SHADE = '#d9a87c';
const HAIR = '#332a24';
const INK = '#27313a';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  dir: Dir,
  frame: number,
  shirt: string,
  shirtDark: string,
) {
  const phase = [0, 1, 0, -1][frame % 4];
  const bob = frame % 2 === 1 ? 1 : 0;
  ctx.save();
  ctx.translate(0, bob * 0.6);

  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;

  // legs
  const legSwing = phase * 3;
  ctx.fillStyle = '#31404d';
  for (const [lx, swing] of [
    [14, legSwing],
    [22, -legSwing],
  ] as Array<[number, number]>) {
    roundRect(ctx, lx - 2.6, 39 - swing * 0.4, 5.6, 10 + swing * 0.3, 2.2);
    ctx.fill();
    ctx.stroke();
  }
  // shoes
  ctx.fillStyle = '#20272c';
  ctx.fillRect(11.4, 47.6, 6, 3);
  ctx.fillRect(20.6, 47.6, 6, 3);

  // arms behind body for side views
  const armSwing = -phase * 2.4;
  const drawArm = (ax: number, swing: number) => {
    ctx.fillStyle = SKIN;
    roundRect(ctx, ax - 2.2, 26 + swing * 0.6, 4.6, 12, 2.2);
    ctx.fill();
    ctx.stroke();
  };

  if (dir === 'up') {
    drawArm(11.5, -armSwing);
    drawArm(28.5, armSwing);
  } else {
    drawArm(9.5, armSwing);
    drawArm(30.5, -armSwing);
  }

  // body
  ctx.fillStyle = shirt;
  roundRect(ctx, 11, 23.5, 18, 17, 4.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = shirtDark;
  ctx.fillRect(11.2, 34.5, 17.6, 6);
  // collar
  ctx.fillStyle = '#f4efe2';
  ctx.beginPath();
  ctx.moveTo(17, 23.5);
  ctx.lineTo(23, 23.5);
  ctx.lineTo(20, 28);
  ctx.closePath();
  ctx.fill();

  // head
  const hx = dir === 'left' ? 18.6 : dir === 'right' ? 21.4 : 20;
  const hy = 14.5;
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(hx, hy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (dir === 'down' || dir === 'left' || dir === 'right') {
    // face
    ctx.fillStyle = '#2b2f33';
    if (dir === 'down') {
      ctx.beginPath();
      ctx.arc(hx - 3.2, hy + 1.2, 1.15, 0, Math.PI * 2);
      ctx.arc(hx + 3.2, hy + 1.2, 1.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const ex = dir === 'left' ? hx - 2.6 : hx + 2.6;
      ctx.beginPath();
      ctx.arc(ex, hy + 1.1, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    if (dir === 'left') {
      ctx.fillStyle = SKIN_SHADE;
      ctx.beginPath();
      ctx.arc(hx - 8, hy + 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (dir === 'right') {
      ctx.fillStyle = SKIN_SHADE;
      ctx.beginPath();
      ctx.arc(hx + 8, hy + 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#b9735c';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(hx + (dir === 'left' ? -1.4 : dir === 'right' ? 1.4 : 0), hy + 4.6, 1.8, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }

  // hair
  ctx.fillStyle = HAIR;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (dir === 'up') {
    ctx.arc(hx, hy, 9.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (dir === 'down') {
    ctx.arc(hx, hy - 1.2, 9.1, Math.PI * 1.02, Math.PI * 2.02);
    ctx.lineTo(hx + 8.6, hy - 2);
    ctx.quadraticCurveTo(hx, hy - 7.5, hx - 8.6, hy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.arc(hx, hy - 0.6, 9.1, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(hx + (dir === 'left' ? 6 : -6), hy + 3.4);
    ctx.quadraticCurveTo(hx, hy - 8, hx + (dir === 'left' ? -9 : 9), hy - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // backpack for up view
  if (dir === 'up') {
    ctx.fillStyle = '#8a6a46';
    roundRect(ctx, 13.5, 26, 13, 11, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a37f56';
    ctx.fillRect(15, 28.5, 10, 2.4);
  }

  ctx.restore();
}

const shadeColor = (hex: string, amount: number): string => {
  const c = Phaser.Display.Color.HexStringToColor(hex);
  return Phaser.Display.Color.RGBToString(
    Math.max(0, Math.min(255, c.red + amount)),
    Math.max(0, Math.min(255, c.green + amount)),
    Math.max(0, Math.min(255, c.blue + amount)),
  );
};

/** Builds 4-direction, 4-frame walk textures for each roster colour and their animations. */
export function createCharacterTextures(scene: Phaser.Scene, colors: readonly string[]): void {
  colors.forEach((color, colorIndex) => {
    const shirtDark = shadeColor(color, -38);
    DIRS.forEach((dir) => {
      for (let frame = 0; frame < 4; frame++) {
        const key = `char-${colorIndex}-${dir}-${frame}`;
        if (scene.textures.exists(key)) continue;
        const tex = scene.textures.createCanvas(key, W * DPR, H * DPR)!;
        const ctx = tex.getContext();
        ctx.save();
        ctx.scale(DPR, DPR);
        ctx.translate(0, 1);
        drawCharacter(ctx, dir, frame, color, shirtDark);
        ctx.restore();
        tex.refresh();
      }
    });

    DIRS.forEach((dir) => {
      const key = `walk-${colorIndex}-${dir}`;
      if (scene.anims.exists(key)) return;
      scene.anims.create({
        key,
        frames: [0, 1, 2, 3].map((frame) => ({ key: `char-${colorIndex}-${dir}-${frame}` })),
        frameRate: 9,
        repeat: -1,
        yoyo: false,
      });
    });
  });

  if (!scene.textures.exists('char-spark')) {
    const spark = scene.textures.createCanvas('char-spark', 16, 16)!;
    const c = spark.getContext();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(8, 8, 5, 0, Math.PI * 2);
    c.fill();
    spark.refresh();
  }

  if (!scene.textures.exists('catch-marker')) {
    const marker = scene.textures.createCanvas('catch-marker', 36, 24)!;
    const c = marker.getContext();
    c.fillStyle = '#e2432f';
    c.strokeStyle = '#4a140d';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(18, 3);
    c.lineTo(33, 20);
    c.lineTo(3, 20);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#fff6e8';
    c.fillRect(16.5, 9, 3, 6);
    marker.refresh();
  }

  if (!scene.textures.exists('tag-bg')) {
    const tag = scene.textures.createCanvas('tag-bg', 4, 4)!;
    const c = tag.getContext();
    c.fillStyle = 'rgba(18,26,21,0.72)';
    c.fillRect(0, 0, 4, 4);
    tag.refresh();
  }
}
