import {
  CanvasTexture,
  Color,
  type Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
} from 'three';

/** Conductor insulation colours (SPEC Appendix B.3); green-yellow uses green as the base. */
export const CABLE_COLORS = {
  brown: '#6b3e1f',
  black: '#1c1c1c',
  gray: '#8a8d91',
  blue: '#1f4fa8',
  'green-yellow': '#3f9a3a',
  red: '#b3221d',
  yellow: '#d9b81a',
} as const;
export type CableColor = keyof typeof CABLE_COLORS;

export const LCD_BACKGROUND = '#B9C3B0';
export const ENGRAVING = '#151515';

/** Small procedural knurl normal map (diamond pattern), generated once and shared. */
function createKnurlNormalMap(): CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const image = ctx.createImageData(size, size);
  const period = 8;
  // Height of two crossing ridges; the normal is its analytic gradient.
  const slope = (v: number) => (((v % period) + period) % period < period / 2 ? 1 : -1);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (slope(x + y) + slope(x - y)) * 0.35;
      const dy = (slope(x + y) - slope(x - y)) * 0.35;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      image.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      image.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      image.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/**
 * Shared, cached materials (SPEC §6.4). Tools take materials from here and never create
 * duplicates; everything is disposed with the library.
 */
export function createMaterialLibrary() {
  const owned = new Set<Material>();
  const track = <M extends Material>(material: M): M => {
    material.userData.shared = true;
    owned.add(material);
    return material;
  };
  const standard = (color: string, metalness: number, roughness: number) =>
    track(new MeshStandardMaterial({ color, metalness, roughness }));
  const knurlMap = createKnurlNormalMap();

  const library = {
    steelSatin: standard('#c9ccd1', 1, 0.35),
    steelPolished: standard('#e4e6ea', 1, 0.12),
    steelDark: standard('#6b6f75', 1, 0.5),
    steelKnurled: track(
      new MeshStandardMaterial({
        color: '#7c8087',
        metalness: 1,
        roughness: 0.45,
        normalMap: knurlMap,
      }),
    ),
    paintEnamel: standard('#3c4a5a', 0, 0.45),
    plasticBlack: standard('#1d1f22', 0, 0.55),
    rubberHolster: standard('#E86A10', 0, 0.85),
    rubberHolsterGray: standard('#4a4d52', 0, 0.85),
    acrylicClear: track(
      new MeshStandardMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.3,
        roughness: 0.05,
        metalness: 0,
        depthWrite: false,
      }),
    ),
    glass: track(
      new MeshStandardMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.15,
        roughness: 0.02,
        metalness: 0,
        depthWrite: false,
      }),
    ),
    copper: standard('#b87333', 1, 0.3),
    brass: standard('#c9a14a', 1, 0.3),
    lcdBackground: track(
      new MeshStandardMaterial({
        color: LCD_BACKGROUND,
        emissive: new Color(LCD_BACKGROUND),
        emissiveIntensity: 0.15,
        roughness: 0.6,
      }),
    ),
    /** Scale lines and printed marks: unlit, pulled toward the camera against z-fighting. */
    engraving: track(
      new MeshBasicMaterial({
        color: ENGRAVING,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -4,
      }),
    ),
  };

  const cables = new Map<CableColor, MeshStandardMaterial>();
  const hoverVariants = new Map<Material, Material>();

  return {
    ...library,
    cablePVC(color: CableColor): MeshStandardMaterial {
      let material = cables.get(color);
      if (!material) {
        material = standard(CABLE_COLORS[color], 0, 0.6);
        cables.set(color, material);
      }
      return material;
    },
    /** A cached tinted copy used while a part is hovered or highlighted. */
    hoverVariant(material: Material): Material {
      let variant = hoverVariants.get(material);
      if (!variant) {
        variant = track(material.clone());
        if (variant instanceof MeshStandardMaterial) {
          variant.emissive = new Color('#E86A10');
          variant.emissiveIntensity = 0.25;
        } else if (variant instanceof MeshBasicMaterial) {
          variant.color = new Color('#E86A10');
        }
        hoverVariants.set(material, variant);
      }
      return variant;
    },
    /** Pulse for highlights: 0..1 scales the tint of every hover variant. */
    setHoverPulse(amount: number): void {
      for (const variant of hoverVariants.values()) {
        if (variant instanceof MeshStandardMaterial)
          variant.emissiveIntensity = 0.12 + 0.3 * amount;
      }
    },
    setBacklight(on: boolean): void {
      library.lcdBackground.emissiveIntensity = on ? 0.6 : 0.15;
    },
    dispose(): void {
      for (const material of owned) material.dispose();
      knurlMap.dispose();
    },
  };
}

export type MaterialLibrary = ReturnType<typeof createMaterialLibrary>;
