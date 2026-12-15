import { create } from "zustand";
import { persist } from "zustand/middleware";

interface LoginState {
  isLogin: boolean;
  hasHydrated: boolean;
  setIsLogin: (value: boolean) => void;
}

export const useLoginStore = create<LoginState>()(
  persist(
    (set) => ({
      isLogin: false,
      hasHydrated: false,

      setIsLogin: (value) => set({ isLogin: value }),
    }),
    {
      name: "login_Store",
      skipHydration: true,

      onRehydrateStorage: () => (state, error) => {
        if (!error) {
          useLoginStore.setState({ hasHydrated: true });
        }
      },
    },
  ),
);
