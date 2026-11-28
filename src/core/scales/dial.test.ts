import { describe, expect, it } from 'vitest';
import { dec } from '../decimal/dec';
import {
  angleForValue,
  apparentReading,
  type DialFrame,
  type DialParams,
  needleTip,
  tickMarks,
  valueForAngle,
} from './dial';

// pg-10: 0–10 bar, labels every 1 bar, minor 0,2 bar (SPEC §14.2)
const PG10: DialParams = {
  min: dec('0'),
  max: dec('10'),
  sweepDeg: 270,
  startDeg: 225,
  majorStep: dec('1'),
  minorStep: dec('0.2'),
  labelStep: dec('1'),
};

const FRAME: DialFrame = {
  center: { x: 0, y: 0, z: 0 },
  normal: { x: 0, y: 0, z: 1 },
  up: { x: 0, y: 1, z: 0 },
};

describe('dial engine (SPEC §7.3, §20.1)', () => {
  it('angle(5 bar) = start + 135°, and the inverse', () => {
    expect(angleForValue(PG10, 5)).toBe(225 + 135);
    expect(angleForValue(PG10, 10)).toBe(225 + 270);
    expect(valueForAngle(PG10, 360)).toBeCloseTo(5, 12);
    expect(valueForAngle(PG10, 135)).toBeCloseTo(10, 12);
    expect(valueForAngle(PG10, 220)).toBeLessThan(0);
  });

  it('builds ticks with majors and labels', () => {
    const ticks = tickMarks(PG10);
    expect(ticks).toHaveLength(51);
    expect(ticks[5]).toMatchObject({ kind: 'major', label: '1' });
    expect(ticks[6]).toMatchObject({ kind: 'minor', label: undefined });
    expect(ticks[50]?.angleDeg).toBe(495);
  });

  it('parallax: camera 30° off-normal, h = 3,5 mm shifts the reading by atan(h·tan30°/r)', () => {
    const radius = 40;
    const height = 3.5;
    const tip = needleTip(PG10, FRAME, 5, radius, height);
    expect(tip.x).toBeCloseTo(0, 12);
    expect(tip.y).toBeCloseTo(radius, 12);
    const rad = Math.PI / 6;
    const camera = { x: tip.x + 500 * Math.sin(rad), y: tip.y, z: tip.z + 500 * Math.cos(rad) };

    const seen = apparentReading(PG10, camera, tip, FRAME);
    const shiftDeg = (Math.atan((height * Math.tan(rad)) / radius) * 180) / Math.PI;
    expect(seen?.viewAngleDeg).toBeCloseTo(30, 9);
    expect(seen?.angleDeg).toBeCloseTo(360 - shiftDeg, 9);
    expect(seen?.value).toBeCloseTo(5 - (shiftDeg / 270) * 10, 9);
  });

  it('looking straight on shows the true value', () => {
    const tip = needleTip(PG10, FRAME, 3.4, 40, 3.5);
    const camera = { x: tip.x, y: tip.y, z: 300 };
    const seen = apparentReading(PG10, camera, tip, FRAME);
    expect(seen?.value).toBeCloseTo(3.4, 9);
    expect(seen?.viewAngleDeg).toBeCloseTo(0, 6);
  });
});
