import { describe, expect, it, vi } from 'vitest';
import { applyXrStickDeadzone, getFrameGamepads } from '@/engine/xrInput';

function makeGamepad(): Gamepad {
  return {
    id: 'xr-standard-controller',
    index: 0,
    connected: true,
    mapping: 'xr-standard',
    axes: [0.9, -0.9, 0.9, 0],
    buttons: [],
    timestamp: 0,
  } as unknown as Gamepad;
}

describe('getFrameGamepads', () => {
  it('never calls the navigator getter during an active XR session', () => {
    const pads = [makeGamepad()];
    const getGamepads = vi.fn<() => readonly (Gamepad | null)[]>(() => pads);

    expect(getFrameGamepads(true, getGamepads)).toBeUndefined();
    expect(getFrameGamepads(true, getGamepads)).toBeUndefined();
    expect(getGamepads).not.toHaveBeenCalled();
  });

  it('returns the real pads outside XR and handles a missing getter', () => {
    const pads = [null, makeGamepad()];
    const getGamepads = vi.fn<() => readonly (Gamepad | null)[]>(() => pads);

    expect(getFrameGamepads(false, getGamepads)).toBe(pads);
    expect(getGamepads).toHaveBeenCalledTimes(1);
    expect(getFrameGamepads(false)).toBeUndefined();
    expect(getFrameGamepads(true)).toBeUndefined();
  });

  it('uses the same deadzone curve as the XR controller sticks', () => {
    expect(applyXrStickDeadzone(0.1)).toBe(0);
    expect(applyXrStickDeadzone(0.9, 0.15)).toBeCloseTo(0.8823529412, 9);
    expect(applyXrStickDeadzone(-0.9, 0.15)).toBeCloseTo(-0.8823529412, 9);
  });
});
