import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, defaultData, loadData, saveData, STORAGE_KEY } from './storage';

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

const trainee = { name: 'Budi', participantNo: '07', group: 'Batch 3' };

describe('storage', () => {
  it('starts with defaults when nothing is stored or storage is unavailable', () => {
    expect(loadData(memoryStorage())).toEqual(defaultData());
    expect(loadData(undefined)).toEqual(defaultData());
  });

  it('round-trips saved data', () => {
    const storage = memoryStorage();
    const data = {
      ...defaultData(),
      trainee,
      settings: { ...DEFAULT_SETTINGS, theme: 'dark' as const },
    };

    expect(saveData(storage, data)).toBe(true);
    expect(loadData(storage)).toEqual(data);
  });

  it('repairs invalid settings key by key and drops an empty trainee name', () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      trainee: { name: '   ' },
      settings: { ...DEFAULT_SETTINGS, volume: 7, theme: 'dark' },
    });
    const data = loadData(memoryStorage({ [STORAGE_KEY]: raw }));

    expect(data.trainee).toBeNull();
    expect(data.settings).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark' });
  });

  it('backs up unreadable or other-version data instead of losing it', () => {
    for (const raw of ['{not json', JSON.stringify({ schemaVersion: 99, trainee })]) {
      const storage = memoryStorage({ [STORAGE_KEY]: raw });
      expect(loadData(storage)).toEqual(defaultData());
      expect(storage.items.get(`${STORAGE_KEY}:backup`)).toBe(raw);
    }
  });

  it('reports a failed save instead of throwing', () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
    };
    expect(saveData(full, defaultData())).toBe(false);
  });
});
