import { InstancedMesh, type Material, Matrix4, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { toNumber } from '../core/decimal/dec';
import type { ScaleLine } from '../core/scales/vernier';

/**
 * Scale ticks are real geometry: thin quads in one InstancedMesh per scale (SPEC §6.5). Every
 * position comes from core/scales, so what is rendered is exactly what the checker computes.
 * The quad's local +Y is the line length, +X its width, +Z the surface normal.
 */
export function createLineMesh(matrices: Matrix4[], material: Material): InstancedMesh {
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, matrices.length);
  matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

const Z = new Vector3(0, 0, 1);
const q = new Quaternion();
const p = new Vector3();
const s = new Vector3();

/** A line on a flat face (local XY plane) centred at (x, y), rotated about the face normal. */
export function planeLine(x: number, y: number, width: number, length: number, rotation = 0) {
  return new Matrix4().compose(
    p.set(x, y, 0),
    q.setFromAxisAngle(Z, rotation),
    s.set(width, length, 1),
  );
}

export interface TickLengths {
  short: number;
  mid: number;
  long: number;
}

/**
 * Ticks of a linear scale along local X, starting at the baseline y = 0 and growing toward +Y
 * (`direction` 1) or −Y (`direction` -1).
 */
export function linearTicks(
  lines: ScaleLine[],
  lengths: TickLengths,
  width: number,
  direction: 1 | -1 = 1,
): Matrix4[] {
  return lines.map((line) => {
    const length = lengths[line.length];
    return planeLine(toNumber(line.position), (direction * length) / 2, width, length);
  });
}

/**
 * Dial ticks: `angleDeg` clockwise from 12 o'clock in the local XY plane (y up), running inward
 * from `radius`.
 */
export function arcTicks(
  ticks: { angleDeg: number; length: number }[],
  radius: number,
  width: number,
): Matrix4[] {
  return ticks.map(({ angleDeg, length }) => {
    const angle = (angleDeg * Math.PI) / 180;
    const r = radius - length / 2;
    return planeLine(r * Math.sin(angle), r * Math.cos(angle), width, length, -angle);
  });
}

/**
 * A line on a cylinder around the local X axis, parallel to the axis: centred at `axial`,
 * at `angle` around the axis (0 = +Y, toward +Z for positive angles), facing outward.
 */
export function cylinderLine(
  radius: number,
  angle: number,
  axial: number,
  width: number,
  length: number,
) {
  const radial = new Vector3(0, Math.cos(angle), Math.sin(angle));
  const tangent = new Vector3(0, -Math.sin(angle), Math.cos(angle));
  const axis = new Vector3(1, 0, 0);
  return new Matrix4()
    .makeBasis(tangent.multiplyScalar(width), axis.multiplyScalar(length), radial.clone())
    .setPosition(radial.multiplyScalar(radius).setX(axial));
}
