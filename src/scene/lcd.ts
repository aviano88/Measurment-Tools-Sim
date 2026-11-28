import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
} from 'three';
import type { GlyphAtlas, TextItem } from './glyph-atlas';
import type { MaterialLibrary } from './materials';

// Segment bits: a=1 (top), b=2, c=4, d=8 (bottom), e=16, f=32, g=64 (middle).
const SEGMENTS: Record<string, number> = {
  ' ': 0,
  '0': 63,
  '1': 6,
  '2': 91,
  '3': 79,
  '4': 102,
  '5': 109,
  '6': 125,
  '7': 7,
  '8': 127,
  '9': 111,
  '-': 64,
  A: 119,
  b: 124,
  C: 57,
  d: 94,
  E: 121,
  F: 113,
  H: 118,
  L: 56,
  n: 84,
  O: 63,
  o: 92,
  P: 115,
  r: 80,
  t: 120,
  U: 62,
};

export interface EncodedDisplay {
  /** Left to right; each cell is a segment bitmask plus its decimal point. */
  cells: { segments: number; point: boolean }[];
  minus: boolean;
}

/**
 * Encodes LCD text such as "5.012", "-0.15", "OL" or "LEAd", right-aligned in `digits` cells.
 * A leading "-" lights the separate minus sign; "." attaches to the previous character.
 */
export function encodeDisplay(text: string, digits: number): EncodedDisplay {
  const minus = text.startsWith('-');
  const cells: EncodedDisplay['cells'] = [];
  for (const ch of minus ? text.slice(1) : text) {
    const last = cells.at(-1);
    if (ch === '.' && last && !last.point) {
      last.point = true;
      continue;
    }
    const segments = SEGMENTS[ch === '.' ? ' ' : ch];
    if (segments === undefined) throw new Error(`No 7-segment glyph for "${ch}"`);
    cells.push({ segments, point: ch === '.' });
  }
  if (cells.length > digits) throw new Error(`"${text}" does not fit in ${digits} digits`);
  while (cells.length < digits) cells.unshift({ segments: 0, point: false });
  return { cells, minus };
}

export interface LcdOptions {
  digits: number;
  /** Digit height in mm; the digits start at (x, y) in the LCD's local plane (bottom-left). */
  digitHeight: number;
  x: number;
  y: number;
  /** Background panel size, centred on the origin. */
  width: number;
  height: number;
  annunciators?: (TextItem & { name: string })[];
  bargraph?: { segments: number; x: number; y: number; width: number; height: number };
}

const INK = new Color('#1b1e1c');
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

/**
 * 7-segment LCD (SPEC §6.5): segments and bargraph are instances shown or hidden by swapping
 * their matrix, so an update never uploads a texture. Annunciators are glyph-atlas text meshes.
 */
export function createLcd(glyphs: GlyphAtlas, materials: MaterialLibrary, options: LcdOptions) {
  const group = new Group();
  const panel = new Mesh(new PlaneGeometry(options.width, options.height), materials.lcdBackground);
  group.add(panel);

  const h = options.digitHeight;
  const w = h * 0.55;
  const t = h * 0.12;
  const pitch = w + h * 0.3;
  const longH = w - t * 1.2;
  const longV = h / 2 - t * 1.2;
  // [x, y, width, height] for segments a–g in a digit cell.
  const layout: [number, number, number, number][] = [
    [w / 2, h - t / 2, longH, t],
    [w - t / 2, (3 * h) / 4, t, longV],
    [w - t / 2, h / 4, t, longV],
    [w / 2, t / 2, longH, t],
    [t / 2, h / 4, t, longV],
    [t / 2, (3 * h) / 4, t, longV],
    [w / 2, h / 2, longH, t],
  ];
  // Each instance's lit matrix; unlit instances get a zero-scale matrix.
  const lit = new Map<InstancedMesh, Matrix4[]>();
  const place = (mesh: InstancedMesh, i: number, x: number, y: number, sx: number, sy: number) => {
    const matrices = lit.get(mesh) ?? [];
    lit.set(mesh, matrices);
    matrices[i] = new Matrix4().makeScale(sx, sy, 1).setPosition(x, y, 0.05);
    mesh.setMatrixAt(i, HIDDEN);
  };

  // Per digit: 7 segments + decimal point; the last instance is the minus sign.
  const segmentCount = options.digits * 8 + 1;
  const segments = new InstancedMesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ color: INK }),
    segmentCount,
  );
  for (let d = 0; d < options.digits; d++) {
    const ox = options.x + d * pitch;
    layout.forEach(([x, y, sx, sy], s) =>
      place(segments, d * 8 + s, ox + x, options.y + y, sx, sy),
    );
    place(segments, d * 8 + 7, ox + w + t * 0.9, options.y + t / 2, t, t);
  }
  place(segments, segmentCount - 1, options.x - w * 0.8, options.y + h / 2, w * 0.6, t);
  group.add(segments);

  const annunciators = new Map<string, Mesh>();
  for (const item of options.annunciators ?? []) {
    const mesh = new Mesh(glyphs.textGeometry([item]), glyphs.material('#1b1e1c'));
    mesh.position.z = 0.05;
    mesh.visible = false;
    annunciators.set(item.name, mesh);
    group.add(mesh);
  }

  const bar = options.bargraph;
  const bargraph = bar
    ? new InstancedMesh(
        new PlaneGeometry(1, 1),
        new MeshBasicMaterial({ color: INK }),
        bar.segments,
      )
    : undefined;
  if (bar && bargraph) {
    const step = bar.width / bar.segments;
    for (let i = 0; i < bar.segments; i++) {
      place(bargraph, i, bar.x + step * (i + 0.5), bar.y + bar.height / 2, step * 0.6, bar.height);
    }
    group.add(bargraph);
  }

  const setLit = (mesh: InstancedMesh, i: number, on: boolean) =>
    mesh.setMatrixAt(i, (on && lit.get(mesh)?.[i]) || HIDDEN);
  const flush = (mesh: InstancedMesh | undefined) => {
    if (mesh) mesh.instanceMatrix.needsUpdate = true;
  };

  return {
    object: group,
    setText(text: string): void {
      const { cells, minus } = encodeDisplay(text, options.digits);
      cells.forEach((cell, d) => {
        for (let s = 0; s < 7; s++) setLit(segments, d * 8 + s, (cell.segments & (1 << s)) !== 0);
        setLit(segments, d * 8 + 7, cell.point);
      });
      setLit(segments, segmentCount - 1, minus);
      flush(segments);
    },
    setAnnunciator(name: string, on: boolean): void {
      const mesh = annunciators.get(name);
      if (!mesh) throw new Error(`Unknown annunciator "${name}"`);
      mesh.visible = on;
    },
    /** 0..1 of full scale. */
    setBargraph(fraction: number): void {
      if (!bar || !bargraph) return;
      const lit = Math.round(Math.min(1, Math.max(0, fraction)) * bar.segments);
      for (let i = 0; i < bar.segments; i++) setLit(bargraph, i, i < lit);
      flush(bargraph);
    },
  };
}

export type Lcd = ReturnType<typeof createLcd>;
