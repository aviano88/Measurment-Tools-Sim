import { Matrix4, Plane, Quaternion, Ray, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { dec, toNumber } from '../core/decimal/dec';
import { tickMarks } from '../core/scales/dial';
import { mainScaleLines, vernierLines } from '../core/scales/vernier';
import { easeInOutCubic } from './camera-rig';
import { CHARSET, layoutText } from './glyph-atlas';
import { axisDrag, closestOnLine, planeDrag, rotationDrag } from './interaction';
import { encodeDisplay } from './lcd';
import { startTier, tierAfterSample } from './quality';
import { arcTicks, cylinderLine, linearTicks } from './scale-lines';

const decompose = (m: Matrix4) => {
  const position = new Vector3();
  const quaternion = new Quaternion();
  const scale = new Vector3();
  m.decompose(position, quaternion, scale);
  return { position, quaternion, scale };
};

describe('quality tiers (SPEC §6.10)', () => {
  it('starts lower on touch devices and drops one tier below 30 fps', () => {
    expect(startTier(false)).toBe('high');
    expect(startTier(true)).toBe('medium');
    expect(tierAfterSample('high', 24)).toBe('medium');
    expect(tierAfterSample('high', 45)).toBe('high');
    expect(tierAfterSample('low', 10)).toBe('low');
  });
});

describe('scale lines use core positions exactly (SPEC §20.1 geometry consistency)', () => {
  const params = { d: dec('1'), n: 20, k: 2 };

  it('linear ticks sit at the core positions with the right lengths', () => {
    const lines = mainScaleLines(params, { from: 0, to: 150, midEvery: 5, longEvery: 10 });
    const matrices = linearTicks(lines, { short: 2.5, mid: 3.5, long: 4.5 }, 0.12);
    lines.forEach((line, i) => {
      const { position, scale } = decompose(matrices[i]!);
      expect(position.x).toBeCloseTo(toNumber(line.position), 9);
      expect(scale.y).toBe({ short: 2.5, mid: 3.5, long: 4.5 }[line.length]);
      expect(position.y).toBeCloseTo(scale.y / 2, 9); // starts at the baseline
    });
    const vernier = vernierLines(params, dec('23.45'), { midEvery: 0, longEvery: 0 });
    const down = linearTicks(vernier, { short: 2, mid: 2, long: 2 }, 0.12, -1);
    expect(decompose(down[9]!).position.x).toBeCloseTo(23.45 + 9 * 1.95, 9);
    expect(decompose(down[9]!).position.y).toBeCloseTo(-1, 9);
  });

  it('arc ticks follow the dial angles (clockwise from 12 o’clock)', () => {
    const ticks = tickMarks({
      min: dec('0'),
      max: dec('10'),
      sweepDeg: 270,
      startDeg: 225,
      majorStep: dec('1'),
      minorStep: dec('0.2'),
      labelStep: dec('1'),
    });
    const matrices = arcTicks(
      ticks.map((t) => ({ angleDeg: t.angleDeg, length: 4 })),
      40,
      0.3,
    );
    // 5 bar → 360° → straight up; 7,5 bar → 427,5° ≡ 67,5°
    const up = decompose(matrices[25]!).position;
    expect(up.x).toBeCloseTo(0, 9);
    expect(up.y).toBeCloseTo(38, 9);
    const p = decompose(matrices[0]!).position; // 0 bar at 225° = lower left
    expect(p.x).toBeLessThan(0);
    expect(p.y).toBeLessThan(0);
    // The quad's long axis points along the radius.
    const axis = new Vector3(0, 1, 0).applyMatrix4(new Matrix4().extractRotation(matrices[0]!));
    expect(axis.dot(p.clone().normalize())).toBeCloseTo(1, 9);
  });

  it('cylinder lines lie on the surface, along the axis, facing outward', () => {
    const m = cylinderLine(8.5, Math.PI / 3, 12, 0.1, 3);
    const { position, scale } = decompose(m);
    expect(position.x).toBe(12);
    expect(Math.hypot(position.y, position.z)).toBeCloseTo(8.5, 9);
    expect(scale.y).toBeCloseTo(3, 9);
    const normal = new Vector3(0, 0, 1).applyMatrix4(new Matrix4().extractRotation(m));
    expect(normal.dot(new Vector3(0, position.y, position.z).normalize())).toBeCloseTo(1, 9);
    expect(m.determinant()).toBeGreaterThan(0);
  });
});

describe('layoutText', () => {
  const advances = [...CHARSET].map(() => 0.5);

  it('aligns and advances per character, skipping unknown ones', () => {
    const left = layoutText({ text: '12', x: 10, y: 0, size: 2 }, advances);
    expect(left).toHaveLength(2);
    expect(left[1]!.left - left[0]!.left).toBeCloseTo(1, 9); // 0,5 em × 2 mm
    const centered = layoutText({ text: '12', x: 10, y: 0, size: 2, align: 'center' }, advances);
    expect(centered[0]!.left).toBeCloseTo(left[0]!.left - 1, 9);
    expect(layoutText({ text: '1 #2', x: 0, y: 0, size: 2 }, advances)).toHaveLength(2);
    expect(CHARSET.length).toBeLessThanOrEqual(64);
  });
});

describe('encodeDisplay (7-segment)', () => {
  it('right-aligns digits, attaches decimal points and lights the minus sign', () => {
    const shown = encodeDisplay('-5.012', 4);
    expect(shown.minus).toBe(true);
    expect(shown.cells.map((c) => c.segments)).toEqual([109, 63, 6, 91]);
    expect(shown.cells.map((c) => c.point)).toEqual([true, false, false, false]);
    expect(encodeDisplay('OL', 4).cells.map((c) => c.segments)).toEqual([0, 0, 63, 56]);
    expect(encodeDisplay('LEAd', 4).cells.map((c) => c.segments)).toEqual([56, 121, 119, 94]);
    expect(() => encodeDisplay('12345', 4)).toThrow();
    expect(() => encodeDisplay('5#', 4)).toThrow();
  });
});

describe('drag helpers (SPEC §6.7)', () => {
  const rayAt = (x: number, z: number) => new Ray(new Vector3(x, 100, z), new Vector3(0, -1, 0));

  it('closestOnLine projects a ray onto an axis', () => {
    expect(closestOnLine(rayAt(12.5, 30), new Vector3(0, 0, 0), new Vector3(1, 0, 0))).toBeCloseTo(
      12.5,
      9,
    );
    expect(
      closestOnLine(
        new Ray(new Vector3(0, 0, 0), new Vector3(1, 0, 0)),
        new Vector3(0, 1, 0),
        new Vector3(1, 0, 0),
      ),
    ).toBeNull();
  });

  it('axisDrag moves by the pointer travel along the axis', () => {
    let value = 20;
    const drag = axisDrag({
      origin: new Vector3(0, 0, 0),
      direction: new Vector3(1, 0, 0),
      get: () => value,
      set: (v) => (value = v),
    });
    drag.start(rayAt(50, 5), new Vector3(50, 0, 5));
    drag.move(rayAt(53.25, 9));
    expect(value).toBeCloseTo(23.25, 9);
  });

  it('rotationDrag accumulates across the ±180° seam', () => {
    let angle = 0;
    const drag = rotationDrag({
      pivot: new Vector3(0, 0, 0),
      axis: new Vector3(0, 1, 0),
      get: () => angle,
      set: (a) => (angle = a),
    });
    const at = (deg: number) => {
      const r = (deg * Math.PI) / 180;
      // u = +x, v = axis × u = −z for axis +y
      return rayAt(10 * Math.cos(r), -10 * Math.sin(r));
    };
    drag.start(at(170), new Vector3());
    drag.move(at(-170)); // +20° across the seam
    expect((angle * 180) / Math.PI).toBeCloseTo(20, 6);
    drag.move(at(170));
    expect(angle).toBeCloseTo(0, 9);
  });

  it('planeDrag keeps the grab offset and snaps inside the radius', () => {
    let position = new Vector3(10, 0, 10);
    let snapped: string | null = null;
    const drag = planeDrag({
      plane: new Plane(new Vector3(0, 1, 0), 0),
      get: () => position,
      set: (p, id) => {
        position = p;
        snapped = id;
      },
      snapTargets: [{ id: 'jack', position: new Vector3(40, 0, 10), radius: 3 }],
    });
    drag.start(rayAt(12, 10), new Vector3(12, 0, 10));
    drag.move(rayAt(22, 10));
    expect(position.x).toBeCloseTo(20, 9);
    expect(snapped).toBeNull();
    drag.move(rayAt(40.5, 11));
    expect(position).toEqual(new Vector3(40, 0, 10));
    expect(snapped).toBe('jack');
  });
});

describe('easeInOutCubic', () => {
  it('is 0 at 0, ½ at ½ and 1 at 1', () => {
    expect([easeInOutCubic(0), easeInOutCubic(0.5), easeInOutCubic(1)]).toEqual([0, 0.5, 1]);
  });
});
