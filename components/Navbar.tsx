"use client";

import { useEffect, useRef } from "react";
import {
  TbArrowBadgeLeftFilled,
  TbArrowBadgeRightFilled,
} from "react-icons/tb";
import NavButtons from "./NavButtons";

export interface NavbarItem {
  id: string | number;
  name: string;
}

interface NavbarProps {
  items?: NavbarItem[];
  activeItem?: string;
  onSelect?: (name: string) => void;
}

const DEFAULT_MENU: NavbarItem[] = [
  { id: 1, name: "대시보드" },
  { id: 2, name: "차량 목록" },
  { id: 3, name: "나의 차고" },
  { id: 4, name: "텔레메트리" },
];

export default function Navbar({ items, activeItem, onSelect }: NavbarProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const isDraggingRef = useRef(false);
  const hasDraggedRef = useRef(false);
  const startXRef = useRef(0);
  const startScrollLeftRef = useRef(0);
  const isCustomMenu = Boolean(items);
  const menu = items ?? DEFAULT_MENU;

  useEffect(() => {
    if (!isCustomMenu || !activeItem || !scrollRef.current) return;
    const container = scrollRef.current;
    const activeButton = itemRefs.current.get(activeItem);
    if (!activeButton) return;

    const targetLeft =
      activeButton.offsetLeft -
      container.clientWidth / 2 +
      activeButton.clientWidth / 2;

    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: "smooth",
    });
  }, [activeItem, isCustomMenu]);

  const handleScroll = (direction: "left" | "right") => {
    scrollRef.current?.scrollBy({
      left: direction === "left" ? -300 : 300,
      behavior: "smooth",
    });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isCustomMenu || !scrollRef.current) return;
    isDraggingRef.current = true;
    hasDraggedRef.current = false;
    startXRef.current = e.pageX - scrollRef.current.offsetLeft;
    startScrollLeftRef.current = scrollRef.current.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || !scrollRef.current) return;
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = x - startXRef.current;
    if (Math.abs(walk) > 4) {
      hasDraggedRef.current = true;
    }
    scrollRef.current.scrollLeft = startScrollLeftRef.current - walk;
  };

  const handleMouseUpOrLeave = () => {
    isDraggingRef.current = false;
  };

  return (
    <>
      {/* 내비 버튼 */}
      <nav className="w-full h-8 flex relative justify-center">
        <button
          type="button"
          onClick={() => handleScroll("left")}
          aria-label="이전 메뉴 보기"
          className="w-15 h-full bg-white text-black border-r-2 border-gray-300 shadow-[2px_0_6px_rgba(0,0,0,0.12)] absolute left-0 z-10 flex justify-center items-center hover:cursor-pointer"
        >
          <TbArrowBadgeLeftFilled className="size-6.5" />
        </button>
        <div
          ref={scrollRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          className={`bg-gray-500/50 w-full flex gap-0.5 ${
            isCustomMenu
              ? "overflow-x-auto scrollbar-none px-15 items-stretch select-none cursor-grab active:cursor-grabbing"
              : "justify-center"
          }`}
        >
          {isCustomMenu
            ? menu.map((item) => (
                <button
                  key={item.id}
                  ref={(el) => {
                    if (el) {
                      itemRefs.current.set(item.name, el);
                    } else {
                      itemRefs.current.delete(item.name);
                    }
                  }}
                  type="button"
                  onClick={() => {
                    if (hasDraggedRef.current) {
                      hasDraggedRef.current = false;
                      return;
                    }
                    onSelect?.(item.name);
                  }}
                  className={`shrink-0 whitespace-nowrap h-full ${
                    activeItem === item.name
                      ? "navButton-activate"
                      : "navButton-deactivate"
                  }`}
                >
                  {item.name}
                </button>
              ))
            : menu.map((item) => (
                <NavButtons key={item.id} menuName={item.name} />
              ))}
        </div>
        <button
          type="button"
          onClick={() => handleScroll("right")}
          aria-label="다음 메뉴 보기"
          className="w-15 h-full bg-white text-black border-l-2 border-gray-300 shadow-[-2px_0_6px_rgba(0,0,0,0.12)] absolute right-0 z-10 flex justify-center items-center hover:cursor-pointer"
        >
          <TbArrowBadgeRightFilled className="size-6.5" />
        </button>
      </nav>
    </>
  );
}
