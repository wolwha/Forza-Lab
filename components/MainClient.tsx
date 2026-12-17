"use client";

import { useEffect } from "react";
import { useLoginStore } from "@/stores/loginStore";

import Header from "./Header";
import LandingPage from "./LandingPage";
import HomeClient from "./HomeClient";

export default function MainClient() {
  const isLogin = useLoginStore((state) => state.isLogin);
  const hasHydrated = useLoginStore((state) => state.hasHydrated);

  useEffect(() => {
    useLoginStore.persist.rehydrate();
  }, []);

  if (!hasHydrated) return null;

  return (
    <>
      {isLogin ? (
        <main className="min-h-screen bg">
          <Header page="Main" />
          <HomeClient />
        </main>
      ) : (
        <main>
          <LandingPage />
        </main>
      )}
    </>
  );
}
