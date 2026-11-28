import type { Measurement } from '../../core/questions/jangka-sorong';

/** The placed object as seen by the jaws: which faces touch it and at what opening. */
export interface Contact {
  measurement: Measurement;
  /** Jaw opening (mm) at which the jaws or the depth rod touch the object. */
  value: number;
}

export interface GapResult {
  gap: number;
  /** Jaws/rod rest against the object, or are fully closed without one. */
  contact: boolean;
}

/** Outside jaws cannot close below the object; inside jaws and the depth rod cannot open past it. */
const limitsMinimum = (m: Measurement) => m === 'outside' || m === 'flats' || m === 'thread';

/**
 * Analytic contact constraints (SPEC §9.3). With contact assist the jaws snap onto the contact
 * surface when they come within `assistMm` of it.
 */
export function constrainGap(
  target: number,
  object: Contact | null,
  rangeMm: number,
  assistMm: number,
): GapResult {
  let gap = Math.min(rangeMm, Math.max(0, target));
  if (!object) {
    if (gap <= assistMm) gap = 0;
    return { gap, contact: gap === 0 };
  }
  const { value } = object;
  if (Math.abs(gap - value) <= assistMm) gap = value;
  if (limitsMinimum(object.measurement)) gap = Math.max(gap, value);
  else gap = Math.min(gap, value);
  return { gap, contact: gap === value };
}
