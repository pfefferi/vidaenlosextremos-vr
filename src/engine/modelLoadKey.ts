import type { DiveSite } from '../types/domain';

/**
 * Signature of the inputs that must trigger a fresh terrain-model fetch.
 * The retry nonce is part of the key so a Retry click invalidates an identical
 * dive/model/materialPolicy combination without touching asset or material logic.
 */
export function modelLoadKey(
  dive: Pick<DiveSite, 'slug' | 'modelKey' | 'materialPolicy'>,
  nonce: number
): string {
  return JSON.stringify([dive.slug, dive.modelKey ?? null, dive.materialPolicy ?? null, nonce]);
}
