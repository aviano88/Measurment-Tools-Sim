/** A problem found while validating a config file or stored data against its defaults. */
export interface ConfigIssue {
  file: string;
  /** Dotted key path, e.g. `scoring.passingScore`; empty for the whole file. */
  key: string;
  kind: 'fetch' | 'parse' | 'type' | 'value' | 'missing' | 'unknown';
  expected?: string;
}

export interface Check {
  test(value: unknown): boolean;
  expected: string;
}

/** Extra checks keyed by dotted path; the type itself always comes from the defaults. */
export type Rules = Record<string, Check>;

export const oneOf = (...values: string[]): Check => ({
  test: (value) => typeof value === 'string' && values.includes(value),
  expected: values.join(' | '),
});

export const range = (min: number, max: number, integer = false): Check => ({
  test: (value) =>
    typeof value === 'number' &&
    value >= min &&
    value <= max &&
    (!integer || Number.isInteger(value)),
  expected: `${integer ? 'integer ' : ''}${min}–${max}`,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const typeName = (value: unknown): string => (Array.isArray(value) ? 'array' : typeof value);

/**
 * Validates `input` key by key against `defaults`. Every key that is missing or invalid falls back
 * to its default, so one typo does not discard the rest of an instructor's config. Unknown keys are
 * reported and dropped.
 */
export function mergeValidated<T>(
  defaults: T,
  input: unknown,
  file: string,
  rules: Rules = {},
): { value: T; issues: ConfigIssue[] } {
  const issues: ConfigIssue[] = [];
  const value = walk(defaults, input, '', file, rules, issues) as T;
  return { value, issues };
}

function walk(
  def: unknown,
  input: unknown,
  path: string,
  file: string,
  rules: Rules,
  issues: ConfigIssue[],
): unknown {
  if (isRecord(def)) {
    if (!isRecord(input)) {
      issues.push({ file, key: path, kind: 'type', expected: 'object' });
      return def;
    }
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(def)) {
      const childPath = path ? `${path}.${key}` : key;
      if (key in input) {
        out[key] = walk(child, input[key], childPath, file, rules, issues);
      } else {
        issues.push({ file, key: childPath, kind: 'missing' });
        out[key] = child;
      }
    }
    for (const key of Object.keys(input)) {
      if (!(key in def)) issues.push({ file, key: path ? `${path}.${key}` : key, kind: 'unknown' });
    }
    return out;
  }
  // ponytail: array items are not validated yet; add item checks when a phase starts reading them.
  if (typeName(input) !== typeName(def)) {
    issues.push({ file, key: path, kind: 'type', expected: typeName(def) });
    return def;
  }
  const rule = rules[path];
  if (rule && !rule.test(input)) {
    issues.push({ file, key: path, kind: 'value', expected: rule.expected });
    return def;
  }
  return input;
}
