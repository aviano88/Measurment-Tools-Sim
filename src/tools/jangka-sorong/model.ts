import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Shape,
  Vector2,
} from 'three';
import { dec, toNumber } from '../../core/decimal/dec';
import {
  leastCount,
  mainScaleLines,
  vernierLines,
  vernierSpacing,
  type VernierParams,
} from '../../core/scales/vernier';
import { disposeObject } from '../../scene/dispose';
import type { GlyphAtlas } from '../../scene/glyph-atlas';
import type { MaterialLibrary } from '../../scene/materials';
import { createLineMesh, linearTicks } from '../../scene/scale-lines';

/**
 * Vernier caliper model (SPEC §9.2). Local frame in mm: x along the beam with the main zero at
 * the fixed jaw's measuring face, y up (outside jaws point down), z toward the viewer.
 */
export const BEAM = { left: -30, right: 200 };
export const FRONT = 1.75; // beam front face
export const PLATE = FRONT + 0.3; // the vernier bevel sits 0,3 mm above the beam face
export const BASELINE = -2; // edge between main scale (above) and vernier plate (below)
const LIFT = 0.02;
const INK = '#151515';

export interface ModelVariant extends VernierParams {
  id: string;
  labelEvery: number;
  labelStep: number;
}

function prism(points: [number, number][], z0: number, depth: number): ExtrudeGeometry {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geometry.translate(0, 0, z0);
  return geometry;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number): BoxGeometry {
  const geometry = new BoxGeometry(w, h, d);
  geometry.translate(x, y, z);
  return geometry;
}

function marker(height: number): Mesh {
  const mesh = new Mesh(
    new PlaneGeometry(0.35, height),
    new MeshBasicMaterial({ color: '#E86A10' }),
  );
  mesh.visible = false;
  mesh.userData.marker = true; // shown only while highlighted
  return mesh;
}

