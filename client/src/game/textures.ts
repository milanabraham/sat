import Phaser from 'phaser';

export function makeTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (g: Phaser.GameObjects.Graphics) => void,
): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

export function makeCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (c: Phaser.Textures.CanvasTexture) => void,
): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) {
    return scene.textures.get(key).getSourceImage() as unknown as Phaser.Textures.CanvasTexture;
  }
  const tex = scene.textures.createCanvas(key, w, h)!;
  draw(tex);
  tex.refresh();
  return tex;
}
