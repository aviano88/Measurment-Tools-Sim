export const TOOL_IDS = [
  'jangka-sorong',
  'mikrometer',
  'busur',
  'multimeter',
  'tang-ampere',
  'pressure-gauge',
  'megger',
] as const;

export type ToolId = (typeof TOOL_IDS)[number];

export function isToolId(value: string): value is ToolId {
  return (TOOL_IDS as readonly string[]).includes(value);
}
