"use client";

import { useMenuStore } from "@/stores/menuStore";
import { useState } from "react";
import {
  TbArrowBadgeLeftFilled,
  TbArrowBadgeRightFilled,
} from "react-icons/tb";
import NavButtons from "./NavButtons";

export default function Navbar() {
  return (
    <>
      {/* 내비 버튼 */}
      <nav className="w-full h-8 flex relative justify-center">
        <button className="w-15 h-full bg-white text-black absolute left-0 flex justify-center items-center">
          <TbArrowBadgeLeftFilled className="size-6.5" />
        </button>
        <div className="bg-gray-500/50 w-full flex justify-center gap-0.5">
          <NavButtons menuName="대시보드" />
          <NavButtons menuName="차량 목록" />
          <NavButtons menuName="나의 개러지" />
          <NavButtons menuName="텔레메트리" />
        </div>
        <button className="w-15 h-full bg-white text-black absolute right-0 flex justify-center items-center">
          <TbArrowBadgeRightFilled className="size-6.5" />
        </button>
      </nav>
    </>
  );
}
