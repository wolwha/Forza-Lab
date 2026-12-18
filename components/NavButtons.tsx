"use client";

import { useMenuStore } from "@/stores/menuStore";
import { useState } from "react";

interface navProps {
  menuName: string;
}

export default function NavButtons({ menuName }: navProps) {
  const { currentMenu, setCurrentMenu } = useMenuStore();
  return (
    <>
      <button
        onClick={() => {
          setCurrentMenu(menuName);
        }}
        className={
          currentMenu === menuName
            ? "navButton-activate"
            : "navButton-deactivate"
        }
      >
        {menuName}
      </button>
    </>
  );
}