export function createCaliperModel(
  materials: MaterialLibrary,
  glyphs: GlyphAtlas,
  variant: ModelVariant,
) {
  const root = new Group();
  const steel = materials.steelSatin;

  const beam = new Mesh(
    box(BEAM.right - BEAM.left, 16, 3.5, (BEAM.left + BEAM.right) / 2, 0, 0),
    steel,
  );
  const fixedOutside = new Mesh(
    prism(
      [
        [0, -8],
        [0, -48],
        [-2, -48],
        [-11, -8],
      ],
      -FRONT,
      3.5,
    ),
    steel,
  );
  const fixedInside = new Mesh(
    prism(
      [
        [0, 8],
        [0, 24],
        [1.2, 24],
        [8, 8],
      ],
      0,
      FRONT,
    ),
    steel,
  );

  // Main scale: mm lines, longer every 5 and 10, labels in cm (SPEC §9.2 teaching point).
  const params = (v: ModelVariant): VernierParams => ({ d: v.d, n: v.n, k: v.k });
  const mainLines = mainScaleLines(params(variant), {
    from: 0,
    to: 150,
    midEvery: 5,
    longEvery: 10,
    label: (i) => (i % 10 === 0 ? String(i / 10) : undefined),
  });
  const mainScale = createLineMesh(
    linearTicks(mainLines, { short: 2.5, mid: 3.5, long: 4.5 }, 0.12),
    materials.engraving,
  );
  mainScale.position.set(0, BASELINE, FRONT + LIFT);
  const mainLabels = new Mesh(
    glyphs.textGeometry(
      mainLines
        .filter((line) => line.label)
        .map((line) => ({
          text: line.label ?? '',
          x: toNumber(line.position),
          y: BASELINE + 5.3,
          size: 2.4,
          align: 'center' as const,
        })),
    ),
    glyphs.material(INK),
  );
  mainLabels.position.z = FRONT + LIFT;
  const mainMarker = marker(5.5);
  mainMarker.position.set(0, BASELINE + 2.75, FRONT + 0.05);
  root.add(beam, fixedOutside, fixedInside, mainScale, mainLabels, mainMarker);

  // Slider (moves with the jaw opening g) and the vernier (offset by the zero error inside it).
  const slider = new Group();
  const body = new Group();
  body.add(
    new Mesh(box(60, 7, 9, 30, -11.5, 0), steel),
    new Mesh(box(60, 16, 2.75, 30, 0, -3.125), steel),
    new Mesh(box(68, 4, 4.5, 26, 10, -2.25), steel),
    new Mesh(box(50, 4, 4.5, 35, 10, 2.25), steel),
  );
  const movableOutside = new Mesh(
    prism(
      [
        [0, -8],
        [0, -48],
        [2, -48],
        [11, -8],
      ],
      -FRONT,
      3.5,
    ),
    steel,
  );
  const movableInside = new Mesh(
    prism(
      [
        [0, 8],
        [0, 24],
        [-1.2, 24],
        [-8, 8],
      ],
      -FRONT,
      FRONT,
    ),
    steel,
  );
  const depthRod = new Mesh(box(180, 4, 1.5, 110, 0, -1), materials.steelPolished);
  const roller = new Mesh(
    new CylinderGeometry(4, 4, 3, 32).rotateX(Math.PI / 2),
    materials.steelKnurled,
  );
  roller.position.set(14, -19, 1);
  const lock = new Mesh(new CylinderGeometry(3, 3, 3, 24), materials.steelKnurled);
  lock.position.set(35, 13.5, 2.25);
  slider.add(body, movableOutside, movableInside, depthRod, roller, lock);

  const vernier = new Group();
  slider.add(vernier);
  const vernierMarker = marker(4);
  let marking: Mesh | null = null;

  function buildVernier(v: ModelVariant): void {
    for (const child of [...vernier.children]) if (child !== vernierMarker) disposeObject(child);
    const lc = leastCount(params(v));
    const span = toNumber(
      vernierLines(params(v), dec('0'), { midEvery: 0, longEvery: 0 }).at(-1)!.position,
    );
    const plate = new Mesh(box(span + 10, 6, 0.3, (span + 2) / 2, -5, FRONT + 0.15), steel);
    const lines = vernierLines(params(v), dec('0'), {
      midEvery: 0,
      longEvery: v.labelEvery,
      label: (j) => (j % v.labelEvery === 0 ? String((j / v.labelEvery) * v.labelStep) : undefined),
    });
    const ticks = createLineMesh(
      linearTicks(lines, { short: 2, mid: 2.6, long: 3.2 }, 0.12, -1),
      materials.engraving,
    );
    ticks.position.set(0, BASELINE, PLATE + LIFT);
    const labels = new Mesh(
      glyphs.textGeometry(
        lines
          .filter((line) => line.label)
          .map((line) => ({
            text: line.label ?? '',
            x: toNumber(line.position),
            y: BASELINE - 5.4,
            size: 1.8,
            align: 'center' as const,
          })),
      ),
      glyphs.material(INK),
    );
    labels.position.z = PLATE + LIFT;
    vernier.add(plate, ticks, labels);
    vernierMarker.position.set(0, BASELINE - 2, PLATE + 0.05);
    vernier.add(vernierMarker);

    if (marking) disposeObject(marking);
    marking = new Mesh(
      glyphs.textGeometry([
        {
          text: `0-150 mm   ${toNumber(lc).toString().replace('.', ',')} mm`,
          x: 4,
          y: -12.6,
          size: 1.6,
        },
        { text: 'HARDENED', x: 4, y: -14.6, size: 1.2 },
      ]),
      glyphs.material('#2b2e33'),
    );
    marking.position.z = 4.5 + LIFT;
    slider.add(marking);
  }
  buildVernier(variant);
  root.add(slider);

  let current = variant;
  return {
    root,
    slider,
    vernier,
    /** Highlight targets for Learn mode and explanations (SPEC §8.1, §7.9). */
    targets: {
      beam,
      mainScale,
      outsideJawFixed: fixedOutside,
      outsideJawMovable: movableOutside,
      insideJawFixed: fixedInside,
      insideJawMovable: movableInside,
      slider: body,
      vernier,
      depthRod,
      roller,
      lock,
      mainLineMarker: mainMarker,
      vernierLineMarker: vernierMarker,
    },
    /** Meshes that grab the slider when dragged. */
    sliderParts: [body, movableOutside, movableInside, vernier],
    roller,
    lock,
    setVariant(next: ModelVariant): void {
      current = next;
      buildVernier(next);
    },
    get spacing(): number {
      return toNumber(vernierSpacing(params(current)));
    },
    /** g = jaw opening, e = zero error (vernier zero sits at g + e). */
    setPosition(gap: number, zeroError: number): void {
      slider.position.x = gap;
      vernier.position.x = zeroError;
      roller.rotation.z = gap / 4; // rolls along the beam edge (radius 4 mm)
    },
    /** Mark the main line M and the aligned vernier line i for explanations. */
    setMarkers(main: number, index: number): void {
      mainMarker.position.x = main;
      vernierMarker.position.x = index * this.spacing;
    },
  };
}

export type CaliperModel = ReturnType<typeof createCaliperModel>;
