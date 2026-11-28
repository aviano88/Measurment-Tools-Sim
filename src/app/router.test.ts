import { describe, expect, it } from 'vitest';
import { parseRoute } from './router';

describe('parseRoute', () => {
  it('maps empty hashes to home', () => {
    expect(parseRoute('')).toEqual({ name: 'home' });
    expect(parseRoute('#')).toEqual({ name: 'home' });
    expect(parseRoute('#/')).toEqual({ name: 'home' });
  });

  it('defaults a tool route to Belajar', () => {
    expect(parseRoute('#/alat/jangka-sorong')).toEqual({
      name: 'tool',
      toolId: 'jangka-sorong',
      mode: 'belajar',
    });
  });

  it('parses every mode and tolerates a trailing slash', () => {
    expect(parseRoute('#/alat/megger/ujian/')).toEqual({
      name: 'tool',
      toolId: 'megger',
      mode: 'ujian',
    });
    expect(parseRoute('#/alat/pressure-gauge/latihan')).toMatchObject({ mode: 'latihan' });
  });

  it('rejects unknown tools, modes and extra segments', () => {
    expect(parseRoute('#/alat/penggaris')).toEqual({ name: 'not-found', path: '/alat/penggaris' });
    expect(parseRoute('#/alat/busur/main')).toMatchObject({ name: 'not-found' });
    expect(parseRoute('#/alat/busur/ujian/x')).toMatchObject({ name: 'not-found' });
  });

  it('parses the Angka Penting index and lessons', () => {
    expect(parseRoute('#/angka-penting')).toEqual({ name: 'angka-penting' });
    expect(parseRoute('#/angka-penting/l4')).toEqual({ name: 'angka-penting', lessonId: 'l4' });
  });

  it('parses the single-segment pages', () => {
    for (const name of ['hasil', 'pengaturan', 'instruktur', 'tentang']) {
      expect(parseRoute(`#/${name}`)).toEqual({ name });
    }
    expect(parseRoute('#/hasil/1')).toMatchObject({ name: 'not-found' });
  });
});
