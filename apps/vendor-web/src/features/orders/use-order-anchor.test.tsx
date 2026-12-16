import { renderHook, act } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useOrderAnchor } from './use-order-anchor';
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  window.history.replaceState({}, '', '/');
});
it('reaches a canonical pickup panel when an async order arrives after the initial hash navigation', () => {
  window.history.replaceState({}, '', '/orders/order-1#pickup-cargo-1');
  let frame: FrameRequestCallback | undefined;
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((cb: FrameRequestCallback) => {
      frame = cb;
      return 1;
    }),
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const view = renderHook(
    ({ id }: { id: string | undefined }) => useOrderAnchor(id, 'pickup-'),
    { initialProps: { id: undefined as string | undefined } },
  );
  expect(frame).toBeUndefined();
  const panel = document.createElement('section');
  panel.id = 'pickup-cargo-1';
  panel.scrollIntoView = vi.fn();
  document.body.appendChild(panel);
  view.rerender({ id: 'order-1' });
  act(() => frame?.(0));
  expect(panel.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  expect(panel.style.scrollMarginTop).toBe('96px');
});
it('does not scroll another section when the hash is outside the pickup flow', () => {
  window.history.replaceState({}, '', '/orders/order-1#cargo-other');
  const request = vi.fn();
  vi.stubGlobal('requestAnimationFrame', request);
  renderHook(() => useOrderAnchor('order-1', 'pickup-'));
  expect(request).not.toHaveBeenCalled();
});
