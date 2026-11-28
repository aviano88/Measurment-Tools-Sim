import {
  add,
  type Dec,
  div,
  eq,
  formatDec,
  fromInt,
  mul,
  roundToExp,
  sub,
  toNumber,
} from '../decimal/dec';

/**
 * Analog dial (SPEC §7.3). Angles are degrees clockwise from 12 o'clock as seen from the front:
 * zero at 7:30 is 225°, full scale at 4:30 is 225° + 270°.
 */
export interface DialParams {
  min: Dec;
  max: Dec;
  sweepDeg: number;
  startDeg: number;
  majorStep: Dec;
  minorStep: Dec;
  labelStep: Dec;
}

export interface TickMark {
  value: Dec;
  angleDeg: number;
  kind: 'major' | 'minor';
  label?: string;
}

const span = (p: DialParams): number => toNumber(sub(p.max, p.min));

export const angleForValue = (p: DialParams, value: number): number =>
  p.startDeg + ((value - toNumber(p.min)) / span(p)) * p.sweepDeg;

/** Inverse of angleForValue; angles outside the sweep extrapolate. */
export function valueForAngle(p: DialParams, angleDeg: number): number {
  let relative = (((angleDeg - p.startDeg) % 360) + 360) % 360;
  // Put the dead zone below the start at negative angles instead of past full scale.
  if (relative > (p.sweepDeg + 360) / 2) relative -= 360;
  return toNumber(p.min) + (relative / p.sweepDeg) * span(p);
}

const isMultiple = (value: Dec, step: Dec): boolean =>
  eq(mul(div(value, step, 0, 'trunc'), step), value);

export function tickMarks(p: DialParams): TickMark[] {
  const count = Number(div(sub(p.max, p.min), p.minorStep, 0, 'trunc').int);
  return Array.from({ length: count + 1 }, (_, i) => {
    const value = add(p.min, mul(fromInt(i), p.minorStep));
    const offset = sub(value, p.min);
    return {
      value,
      angleDeg: angleForValue(p, toNumber(value)),
      kind: isMultiple(offset, p.majorStep) ? 'major' : 'minor',
      // Print labels at the label step's precision: "1", not "1.0".
      label: isMultiple(offset, p.labelStep)
        ? formatDec(roundToExp(value, p.labelStep.exp, 'half-even'), 'en')
        : undefined,
    };
  });
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Dial placement in world space: `normal` points toward the viewer, `up` to 12 o'clock. */
export interface DialFrame {
  center: Vec3;
  normal: Vec3;
  up: Vec3;
}

const vadd = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const vsub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const scale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const RAD = Math.PI / 180;

/** Needle tip for a value: at `radius` from the centre and `height` above the dial plane. */
export function needleTip(
  p: DialParams,
  frame: DialFrame,
  value: number,
  radius: number,
  height: number,
): Vec3 {
  const angle = angleForValue(p, value) * RAD;
  const right = cross(frame.up, frame.normal);
  const inPlane = vadd(scale(right, Math.sin(angle)), scale(frame.up, Math.cos(angle)));
  return vadd(vadd(frame.center, scale(inPlane, radius)), scale(frame.normal, height));
}

export interface ApparentReading {
  angleDeg: number;
  value: number;
  /** Angle between the line of sight and the dial normal; 0 = looking straight on. */
  viewAngleDeg: number;
}

/**
 * Parallax (SPEC §7.3): the line camera → needle tip meets the dial plane where the needle
 * appears to point. Returns null when the line of sight is parallel to the dial.
 */
export function apparentReading(
  p: DialParams,
  camera: Vec3,
  tip: Vec3,
  frame: DialFrame,
): ApparentReading | null {
  const sight = vsub(tip, camera);
  const along = dot(sight, frame.normal);
  if (Math.abs(along) < 1e-9) return null;
  const t = dot(vsub(frame.center, camera), frame.normal) / along;
  const onDial = vsub(vadd(camera, scale(sight, t)), frame.center);
  const right = cross(frame.up, frame.normal);
  const angleDeg =
    (((Math.atan2(dot(onDial, right), dot(onDial, frame.up)) / RAD) % 360) + 360) % 360;
  const toCamera = vsub(camera, tip);
  const cosView = dot(toCamera, frame.normal) / Math.sqrt(dot(toCamera, toCamera));
  return {
    angleDeg,
    value: valueForAngle(p, angleDeg),
    viewAngleDeg: Math.acos(Math.min(1, Math.max(-1, cosView))) / RAD,
  };
}
