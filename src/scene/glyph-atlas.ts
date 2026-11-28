import { BufferGeometry, CanvasTexture, Float32BufferAttribute, MeshBasicMaterial } from 'three';

/** Characters in the atlas (max 64 = 8 × 8 cells). ⎓ is drawn as vector paths (SPEC §6.5). */
export const CHARSET = '0123456789,.-+°′″~%/²Ωµ⎓ABCDEFGHIKLMNOPRSTUVWabcdegikmprstznolhf';
const CELL = 128;
const COLUMNS = 8;
/** Font size relative to the cell, and the baseline measured from the cell bottom. */
const EM = 0.72;
const DESCENT = 0.22;
/** Left padding inside each cell. */
const PAD = 0.08;

export type Align = 'left' | 'center' | 'right';

export interface TextItem {
  text: string;
  /** Anchor: horizontal per `align`, vertical at the baseline. Local XY plane, mm. */
  x: number;
  y: number;
  /** Font size (em) in mm. */
  size: number;
  align?: Align;
}

export interface PlacedGlyph {
  index: number;
  /** Bottom-left of the glyph cell, and the cell edge length (all mm). */
  left: number;
  bottom: number;
  cell: number;
}

/**
 * Lays out one text item from per-character advances (in em). Unknown characters are skipped;
 * a space advances by 0,3 em. Pure, so layout is testable without a canvas.
 */
export function layoutText(item: TextItem, advances: readonly number[]): PlacedGlyph[] {
  const cell = item.size / EM;
  const chars = [...item.text];
  const advanceOf = (ch: string) => (ch === ' ' ? 0.3 : (advances[CHARSET.indexOf(ch)] ?? 0));
  const width = chars.reduce((sum, ch) => sum + advanceOf(ch) * item.size, 0);
  const shift = item.align === 'center' ? width / 2 : item.align === 'right' ? width : 0;
  let pen = item.x - shift;
  const glyphs: PlacedGlyph[] = [];
  for (const ch of chars) {
    const index = CHARSET.indexOf(ch);
    if (index >= 0) {
      glyphs.push({ index, left: pen - PAD * cell, bottom: item.y - DESCENT * cell, cell });
    }
    pen += advanceOf(ch) * item.size;
  }
  return glyphs;
}

function drawDcSymbol(ctx: CanvasRenderingContext2D, x: number, size: number): number {
  const width = size * 0.75;
  const y = CELL * (1 - DESCENT) - size * 0.42;
  ctx.fillRect(x, y - size * 0.1, width, size * 0.07);
  for (let i = 0; i < 3; i++)
    ctx.fillRect(x + (i * width) / 3, y + size * 0.06, width / 4.5, size * 0.07);
  return width / size + 0.05;
}

/**
 * One texture with every glyph, rendered once (SPEC §6.5). Text becomes merged quads with baked
 * UVs: one draw call per text group and no texture uploads after startup.
 */
export function createGlyphAtlas(maxAnisotropy: number) {
  const rows = Math.ceil(CHARSET.length / COLUMNS);
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * CELL;
  canvas.height = rows * CELL;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const size = CELL * EM;
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 ${size}px system-ui, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif`;
  ctx.textBaseline = 'alphabetic';
  const advances = [...CHARSET].map((ch, i) => {
    const x = (i % COLUMNS) * CELL + PAD * CELL;
    const top = Math.floor(i / COLUMNS) * CELL;
    if (ch === '⎓') {
      ctx.save();
      ctx.translate(0, top);
      const advance = drawDcSymbol(ctx, x, size);
      ctx.restore();
      return advance;
    }
    ctx.fillText(ch, x, top + CELL * (1 - DESCENT));
    return ctx.measureText(ch).width / size;
  });

  const texture = new CanvasTexture(canvas);
  texture.anisotropy = maxAnisotropy;
  texture.userData.shared = true;
  const materials = new Map<string, MeshBasicMaterial>();

  return {
    texture,
    advances,
    /** Shared text material per ink colour. */
    material(color: string): MeshBasicMaterial {
      let material = materials.get(color);
      if (!material) {
        material = new MeshBasicMaterial({
          map: texture,
          color,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -4,
        });
        material.userData.shared = true;
        materials.set(color, material);
      }
      return material;
    },
    /** Merged quads for many text items in one local XY plane (z = 0, facing +Z). */
    textGeometry(items: TextItem[]): BufferGeometry {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (const glyph of items.flatMap((item) => layoutText(item, advances))) {
        const u0 = (glyph.index % COLUMNS) / COLUMNS;
        const v1 = 1 - Math.floor(glyph.index / COLUMNS) / rows;
        const u1 = u0 + 1 / COLUMNS;
        const v0 = v1 - 1 / rows;
        const { left, bottom, cell } = glyph;
        const base = positions.length / 3;
        positions.push(
          left,
          bottom,
          0,
          left + cell,
          bottom,
          0,
          left + cell,
          bottom + cell,
          0,
          left,
          bottom + cell,
          0,
        );
        uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
      geometry.setIndex(indices);
      geometry.computeBoundingSphere();
      return geometry;
    },
    dispose(): void {
      for (const material of materials.values()) material.dispose();
      texture.dispose();
    },
  };
}

export type GlyphAtlas = ReturnType<typeof createGlyphAtlas>;
