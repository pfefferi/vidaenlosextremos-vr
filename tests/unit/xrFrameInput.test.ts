import { describe, expect, it, vi } from 'vitest';
import { createRovInputBus } from '@/engine/inputBus';
import { applyXrStickDeadzone, getFrameGamepads } from '@/engine/xrInput';

const SMOOTH_TURN_DEG_PER_SEC = 120;

function makeGamepad(axes: number[], pressedButtons: number[] = []): Gamepad {
  return {
    id: 'xr-standard-controller',
    index: 0,
    connected: true,
    mapping: 'xr-standard',
    axes,
    buttons: Array.from({ length: 16 }, (_, index) => ({
      pressed: pressedButtons.includes(index),
      touched: false,
      value: pressedButtons.includes(index) ? 1 : 0,
    })),
    timestamp: 0,
  } as unknown as Gamepad;
}

describe('XR-active frame input', () => {
  it('counts a deflected stick once (XR source only) but still samples pads outside XR', () => {
    const pad = makeGamepad([0.9, -0.9, 0.9, 0]);
    const getGamepads = vi.fn<() => readonly (Gamepad | null)[]>(() => [pad]);
    const bus = createRovInputBus();
    const dt = 1 / 60;

    const xrFrame = bus.sampleFrame(getFrameGamepads(true, getGamepads));
    expect(getGamepads).not.toHaveBeenCalled();
    expect(xrFrame.surge).toBe(0);
    expect(xrFrame.yawDeltaDeg).toBe(0);

    // Equivalent XR controller input, applied exactly once by RovRig.
    const xrSurge = -applyXrStickDeadzone(pad.axes[1] ?? 0, 0.15);
    const xrYawDeltaDeg = -applyXrStickDeadzone(pad.axes[2] ?? 0, 0.15) * SMOOTH_TURN_DEG_PER_SEC * dt;
    expect(xrSurge).toBeCloseTo(0.8823529412, 9);
    expect(xrFrame.surge + xrSurge).toBeCloseTo(xrSurge, 9);
    expect(xrFrame.yawDeltaDeg + xrYawDeltaDeg).toBeCloseTo(xrYawDeltaDeg, 9);

    const pads = getFrameGamepads(false, getGamepads);
    expect(getGamepads).toHaveBeenCalledTimes(1);
    const nonXrFrame = bus.sampleFrame(pads);
    expect(nonXrFrame.surge).toBeCloseTo(xrSurge, 9);
    expect(nonXrFrame.yawDeltaDeg).toBeCloseTo(-xrSurge * 2.5, 9);
  });

  it('drains keyboard/UI inputs even while navigator gamepads are hidden', () => {
    const getGamepads = vi.fn<() => readonly (Gamepad | null)[]>(() => [
      makeGamepad([0.9, -0.9, 0.9, 0]),
    ]);
    const bus = createRovInputBus();
    bus.handleKeyDown({ code: 'KeyW', target: null });
    bus.handleKeyDown({ code: 'ArrowLeft', target: null });
    bus.addPointerDelta(-10, 0, 0.2);
    bus.addZoomDelta(15);

    const frame = bus.sampleFrame(getFrameGamepads(true, getGamepads));
    expect(getGamepads).not.toHaveBeenCalled();
    expect(frame.surge).toBe(1);
    expect(frame.yawDeltaDeg).toBeCloseTo(3.5, 9); // arrow + pointer, no pad axis
    expect(frame.zoomDelta).toBe(15);

    const drained = bus.sampleFrame(getFrameGamepads(true, getGamepads));
    expect(drained.yawDeltaDeg).toBe(1.5); // arrow key still held; pointer delta drained
    expect(drained.zoomDelta).toBe(0);
  });

  it('resets only gamepad edge history on an XR transition, with no phantom scan/menu edges', () => {
    const bus = createRovInputBus();
    const pressedPad = makeGamepad([], [0, 9]);
    const getGamepads = vi.fn<() => readonly (Gamepad | null)[]>(() => [pressedPad]);

    const beforeXr = bus.sampleFrame(getFrameGamepads(false, getGamepads));
    expect(beforeXr.scanPressed).toBe(true);
    expect(beforeXr.menuPressed).toBe(true);

    // Enter XR: navigator pads are hidden and button history is reset.
    getGamepads.mockClear();
    expect(bus.gamepadPrevButtons[0]).toBe(true);
    bus.resetGamepadButtonHistory();
    expect(bus.gamepadPrevButtons).toEqual([]);

    const inXr = bus.sampleFrame(getFrameGamepads(true, getGamepads));
    expect(getGamepads).not.toHaveBeenCalled();
    expect(inXr.scanPressed).toBe(false);
    expect(inXr.menuPressed).toBe(false);
    expect(bus.gamepadPrevButtons).toEqual([]);

    // Keyboard/UI state must survive the transition unmodified.
    bus.handleKeyDown({ code: 'KeyW', target: null });
    bus.setUiHold('ascend', true);
    bus.addPointerDelta(-5, 0, 0.2);
    const withKeyboard = bus.sampleFrame(getFrameGamepads(true, getGamepads));
    expect(withKeyboard.surge).toBe(1);
    expect(withKeyboard.heave).toBe(1);
    expect(withKeyboard.yawDeltaDeg).toBeCloseTo(1, 9);

    // Leave XR: button history still starts clean, and released buttons do
    // not create scan/menu rising edges from the pre-XR held state.
    bus.resetGamepadButtonHistory();
    const releasedPad = makeGamepad([], []);
    const afterXr = bus.sampleFrame(getFrameGamepads(false, () => [releasedPad]));
    expect(afterXr.scanPressed).toBe(false);
    expect(afterXr.menuPressed).toBe(false);
    expect(bus.gamepadPrevButtons[0]).toBe(false);
  });
});
