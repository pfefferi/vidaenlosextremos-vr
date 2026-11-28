export interface Vec3Like {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

function rotateAroundY(offset: Vec3Like, yawRad: number): Vec3Like {
  const cos = Math.cos(yawRad);
  const sin = Math.sin(yawRad);
  return {
    x: offset.x * cos + offset.z * sin,
    y: offset.y,
    z: -offset.x * sin + offset.z * cos,
  };
}

function isFiniteVec3(value: Vec3Like | null | undefined): value is Vec3Like {
  return Boolean(
    value &&
      Number.isFinite(value.x) &&
      Number.isFinite(value.y) &&
      Number.isFinite(value.z)
  );
}

/**
 * Corrected XROrigin position for a yaw change while keeping the tracked
 * viewer (head) at the same world position:
 *
 *   origin + R(prevYaw) * viewerLocal = corrected + R(nextYaw) * viewerLocal
 *
 * `originPosition` is where the origin would be placed without the pivot
 * correction (the new kinematic ROV position). Returns an unchanged copy for
 * identity cases and for missing/non-finite data.
 */
export function computeViewerPivotOriginPosition(
  originPosition: Vec3Like,
  previousYawRad: number,
  nextYawRad: number,
  viewerLocalOffset: Vec3Like | null | undefined
): Vec3Like {
  const unchanged = { x: originPosition.x, y: originPosition.y, z: originPosition.z };

  if (
    !isFiniteVec3(originPosition) ||
    !Number.isFinite(previousYawRad) ||
    !Number.isFinite(nextYawRad) ||
    !isFiniteVec3(viewerLocalOffset) ||
    previousYawRad === nextYawRad ||
    (viewerLocalOffset.x === 0 &&
      viewerLocalOffset.y === 0 &&
      viewerLocalOffset.z === 0)
  ) {
    return unchanged;
  }

  const before = rotateAroundY(viewerLocalOffset, previousYawRad);
  const after = rotateAroundY(viewerLocalOffset, nextYawRad);
  return {
    x: originPosition.x + before.x - after.x,
    y: originPosition.y + before.y - after.y,
    z: originPosition.z + before.z - after.z,
  };
}
