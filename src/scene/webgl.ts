/** SPEC §3.4: WebGL2 is required. Kept free of three so the shell can check before loading it. */
export function hasWebGL2(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}
