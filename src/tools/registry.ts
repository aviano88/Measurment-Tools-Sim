import type { ToolId } from '../core/tool-ids';
import type { ToolDefinition } from './types';

/** Tools available so far; each loads as its own chunk. Others show a placeholder. */
export const TOOL_DEFINITIONS: Partial<Record<ToolId, ToolDefinition>> = {
  'jangka-sorong': {
    id: 'jangka-sorong',
    titleKey: 'tools.jangka-sorong.title',
    load: () => import('./jangka-sorong').then((module) => module.toolModule),
  },
};
