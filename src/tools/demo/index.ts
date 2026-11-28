import { BoxGeometry, CylinderGeometry, Group, Mesh, Vector3 } from 'three';
import { dec, formatDec, toNumber } from '../../core/decimal/dec';
import {
  mainScaleLines,
  reading,
  vernierLines,
  type VernierParams,
} from '../../core/scales/vernier';
import type { CameraPreset } from '../../scene/camera-rig';
import { disposeObject } from '../../scene/dispose';
import { axisDrag, rotationDrag, type StepSize } from '../../scene/interaction';
import { createLcd } from '../../scene/lcd';
import { createLineMesh, linearTicks } from '../../scene/scale-lines';
import type { ToolContext, ToolFactory, ToolInstance } from '../types';

/**
 * Phase 2 demo (route #/demo): exercises the scene foundation with a vernier scale (js-005
 * geometry), a draggable slider, an LCD, a rotary knob with detents and a lock. Not a real tool.
 */
const PARAMS: VernierParams = { d: dec('1'), n: 20, k: 2 };
const BEAM_TOP = 3.5;
const PLATE_TOP = BEAM_TOP + 0.3;
const SURFACE = 0.02; // lines float just above their face (SPEC §6.5)
const RANGE = 150;
const STEPS: Record<StepSize, number> = { fine: 0.01, coarse: 0.1, veryCoarse: 1 };
const DETENT = Math.PI / 6;

function onFace(mesh: Mesh | Group, y: number): Mesh | Group {
  mesh.rotation.x = -Math.PI / 2; // local XY plane → bench plane, local +Y → world −Z
  mesh.position.y = y + SURFACE;
  return mesh;
}

