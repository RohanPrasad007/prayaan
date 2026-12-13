import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from '@/stores';

describe('useAppStore', () => {
  beforeEach(() => {
    useAppStore.setState({ title: 'VT', sidebarOpen: false });
  });

  it('updates title in state', () => {
    useAppStore.getState().setTitle('Custom Title');
    expect(useAppStore.getState().title).toBe('Custom Title');
  });

  it('toggles sidebar state', () => {
    expect(useAppStore.getState().sidebarOpen).toBe(false);
    useAppStore.getState().toggleSidebar();
    expect(useAppStore.getState().sidebarOpen).toBe(true);
  });
});
