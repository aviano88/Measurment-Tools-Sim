import { describe, expect, it } from 'vitest';
import { createEventBus } from './events';

describe('createEventBus', () => {
  it('delivers typed payloads until unsubscribed or cleared', () => {
    const bus = createEventBus<{ 'lock:on': { locked: boolean }; 'jaw:contact': undefined }>();
    const seen: boolean[] = [];
    const off = bus.on('lock:on', ({ locked }) => seen.push(locked));
    let contacts = 0;
    bus.on('jaw:contact', () => contacts++);

    bus.emit('lock:on', { locked: true });
    off();
    bus.emit('lock:on', { locked: false });
    bus.emit('jaw:contact', undefined);
    bus.clear();
    bus.emit('jaw:contact', undefined);

    expect(seen).toEqual([true]);
    expect(contacts).toBe(1);
  });
});
