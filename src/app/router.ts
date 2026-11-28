import { isToolId, type ToolId } from '../core/tool-ids';

export const TOOL_MODES = ['belajar', 'latihan', 'ujian'] as const;
export type ToolMode = (typeof TOOL_MODES)[number];

// 'demo' is the Phase 2 scene-foundation demo; not linked from the UI (docs/DECISIONS.md).
const PAGES = ['hasil', 'pengaturan', 'instruktur', 'tentang', 'demo'] as const;
type Page = (typeof PAGES)[number];

export type Route =
  | { name: 'home' }
  | { name: 'tool'; toolId: ToolId; mode: ToolMode }
  | { name: 'angka-penting'; lessonId?: string }
  | { name: Page }
  | { name: 'not-found'; path: string };

/** Parses a location hash such as `#/alat/mikrometer/latihan` (SPEC §2). */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '');
  const parts = path.split('/').filter(Boolean);
  const [first, second, third] = parts;

  if (first === undefined) return { name: 'home' };
  if (first === 'alat' && second !== undefined && isToolId(second) && parts.length <= 3) {
    if (third === undefined) return { name: 'tool', toolId: second, mode: 'belajar' };
    if ((TOOL_MODES as readonly string[]).includes(third)) {
      return { name: 'tool', toolId: second, mode: third as ToolMode };
    }
  }
  if (first === 'angka-penting' && parts.length <= 2) {
    return second === undefined
      ? { name: 'angka-penting' }
      : { name: 'angka-penting', lessonId: second };
  }
  if (parts.length === 1 && (PAGES as readonly string[]).includes(first)) {
    return { name: first as Page };
  }
  return { name: 'not-found', path };
}
