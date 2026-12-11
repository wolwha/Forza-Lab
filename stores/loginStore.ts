import { create } from "zustand";
import { persist } from "zustand/middleware";

interface LoginStore {
  isLogin: boolean;
  setIsLogin: (isLogin: boolean) => void;
}

export const useLoginStore = create<LoginStore>()(
  persist(
    (set) => ({
      isLogin: false,
      setIsLogin: (isLogin) => set({ isLogin }),
    }),
    { name: "loginStore" },
  ),
);
