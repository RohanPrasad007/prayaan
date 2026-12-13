import { create } from 'zustand';
import { BRAND_CONFIG } from '@/config/brand';

interface AppState {
  title: string;
  theme: 'prayaan-fleet-green';
  sidebarOpen: boolean;
  setTitle: (title: string) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  title: BRAND_CONFIG.name,
  theme: 'prayaan-fleet-green',
  sidebarOpen: false,
  setTitle: (title) => set({ title }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
}));
