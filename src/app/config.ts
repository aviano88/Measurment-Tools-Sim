// The shipped JSON doubles as the built-in defaults, so the two can never drift apart.
import appJson from '../../public/config/app.json';
import standardsJson from '../../public/config/standards.json';
import { type ConfigIssue, mergeValidated, oneOf, range, type Rules } from './validate';

export interface AppConfig {
  appTitle: string;
  institutionName: string;
  logoUrl: string;
  instructorPin: string;
  verificationSalt: string;
  roundingMode: 'half-even' | 'half-up';
  acceptBothRoundings: boolean;
  trailingZerosInInteger: 'not-significant' | 'ambiguous-warning' | 'significant';
  uncertainty: {
    analogRule: 'half-lc' | 'one-lc';
    digitalRule: 'one-digit' | 'spec';
    deltaSigFigs: 1 | 2;
  };
  allowEquivalentUnits: boolean;
  scoring: {
    weights: { value: number; sigFigs: number; unit: number; uncertainty: number };
    passingScore: number;
  };
  exam: {
    defaultQuestions: number;
    defaultTimeLimitMin: number;
    contactAssist: boolean;
    loupeAllowed: boolean;
  };
  practice: { contactAssist: boolean };
  cableColors: 'iec-puil2011' | 'puil2000';
}

export type StandardsConfig = typeof standardsJson;

export const APP_RULES: Rules = {
  roundingMode: oneOf('half-even', 'half-up'),
  trailingZerosInInteger: oneOf('not-significant', 'ambiguous-warning', 'significant'),
  'uncertainty.analogRule': oneOf('half-lc', 'one-lc'),
  'uncertainty.digitalRule': oneOf('one-digit', 'spec'),
  'uncertainty.deltaSigFigs': range(1, 2, true),
  'scoring.weights.value': range(0, 100),
  'scoring.weights.sigFigs': range(0, 100),
  'scoring.weights.unit': range(0, 100),
  'scoring.weights.uncertainty': range(0, 100),
  'scoring.passingScore': range(0, 100),
  'exam.defaultQuestions': range(1, 100, true),
  'exam.defaultTimeLimitMin': range(0, 600, true),
  cableColors: oneOf('iec-puil2011', 'puil2000'),
};

export const DEFAULT_APP_CONFIG = appJson as AppConfig;
export const DEFAULT_STANDARDS: StandardsConfig = standardsJson;

export interface LoadedConfig {
  app: AppConfig;
  standards: StandardsConfig;
  issues: ConfigIssue[];
}

/** Fetches public/config/*.json (editable without a rebuild) and validates it (SPEC §5.4). */
export async function loadConfig(): Promise<LoadedConfig> {
  const [app, standards] = await Promise.all([
    loadJson('app.json', DEFAULT_APP_CONFIG, APP_RULES),
    loadJson('standards.json', DEFAULT_STANDARDS),
  ]);
  // ponytail: instructor overrides from localStorage (SPEC §5.4) are merged here in Phase 11.
  return {
    app: app.value,
    standards: standards.value,
    issues: [...app.issues, ...standards.issues],
  };
}

/** public/config/tools/<id>.json, validated against the tool's shipped defaults. */
export const loadToolConfig = <T>(toolId: string, defaults: T, rules?: Rules) =>
  loadJson(`tools/${toolId}.json`, defaults, rules);

async function loadJson<T>(file: string, defaults: T, rules?: Rules) {
  let text: string;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}config/${file}`, {
      cache: 'no-cache',
    });
    if (!response.ok) throw new Error(String(response.status));
    text = await response.text();
  } catch {
    return { value: defaults, issues: [{ file, key: '', kind: 'fetch' } satisfies ConfigIssue] };
  }
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    return { value: defaults, issues: [{ file, key: '', kind: 'parse' } satisfies ConfigIssue] };
  }
  return mergeValidated(defaults, input, file, rules);
}
