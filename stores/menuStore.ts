import { create } from "zustand";
import { persist } from "zustand/middleware";

interface Menustore {
  currentMenu: string;
  setCurrentMenu: (currentMenu: string) => void;
}

export const useMenuStore = create<Menustore>()(
  persist(
    (set) => ({
      currentMenu: "대시보드",
      setCurrentMenu: (currentMenu) => set({ currentMenu }),
    }),
    { name: "menu-storage" },
  ),
);
