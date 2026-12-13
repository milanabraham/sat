/**
 * SAT Map 01 - Infopark Phase 1, Kochi, Kerala.
 *
 * Geometry is authored in the coordinate space of the reference campus map
 * (1672 x 941) and scaled into game world units at load time. The visual
 * renderer and the authoritative server both read this file, so collision,
 * hiding areas and spawn points can never drift apart.
 */

export const MAP_SCALE = 1.5;
export const MAP_REF_WIDTH = 1672;
export const MAP_REF_HEIGHT = 941;

export const toWorld = (n: number): number => n * MAP_SCALE;

export interface Vec2 {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type RoofStyle = 'glass' | 'teal' | 'cream' | 'slate' | 'sand' | 'brick' | 'metal';

export interface BuildingSpec extends Rect {
  id: string;
  name: string;
  roof: RoofStyle;
  floors: number;
  entrance: 'n' | 's' | 'e' | 'w';
  signInside: boolean;
}

export type RoadKind = 'main' | 'side' | 'service';
export interface RoadSpec {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  kind: RoadKind;
}

export interface TreeSpec extends Vec2 {
  kind: 'coconut' | 'rain' | 'palm';
  scale?: number;
}
export interface BushSpec extends Vec2 {
  r: number;
}
export interface CarSpec extends Vec2 {
  rot: 0 | 90 | 180 | 270;
  color: number;
}
export interface BenchSpec extends Vec2 {
  rot: 0 | 90 | 180 | 270;
}
export interface TableSpec extends Vec2 {
  umbrella: boolean;
}
export interface GazeboSpec extends Vec2 {
  r: number;
}
export interface GroundCircle extends Vec2 {
  r: number;
  kind: 'playground' | 'roundabout' | 'helipad';
}
export interface GroundRect extends Rect {
  kind: 'plaza' | 'sports' | 'lawn';
}
export interface SignSpec extends Vec2 {
  label: string;
  rot?: number;
}
export interface WallSpec extends Rect {}

export const MAP = {
  id: 'infopark-phase1',
  name: 'Infopark Phase 1',
  city: 'Kochi, Kerala',
  tagline: 'Hide. Seek. Survive.',
  width: MAP_REF_WIDTH,
  height: MAP_REF_HEIGHT,

  bounds: { x: 55, y: 42, w: 1557, h: 858 } as Rect,

  roads: [
    { x1: 250, y1: 330, x2: 838, y2: 330, width: 46, kind: 'side' },
    { x1: 962, y1: 330, x2: 1360, y2: 330, width: 46, kind: 'side' },
    { x1: 900, y1: 240, x2: 900, y2: 284, width: 38, kind: 'service' },
    { x1: 250, y1: 330, x2: 250, y2: 600, width: 38, kind: 'side' },
    { x1: 900, y1: 376, x2: 900, y2: 600, width: 44, kind: 'side' },
    { x1: 80, y1: 600, x2: 1360, y2: 600, width: 54, kind: 'main' },
    { x1: 870, y1: 600, x2: 870, y2: 900, width: 46, kind: 'main' },
    { x1: 480, y1: 805, x2: 1360, y2: 805, width: 42, kind: 'side' },
    { x1: 1360, y1: 330, x2: 1360, y2: 805, width: 42, kind: 'side' },
    { x1: 560, y1: 330, x2: 470, y2: 600, width: 36, kind: 'service' },
    { x1: 1430, y1: 330, x2: 1430, y2: 215, width: 32, kind: 'service' },
  ] as RoadSpec[],

  buildings: [
    { id: 'thapasya', name: 'Thapasya', x: 410, y: 28, w: 255, h: 167, roof: 'glass', floors: 3, entrance: 's', signInside: true },
    { id: 'park-centre', name: 'Park Centre', x: 840, y: 44, w: 248, h: 151, roof: 'cream', floors: 2, entrance: 's', signInside: true },
    { id: 'vismaya', name: 'Vismaya', x: 1330, y: 55, w: 200, h: 155, roof: 'teal', floors: 2, entrance: 's', signInside: true },
    { id: 'athulya', name: 'Athulya', x: 195, y: 340, w: 278, h: 175, roof: 'slate', floors: 2, entrance: 's', signInside: true },
    { id: 'lulu', name: 'Lulu Cyber Tower 1', x: 1050, y: 350, w: 286, h: 272, roof: 'glass', floors: 4, entrance: 'n', signInside: true },
    { id: 'techscape', name: 'Techscape', x: 190, y: 642, w: 450, h: 158, roof: 'sand', floors: 2, entrance: 'n', signInside: true },
    { id: 'cafeteria', name: 'Cafeteria', x: 1428, y: 655, w: 148, h: 86, roof: 'brick', floors: 1, entrance: 'w', signInside: false },
    { id: 'gatehouse', name: 'Security', x: 930, y: 840, w: 74, h: 44, roof: 'metal', floors: 1, entrance: 'w', signInside: false },
  ] as BuildingSpec[],

  groundCircles: [
    { x: 900, y: 330, r: 64, kind: 'roundabout' },
    { x: 1240, y: 712, r: 62, kind: 'playground' },
    { x: 1565, y: 255, r: 46, kind: 'helipad' },
  ] as GroundCircle[],

  groundRects: [
    { x: 400, y: 196, w: 275, h: 52, kind: 'plaza' },
    { x: 830, y: 196, w: 268, h: 58, kind: 'plaza' },
    { x: 1320, y: 211, w: 220, h: 32, kind: 'plaza' },
    { x: 185, y: 516, w: 298, h: 40, kind: 'plaza' },
    { x: 1040, y: 623, w: 306, h: 26, kind: 'plaza' },
    { x: 1418, y: 741, w: 168, h: 48, kind: 'plaza' },
    { x: 735, y: 845, w: 112, h: 38, kind: 'plaza' },
    { x: 915, y: 845, w: 82, h: 38, kind: 'plaza' },
    { x: 1318, y: 828, w: 244, h: 58, kind: 'sports' },
  ] as GroundRect[],

  pond: { x: 165, y: 238, rx: 98, ry: 58 },
  pondBridge: { x: 96, y: 286, w: 74, h: 18 },

  parking: [
    { x: 600, y: 212, w: 190, h: 76 },
    { x: 1392, y: 378, w: 176, h: 118 },
    { x: 300, y: 845, w: 434, h: 50 },
  ] as Rect[],

  walls: [
    { x: 55, y: 892, w: 792, h: 8 },
    { x: 893, y: 892, w: 719, h: 8 },
    { x: 55, y: 42, w: 6, h: 858 },
    { x: 1606, y: 42, w: 6, h: 858 },
    { x: 55, y: 42, w: 1557, h: 6 },
  ] as WallSpec[],

  trees: [
    { x: 330, y: 92, kind: 'coconut' },
    { x: 372, y: 58, kind: 'palm' },
    { x: 700, y: 80, kind: 'coconut' },
    { x: 760, y: 52, kind: 'rain' },
    { x: 1150, y: 92, kind: 'coconut' },
    { x: 1215, y: 50, kind: 'palm' },
    { x: 1300, y: 128, kind: 'coconut' },
    { x: 1560, y: 60, kind: 'rain' },
    { x: 1610, y: 140, kind: 'coconut' },
    { x: 70, y: 180, kind: 'coconut' },
    { x: 250, y: 168, kind: 'palm' },
    { x: 60, y: 292, kind: 'coconut' },
    { x: 240, y: 318, kind: 'palm' },
    { x: 150, y: 330, kind: 'coconut' },
    { x: 520, y: 240, kind: 'rain' },
    { x: 585, y: 196, kind: 'coconut' },
    { x: 1120, y: 110, kind: 'rain' },
    { x: 1270, y: 170, kind: 'coconut' },
    { x: 1530, y: 160, kind: 'rain' },
    { x: 660, y: 178, kind: 'palm' },
    { x: 150, y: 620, kind: 'coconut' },
    { x: 120, y: 720, kind: 'rain' },
    { x: 140, y: 848, kind: 'palm' },
    { x: 700, y: 650, kind: 'coconut' },
    { x: 980, y: 650, kind: 'rain' },
    { x: 1100, y: 700, kind: 'coconut' },
    { x: 1550, y: 760, kind: 'rain' },
    { x: 1600, y: 860, kind: 'palm' },
    { x: 720, y: 384, kind: 'coconut' },
    { x: 680, y: 500, kind: 'rain' },
    { x: 420, y: 548, kind: 'coconut' },
    { x: 990, y: 540, kind: 'palm' },
    { x: 1600, y: 300, kind: 'rain' },
    { x: 1600, y: 400, kind: 'palm' },
    { x: 800, y: 860, kind: 'coconut' },
    { x: 1120, y: 840, kind: 'rain' },
    { x: 1600, y: 620, kind: 'coconut' },
  ] as TreeSpec[],

  bushes: [
    { x: 315, y: 292, r: 38 },
    { x: 520, y: 292, r: 36 },
    { x: 820, y: 270, r: 34 },
    { x: 1015, y: 265, r: 36 },
    { x: 1210, y: 288, r: 34 },
    { x: 1485, y: 300, r: 36 },
    { x: 1010, y: 420, r: 34 },
    { x: 760, y: 450, r: 38 },
    { x: 1140, y: 650, r: 30 },
    { x: 1585, y: 600, r: 28 },
    { x: 555, y: 520, r: 34 },
    { x: 330, y: 530, r: 36 },
    { x: 120, y: 660, r: 32 },
    { x: 150, y: 380, r: 34 },
    { x: 700, y: 700, r: 36 },
    { x: 1000, y: 730, r: 36 },
    { x: 760, y: 870, r: 30 },
    { x: 1260, y: 860, r: 30 },
    { x: 1120, y: 272, r: 30 },
    { x: 1500, y: 560, r: 30 },
  ] as BushSpec[],

  cars: [
    { x: 625, y: 250, rot: 0, color: 0 },
    { x: 672, y: 250, rot: 0, color: 1 },
    { x: 719, y: 250, rot: 0, color: 2 },
    { x: 766, y: 250, rot: 0, color: 3 },
    { x: 1420, y: 405, rot: 0, color: 4 },
    { x: 1465, y: 405, rot: 0, color: 0 },
    { x: 1510, y: 405, rot: 0, color: 2 },
    { x: 1420, y: 462, rot: 0, color: 3 },
    { x: 1465, y: 462, rot: 0, color: 1 },
    { x: 330, y: 870, rot: 90, color: 4 },
    { x: 378, y: 870, rot: 90, color: 2 },
    { x: 426, y: 870, rot: 90, color: 0 },
    { x: 474, y: 870, rot: 90, color: 3 },
    { x: 522, y: 870, rot: 90, color: 1 },
    { x: 570, y: 870, rot: 90, color: 4 },
    { x: 1000, y: 862, rot: 90, color: 0 },
  ] as CarSpec[],

  benches: [
    { x: 232, y: 318, rot: 90 },
    { x: 300, y: 320, rot: 90 },
    { x: 830, y: 382, rot: 0 },
    { x: 1100, y: 636, rot: 0 },
    { x: 1150, y: 700, rot: 90 },
    { x: 1330, y: 718, rot: 270 },
    { x: 800, y: 878, rot: 0 },
  ] as BenchSpec[],

  lamps: [
    { x: 500, y: 366 }, { x: 760, y: 366 }, { x: 1120, y: 366 }, { x: 1300, y: 366 },
    { x: 400, y: 566 }, { x: 700, y: 566 }, { x: 1050, y: 566 }, { x: 1250, y: 566 },
    { x: 250, y: 480 }, { x: 1360, y: 700 }, { x: 900, y: 650 }, { x: 700, y: 790 },
    { x: 1000, y: 790 }, { x: 1200, y: 780 }, { x: 870, y: 880 },
  ] as Vec2[],

  tables: [
    { x: 1340, y: 700, umbrella: true },
    { x: 1385, y: 700, umbrella: true },
    { x: 1340, y: 742, umbrella: true },
    { x: 1385, y: 742, umbrella: true },
  ] as TableSpec[],

  gazebos: [
    { x: 283, y: 244, r: 30 },
    { x: 1240, y: 712, r: 22 },
  ] as GazeboSpec[],

  signs: [
    { x: 1010, y: 878, label: 'INFOPARK', rot: 0 },
    { x: 795, y: 878, label: 'PHASE 1', rot: 0 },
  ] as SignSpec[],

  spawns: {
    catcher: { x: 870, y: 862 },
    hiders: [
      { x: 770, y: 440 },
      { x: 1005, y: 465 },
      { x: 600, y: 470 },
      { x: 150, y: 470 },
      { x: 1130, y: 665 },
      { x: 1510, y: 600 },
      { x: 720, y: 740 },
      { x: 1040, y: 760 },
      { x: 1465, y: 782 },
      { x: 120, y: 760 },
    ] as Vec2[],
  },
} as const;

export type MapDefinition = typeof MAP;

export type Collider =
  | { kind: 'rect'; x: number; y: number; w: number; h: number }
  | { kind: 'circle'; x: number; y: number; r: number }
  | { kind: 'ellipse'; x: number; y: number; rx: number; ry: number };

export interface WorldHideZone {
  id: string;
  x: number;
  y: number;
  r: number;
}

export interface WorldSpawns {
  catcher: Vec2;
  hiders: Vec2[];
}

const worldRect = (r: Rect): Collider => ({
  kind: 'rect',
  x: toWorld(r.x),
  y: toWorld(r.y),
  w: toWorld(r.w),
  h: toWorld(r.h),
});

/** Solid geometry, in world units. Visuals are built separately from MAP. */
export function buildColliders(): Collider[] {
  const out: Collider[] = [];

  for (const b of MAP.buildings) out.push(worldRect(b));
  for (const w of MAP.walls) out.push(worldRect(w));

  out.push({
    kind: 'ellipse',
    x: toWorld(MAP.pond.x),
    y: toWorld(MAP.pond.y),
    rx: toWorld(MAP.pond.rx - 8),
    ry: toWorld(MAP.pond.ry - 8),
  });

  const roundabout = MAP.groundCircles.find((g) => g.kind === 'roundabout');
  if (roundabout) {
    out.push({ kind: 'circle', x: toWorld(roundabout.x), y: toWorld(roundabout.y), r: toWorld(30) });
  }

  for (const g of MAP.gazebos) {
    out.push({ kind: 'circle', x: toWorld(g.x), y: toWorld(g.y), r: toWorld(g.r - 4) });
  }
  for (const t of MAP.trees) {
    out.push({ kind: 'circle', x: toWorld(t.x), y: toWorld(t.y), r: toWorld(8) });
  }
  for (const l of MAP.lamps) {
    out.push({ kind: 'circle', x: toWorld(l.x), y: toWorld(l.y), r: toWorld(3) });
  }
  for (const c of MAP.cars) {
    const horizontal = c.rot === 90 || c.rot === 270;
    const w = horizontal ? 46 : 26;
    const h = horizontal ? 26 : 46;
    out.push({ kind: 'rect', x: toWorld(c.x - w / 2), y: toWorld(c.y - h / 2), w: toWorld(w), h: toWorld(h) });
  }
  for (const b of MAP.benches) {
    const horizontal = b.rot === 90 || b.rot === 270;
    const w = horizontal ? 38 : 12;
    const h = horizontal ? 12 : 38;
    out.push({ kind: 'rect', x: toWorld(b.x - w / 2), y: toWorld(b.y - h / 2), w: toWorld(w), h: toWorld(h) });
  }
  for (const t of MAP.tables) {
    out.push({ kind: 'circle', x: toWorld(t.x), y: toWorld(t.y), r: toWorld(11) });
  }
  for (const s of MAP.signs) {
    out.push({ kind: 'circle', x: toWorld(s.x), y: toWorld(s.y), r: toWorld(4) });
  }

  return out;
}

export function buildHideZones(): WorldHideZone[] {
  return MAP.bushes.map((b, i) => ({
    id: `hide-${i + 1}`,
    x: toWorld(b.x),
    y: toWorld(b.y),
    r: toWorld(b.r),
  }));
}

export function buildSpawns(): WorldSpawns {
  return {
    catcher: { x: toWorld(MAP.spawns.catcher.x), y: toWorld(MAP.spawns.catcher.y) },
    hiders: MAP.spawns.hiders.map((h) => ({ x: toWorld(h.x), y: toWorld(h.y) })),
  };
}

export const HIDE_ZONES = buildHideZones();
export const SPAWNS = buildSpawns();
export const WORLD_WIDTH = toWorld(MAP.width);
export const WORLD_HEIGHT = toWorld(MAP.height);

export function hideZoneAt(x: number, y: number, padding = 0): WorldHideZone | null {
  for (const z of HIDE_ZONES) {
    const dx = x - z.x;
    const dy = y - z.y;
    if (dx * dx + dy * dy <= (z.r + padding) * (z.r + padding)) return z;
  }
  return null;
}
