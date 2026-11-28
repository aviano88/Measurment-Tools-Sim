import {
  Box3,
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toNumber } from '../../core/decimal/dec';
import type { CaliperObject } from '../../core/questions/jangka-sorong';
import type { MaterialLibrary } from '../../scene/materials';
import { BEAM } from './model';

/** Hollow cylinder along y from 0 to height. */
function tube(inner: number, outer: number, height: number): LatheGeometry {
  const profile = [
    new Vector2(inner, 0),
    new Vector2(outer, 0),
    new Vector2(outer, height),
    new Vector2(inner, height),
    new Vector2(inner, 0),
  ];
  return new LatheGeometry(profile, 64);
}

function box(w: number, h: number, d: number, x: number, y: number, z: number): BoxGeometry {
  const geometry = new BoxGeometry(w, h, d);
  geometry.translate(x, y, z);
  return geometry;
}

/** Block with a blind 8 × 8 mm hole along +x, reference face at the beam end (x = 200). */
function holeBlock(depth: number): BufferGeometry {
  const x0 = BEAM.right;
  const end = x0 + depth + 12;
  const mid = x0 + depth / 2;
  return mergeGeometries([
    box(end - x0 - depth, 30, 30, (x0 + depth + end) / 2, 0, 0),
    box(depth, 11, 30, mid, 9.5, 0),
    box(depth, 11, 30, mid, -9.5, 0),
    box(depth, 8, 10, mid, 0, -10),
    box(depth, 8, 12, mid, 0, 9),
  ]);
}

/**
 * Procedural test objects (SPEC §9.5), placed in caliper-local coordinates where the jaws can
 * measure them: outside objects near the jaw root (less Abbe error), bores around the inside
 * jaws, the hole block against the beam end.
 */
export function createObject(object: CaliperObject, materials: MaterialLibrary): Group {
  const group = new Group();
  const size = (key: string) => toNumber(object.dims[key] ?? object.value);
  const add = (geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  const value = toNumber(object.value);
  switch (object.id) {
    case 'blok':
      add(new BoxGeometry(value, 20, 12), materials.steelPolished, value / 2, -20);
      break;
    case 'poros':
      add(new CylinderGeometry(value / 2, value / 2, 40, 48), materials.steelSatin, value / 2, -30);
      break;
    case 'pipa': {
      const od = size('od');
      const id = size('id');
      const x = object.measurement === 'outside' ? od / 2 : id / 2;
      const y = object.measurement === 'outside' ? -35 : 10;
      add(tube(id / 2, od / 2, 25), materials.steelDark, x, y);
      break;
    }
    case 'cincin': {
      const id = size('id');
      add(tube(id / 2, size('od') / 2, 12), materials.brass, id / 2, 10);
      break;
    }
    case 'blok-lubang':
      add(holeBlock(value), materials.steelSatin);
      break;
    case 'baut': {
      const flats = size('flats');
      const thread = size('thread');
      const head = thread * 0.65;
      const axis = object.measurement === 'flats' ? flats / 2 : thread / 2;
      const headTop = object.measurement === 'flats' ? -10 : -52;
      // Six-sided cylinder: vertices on ±z, so the flats face the jaws (±x).
      add(
        new CylinderGeometry(flats / Math.sqrt(3), flats / Math.sqrt(3), head, 6),
        materials.steelDark,
        axis,
        headTop - head / 2,
      );
      const shankTop = object.measurement === 'flats' ? headTop - head : -10;
      add(
        new CylinderGeometry(thread / 2, thread / 2, 42, 32),
        materials.steelSatin,
        axis,
        shankTop - 21,
      );
      break;
    }
  }
  return group;
}

/** Where an unplaced object waits: resting on the bench in front of the caliper. */
export function restPosition(group: Group, benchY: number): Vector3 {
  const saved = group.position.clone();
  group.position.set(0, 0, 0);
  group.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(group);
  group.position.copy(saved);
  const center = bounds.getCenter(new Vector3());
  return new Vector3(150 - center.x, benchY - bounds.min.y, 70 - center.z);
}
