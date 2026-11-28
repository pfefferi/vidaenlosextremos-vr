import { Group, MathUtils, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { computeViewerPivotOriginPosition, type Vec3Like } from '@/engine/xrTurn';

const origin = { x: 2, y: 0.4, z: -3 };
const headLocal: Vec3Like = { x: 0.35, y: 1.6, z: -0.25 };

function viewerWorldPosition(
  originPosition: Vec3Like,
  yawRad: number,
  viewerLocal: Vec3Like
): Vector3 {
  const group = new Group();
  group.position.set(originPosition.x, originPosition.y, originPosition.z);
  group.rotation.set(0, yawRad, 0);
  group.updateMatrixWorld(true);
  return new Vector3(viewerLocal.x, viewerLocal.y, viewerLocal.z).applyMatrix4(
    group.matrixWorld
  );
}

function expectVec3Close(actual: Vec3Like, expected: Vec3Like): void {
  expect(actual.x).toBeCloseTo(expected.x, 10);
  expect(actual.y).toBeCloseTo(expected.y, 10);
  expect(actual.z).toBeCloseTo(expected.z, 10);
}

describe('computeViewerPivotOriginPosition', () => {
  it('is the identity when yaw is unchanged, the viewer has no local offset, or data is invalid', () => {
    const yaw = MathUtils.degToRad(12);
    expectVec3Close(computeViewerPivotOriginPosition(origin, yaw, yaw, headLocal), origin);
    expectVec3Close(
      computeViewerPivotOriginPosition(origin, yaw, yaw + 0.7, { x: 0, y: 0, z: 0 }),
      origin
    );
    // Y-only offsets are unaffected by a rotation around Y.
    expectVec3Close(
      computeViewerPivotOriginPosition(origin, yaw, yaw + 0.7, { x: 0, y: 1.6, z: 0 }),
      origin
    );
    expectVec3Close(
      computeViewerPivotOriginPosition(origin, yaw, Number.NaN, headLocal),
      origin
    );
    expectVec3Close(
      computeViewerPivotOriginPosition(origin, yaw, yaw + 0.7, null),
      origin
    );
  });

  it.each([
    ['+30 deg snap', MathUtils.degToRad(30)],
    ['-30 deg snap', MathUtils.degToRad(-30)],
    ['small smooth turn', MathUtils.degToRad(-1.2)],
  ])('keeps the viewer world position fixed for %s', (_label, deltaYaw) => {
    const previousYaw = MathUtils.degToRad(12);
    const nextYaw = previousYaw + deltaYaw;
    const before = viewerWorldPosition(origin, previousYaw, headLocal);
    const correctedOrigin = computeViewerPivotOriginPosition(
      origin,
      previousYaw,
      nextYaw,
      headLocal
    );
    const after = viewerWorldPosition(correctedOrigin, nextYaw, headLocal);

    expectVec3Close(after, before);
    expect(correctedOrigin.y).toBeCloseTo(origin.y, 10);
    if (deltaYaw !== 0) {
      expect(Math.hypot(
        correctedOrigin.x - origin.x,
        correctedOrigin.z - origin.z
      )).toBeGreaterThan(0);
    }
  });

  it('leaves a 3DoF (zero-offset) viewer and origin position unchanged', () => {
    const previousYaw = MathUtils.degToRad(-20);
    const nextYaw = previousYaw + MathUtils.degToRad(30);
    const zeroOffset = { x: 0, y: 0, z: 0 };
    const before = viewerWorldPosition(origin, previousYaw, zeroOffset);
    const corrected = computeViewerPivotOriginPosition(
      origin,
      previousYaw,
      nextYaw,
      zeroOffset
    );

    expectVec3Close(corrected, origin);
    expectVec3Close(viewerWorldPosition(corrected, nextYaw, zeroOffset), before);
    expectVec3Close(before, origin);
  });
});
