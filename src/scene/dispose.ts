import { type Material, Mesh, type Object3D, Texture } from 'three';

function disposeMaterial(material: Material): void {
  if (material.userData.shared) return; // owned by the material library or glyph atlas
  for (const value of Object.values(material)) {
    if (value instanceof Texture && !value.userData.shared) value.dispose();
  }
  material.dispose();
}

/**
 * Frees geometries, tool-owned materials and their textures under `root` and detaches it
 * (SPEC §6.11). Shared materials and textures (userData.shared) are left to their owners.
 */
export function disposeObject(root: Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    if (!object.geometry.userData.shared) object.geometry.dispose();
    const materials: Material[] = Array.isArray(object.material)
      ? object.material
      : [object.material];
    materials.forEach(disposeMaterial);
    if ('dispose' in object && typeof object.dispose === 'function') object.dispose();
  });
  root.removeFromParent();
}
