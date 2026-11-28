import { beforeEach, describe, expect, it } from 'vitest';
import { modelLoadKey } from '@/engine/modelLoadKey';
import { useRovStore } from '@/store/rovStore';

const initialNonceAtImport = useRovStore.getState().modelLoadNonce;

beforeEach(() => {
  useRovStore.setState({
    view: 'menu',
    activeDiveSlug: null,
    modelLoadNonce: 0,
    loadingState: { phase: 'idle', progress: 0, error: null },
  });
});

describe('model-load retry nonce', () => {
  it('starts with nonce 0', () => {
    expect(initialNonceAtImport).toBe(0);
    expect(useRovStore.getState().modelLoadNonce).toBe(0);
  });

  it('launchDive starts loading and resets a bumped nonce', () => {
    useRovStore.setState({
      modelLoadNonce: 7,
      loadingState: { phase: 'error', progress: 42, error: 'network down' },
    });

    useRovStore.getState().launchDive('whale-fall');

    const state = useRovStore.getState();
    expect(state.view).toBe('dive');
    expect(state.activeDiveSlug).toBe('whale-fall');
    expect(state.modelLoadNonce).toBe(0);
    expect(state.loadingState).toEqual({ phase: 'loading', progress: 0, error: null });
  });

  it('retryModelLoad clears the error, reloads, and preserves dive identity', () => {
    useRovStore.getState().launchDive('whale-fall');
    useRovStore.setState({ modelLoadNonce: 4 });
    useRovStore.getState().setLoadingState({ phase: 'error', progress: 66, error: 'aborted' });
    const before = useRovStore.getState();

    before.retryModelLoad();

    const after = useRovStore.getState();
    expect(after.modelLoadNonce).toBe(before.modelLoadNonce + 1);
    expect(after.loadingState).toEqual({ phase: 'loading', progress: 0, error: null });
    expect(after.view).toBe('dive');
    expect(after.activeDiveSlug).toBe('whale-fall');
  });

  it('increments the nonce monotonically across repeated retries', () => {
    useRovStore.getState().launchDive('clam-bed');

    for (let expected = 1; expected <= 3; expected += 1) {
      useRovStore.getState().setLoadingState({ phase: 'error', error: `failure ${expected}` });
      useRovStore.getState().retryModelLoad();
      const state = useRovStore.getState();
      expect(state.modelLoadNonce).toBe(expected);
      expect(state.loadingState.phase).toBe('loading');
      expect(state.loadingState.error).toBeNull();
    }
  });

  it('is a no-op outside a dive (menu view or missing active dive)', () => {
    const menuBefore = useRovStore.getState();
    menuBefore.retryModelLoad();
    expect(useRovStore.getState().modelLoadNonce).toBe(menuBefore.modelLoadNonce);
    expect(useRovStore.getState().loadingState).toBe(menuBefore.loadingState);

    useRovStore.setState({
      view: 'dive',
      activeDiveSlug: null,
      modelLoadNonce: 3,
      loadingState: { phase: 'error', progress: 12, error: 'no active dive' },
    });
    const diveBefore = useRovStore.getState();
    diveBefore.retryModelLoad();
    const diveAfter = useRovStore.getState();
    expect(diveAfter.modelLoadNonce).toBe(3);
    expect(diveAfter.loadingState).toBe(diveBefore.loadingState);
  });

  it('returnToMenu resets loading to idle and the nonce to 0', () => {
    useRovStore.getState().launchDive('whale-fall');
    useRovStore.getState().retryModelLoad();
    useRovStore.getState().retryModelLoad();
    useRovStore.getState().setLoadingState({ phase: 'error', error: 'still broken' });

    useRovStore.getState().returnToMenu();

    const state = useRovStore.getState();
    expect(state.view).toBe('menu');
    expect(state.modelLoadNonce).toBe(0);
    expect(state.loadingState).toEqual({ phase: 'idle', progress: 0, error: null });
  });

  it('modelLoadKey changes on retry but not on unrelated state changes', () => {
    const dive = useRovStore.getState().dives['whale-fall'];
    const initialKey = modelLoadKey(dive, 0);

    useRovStore.getState().launchDive('whale-fall');
    useRovStore.getState().retryModelLoad();
    const nonce = useRovStore.getState().modelLoadNonce;
    const retriedKey = modelLoadKey(dive, nonce);

    expect(nonce).toBe(1);
    expect(retriedKey).not.toBe(initialKey);

    useRovStore.getState().setHudMode('minimal');
    useRovStore.getState().setLanguage('en');
    useRovStore.getState().setTelemetryLive({
      headingDeg: 90,
      depthMeters: 12,
      x: 1,
      y: 2,
      z: 3,
    });
    useRovStore.getState().setLoadingState({ phase: 'ready', progress: 100 });

    expect(modelLoadKey(dive, useRovStore.getState().modelLoadNonce)).toBe(retriedKey);
    expect(modelLoadKey({ ...dive, materialPolicy: 'front-only' }, nonce)).not.toBe(retriedKey);
    expect(modelLoadKey({ ...dive, slug: 'clam-bed' }, nonce)).not.toBe(retriedKey);
  });
});
