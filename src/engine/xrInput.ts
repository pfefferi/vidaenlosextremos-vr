/** Supplies the browser gamepads for one frame. */
export type GetGamepads = () => readonly (Gamepad | null)[];

export const XR_STICK_DEADZONE = 0.15;

/**
 * WebXR controllers are normally mirrored into `navigator.getGamepads()`.
 * RovRig reads locomotion from the XR input sources instead, so the navigator
 * source must be suppressed for the whole session to avoid counting one
 * physical stick twice. The getter stays lazy: it is never invoked in XR.
 */
export function getFrameGamepads(
  isXrSessionActive: boolean,
  getGamepads?: GetGamepads
): readonly (Gamepad | null)[] | undefined {
  if (isXrSessionActive) return undefined;
  return getGamepads?.();
}

/** Same response curve as used by the XR controller stick handling in RovRig. */
export function applyXrStickDeadzone(value: number, deadzone = XR_STICK_DEADZONE): number {
  if (Math.abs(value) <= deadzone) return 0;
  return (Math.sign(value) * (Math.abs(value) - deadzone)) / (1 - deadzone);
}