export const factory: ToolFactory = {
  create(ctx: ToolContext): ToolInstance {
    const { materials, glyphs } = ctx;
    const root = new Group();
    ctx.scene.add(root);

    // Beam with the main scale: ticks grow from the baseline (z = +0,5) toward the back.
    const beam = new Mesh(new BoxGeometry(230, BEAM_TOP, 16), materials.steelSatin);
    beam.position.set(85, BEAM_TOP / 2, 0);
    const main = mainScaleLines(PARAMS, {
      from: 0,
      to: RANGE,
      midEvery: 5,
      longEvery: 10,
      label: (i) => (i % 10 === 0 ? String(i / 10) : undefined),
    });
    const mainTicks = onFace(
      createLineMesh(
        linearTicks(main, { short: 2.5, mid: 3.5, long: 4.5 }, 0.12),
        materials.engraving,
      ),
      BEAM_TOP,
    );
    mainTicks.position.z = 0.3;
    const mainLabels = onFace(
      new Mesh(
        glyphs.textGeometry(
          main
            .filter((line) => line.label)
            .map((line) => ({
              text: line.label ?? '',
              x: toNumber(line.position),
              y: 5.4,
              size: 2.4,
              align: 'center' as const,
            })),
        ),
        glyphs.material('#151515'),
      ),
      BEAM_TOP,
    );
    mainLabels.position.z = 0.3;
    root.add(beam, mainTicks, mainLabels);

    // Slider: vernier plate on the front half of the beam, ticks grow toward the front.
    const slider = new Group();
    const plate = new Mesh(new BoxGeometry(60, 0.3, 7.5), materials.steelSatin);
    plate.position.set(25, BEAM_TOP + 0.15, 4.25);
    const body = new Mesh(new BoxGeometry(60, 9, 4), materials.steelSatin);
    body.position.set(25, 4.5, 10);
    const lines = vernierLines(PARAMS, dec('0'), {
      midEvery: 2,
      longEvery: 10,
      label: (j) => (j % 2 === 0 ? String(j / 2) : undefined),
    });
    const vernierTicks = onFace(
      createLineMesh(
        linearTicks(lines, { short: 2, mid: 2.8, long: 3.6 }, 0.12, -1),
        materials.engraving,
      ),
      PLATE_TOP,
    );
    vernierTicks.position.z = 0.5;
    const vernierLabels = onFace(
      new Mesh(
        glyphs.textGeometry(
          lines
            .filter((line) => line.label)
            .map((line) => ({
              text: line.label ?? '',
              x: toNumber(line.position),
              y: -6.2,
              size: 1.8,
              align: 'center' as const,
            })),
        ),
        glyphs.material('#151515'),
      ),
      PLATE_TOP,
    );
    vernierLabels.position.z = 0.5;
    const lock = new Mesh(new CylinderGeometry(3, 3, 4, 24), materials.steelKnurled);
    lock.position.set(30, 11, 10);
    slider.add(plate, body, vernierTicks, vernierLabels, lock);
    root.add(slider);

    // A small display: LCD + bargraph, with a rotary knob beside it.
    const display = new Group();
    display.position.set(85, 0, 48);
    const housing = new Mesh(new BoxGeometry(110, 10, 40), materials.plasticBlack);
    housing.position.y = 5;
    const lcd = createLcd(glyphs, materials, {
      digits: 5,
      digitHeight: 12,
      x: -32,
      y: -5,
      width: 80,
      height: 28,
      annunciators: [
        { name: 'HOLD', text: 'HOLD', x: -36, y: 9, size: 3 },
        { name: 'mm', text: 'mm', x: 34, y: -5, size: 4, align: 'right' },
      ],
      bargraph: { segments: 30, x: -36, y: -11, width: 72, height: 2 },
    });
    lcd.object.position.set(-10, 10.05, 0);
    lcd.object.rotation.x = -Math.PI / 2;
    const knob = new Mesh(new CylinderGeometry(7, 8, 8, 32), materials.plasticBlack);
    const pointer = new Mesh(new BoxGeometry(1.2, 0.4, 6), materials.steelPolished);
    pointer.position.set(0, 4.2, -3.5);
    knob.add(pointer);
    knob.position.set(42, 14, 0);
    display.add(housing, lcd.object, knob);
    root.add(display);

    let position = 0;
    let locked = false;
    let knobAngle = 0;

    function show(): void {
      const value = reading(PARAMS, dec(position.toFixed(3)));
      lcd.setText(formatDec(value, 'en'));
      lcd.setBargraph(position / RANGE);
      lcd.setAnnunciator('HOLD', locked);
      lcd.setAnnunciator('mm', true);
    }

    function setPosition(next: number): void {
      if (locked) return;
      const clamped = Math.min(RANGE, Math.max(0, next));
      if (clamped !== next && clamped !== position) ctx.sound.play('contact');
      position = clamped;
      slider.position.x = position;
      show();
      ctx.requestRender();
    }

    function setKnob(angle: number): void {
      const before = Math.round(knobAngle / DETENT);
      const after = Math.round(angle / DETENT);
      knobAngle = angle;
      knob.rotation.y = -after * DETENT; // snaps to detents
      if (after !== before) {
        ctx.sound.play('detent');
        materials.setBacklight(((after % 2) + 2) % 2 === 1);
      }
      ctx.requestRender();
    }

    ctx.interaction.register({
      id: 'slider',
      labelKey: 'demo.slider',
      targets: [plate, body],
      drag: axisDrag({
        origin: new Vector3(0, PLATE_TOP, 0),
        direction: new Vector3(1, 0, 0),
        get: () => position,
        set: setPosition,
      }),
      step: (direction, size) => setPosition(position + direction * STEPS[size]),
    });
    ctx.interaction.register({
      id: 'lock',
      labelKey: 'demo.lock',
      targets: [lock],
      click: () => {
        locked = !locked;
        lock.rotation.y = locked ? Math.PI / 2 : 0;
        ctx.sound.play('lock');
        show();
        ctx.requestRender();
      },
    });
    ctx.interaction.register({
      id: 'knob',
      labelKey: 'demo.knob',
      targets: [knob],
      drag: rotationDrag({
        pivot: new Vector3(127, 14, 48),
        axis: new Vector3(0, -1, 0),
        get: () => knobAngle,
        set: setKnob,
      }),
      step: (direction) => setKnob(Math.round(knobAngle / DETENT) * DETENT + direction * DETENT),
    });

    setPosition(23.45);

    const windowCenter = () => new Vector3(position + 12, PLATE_TOP, 1.5);
    return {
      variants: [{ id: 'js-005', labelKey: 'demo.title' }],
      setVariant: () => {},
      setScenario: () => {},
      getObservation: () => ({ trueValue: dec(position.toFixed(2)), procedureLog: { locked } }),
      getCameraPresets(): CameraPreset[] {
        const target = windowCenter();
        return [
          {
            id: 'front',
            labelKey: 'scene.preset.front',
            position: new Vector3(85, 210, 250),
            target: new Vector3(85, 0, 20),
          },
          {
            id: 'scale',
            labelKey: 'scene.preset.scale',
            // Straight above the vernier window; the tiny +z keeps "up" on screen = −z.
            position: target.clone().add(new Vector3(0, 140, 0.001)),
            target,
          },
        ];
      },
      getHighlightTargets: () => ({ slider, lock, knob }),
      getLoupeTarget: () => ({
        position: windowCenter(),
        normal: new Vector3(0, 1, 0),
        up: new Vector3(0, 0, -1),
      }),
      reset(): void {
        locked = false;
        lock.rotation.y = 0;
        setKnob(0);
        setPosition(23.45);
      },
      update: () => false,
      dispose(): void {
        materials.setBacklight(false);
        disposeObject(root);
      },
    };
  },
};
