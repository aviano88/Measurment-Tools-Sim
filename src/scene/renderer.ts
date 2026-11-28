import { ACESFilmicToneMapping, PCFShadowMap, SRGBColorSpace, WebGLRenderer } from 'three';
import type { QualitySettings } from './quality';

/** SPEC §6.1. The canvas is transparent so the CSS gradient background shows through. */
export function createRenderer(canvas: HTMLCanvasElement, quality: QualitySettings): WebGLRenderer {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = quality.shadowMapSize > 0;
  // three r187 removed PCFSoftShadowMap; PCFShadowMap is its soft-edged replacement.
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.maxPixelRatio));
  renderer.setClearColor(0x000000, 0);
  return renderer;
}
