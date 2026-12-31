"use client";

import { useState } from "react";
import Image from "next/image";
import { TbBookmark, TbBookmarkFilled, TbCheck, TbPlus } from "react-icons/tb";

export interface CarSpecItem {
  label: string;
  value: string | number;
}

export interface CarCardProps {
  manufacturer?: string;
  manufacturerLogoUrl?: string | null;
  name?: string;
  imageUrl?: string | null;
  specs?: CarSpecItem[];
  carClass?: string;
  piRating?: number | string;
  isAdded?: boolean;
  isFavorite?: boolean;
  eager?: boolean;
  onAddClick?: () => void;
  onFavoriteClick?: () => void;
  onCardClick?: () => void;
}

const PI_CLASS_COLORS: Record<string, string> = {
  D: "bg-[#5EB8EC]",
  C: "bg-[#FFAF00]",
  B: "bg-[#FF6D12]",
  A: "bg-[#EA4E14]",
  S1: "bg-[#9D56FF]",
  S2: "bg-[#3460FC]",
  R: "bg-[#C23F98]",
  X: "bg-[#19A83C]",
};

function getPiClassFromRating(pi: number): string | null {
  if (!Number.isFinite(pi) || pi <= 0) return null;
  if (pi >= 999) return "X";
  if (pi >= 901) return "R";
  if (pi >= 801) return "S2";
  if (pi >= 701) return "S1";
  if (pi >= 601) return "A";
  if (pi >= 501) return "B";
  if (pi >= 401) return "C";
  return "D";
}

export default function CarCard({
  manufacturer = "제조사",
  manufacturerLogoUrl = null,
  name = "차량명",
  imageUrl = null,
  specs = [],
  carClass = "-",
  piRating,
  isAdded = false,
  isFavorite = false,
  eager = false,
  onAddClick,
  onFavoriteClick,
  onCardClick,
}: CarCardProps) {
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const showLogo =
    Boolean(manufacturerLogoUrl) && failedLogoUrl !== manufacturerLogoUrl;
  const showImage = Boolean(imageUrl) && failedImageUrl !== imageUrl;

  const numericPi = Number(piRating);
  const resolvedClass =
    piRating !== undefined &&
    piRating !== "" &&
    Number.isFinite(numericPi) &&
    numericPi > 0
      ? (getPiClassFromRating(numericPi) ?? carClass)
      : carClass;
  const normalizedClass = resolvedClass?.trim().toUpperCase() ?? "";
  const piBadgeBgClass = PI_CLASS_COLORS[normalizedClass] ?? "bg-gray-500";

  return (
    <>
      <div
        role={onCardClick ? "button" : undefined}
        tabIndex={onCardClick ? 0 : undefined}
        onClick={() => onCardClick?.()}
        onKeyDown={(e) => {
          if (!onCardClick || e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onCardClick();
          }
        }}
        className="rounded-2xl h-70 w-100 relative flex shadow-sm shadow-black/50 bg-white cursor-pointer transition-all duration-200 ease-out hover:scale-102 hover:z-10 hover:shadow-xl"
      >
        <div className="w-fit h-fit p-2 absolute left-1 top-1">
          {showLogo ? (
            <Image
              src={manufacturerLogoUrl!}
              alt={manufacturer}
              width={26}
              height={26}
              unoptimized
              className="object-contain"
              onError={() => setFailedLogoUrl(manufacturerLogoUrl)}
            />
          ) : (
            <span className="text-xs font-medium">{manufacturer}</span>
          )}
        </div>
        <div
          className="h-5 w-fit px-1 absolute left-[50%] top-7 transform translate-[-50%] truncate text-sm font-bold"
          title={name}
        >
          {name}
        </div>
        <div className="absolute right-5 top-3 z-10 flex gap-5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddClick?.();
            }}
            aria-label={isAdded ? "추가된 차량 제거" : "차량 추가"}
            aria-pressed={isAdded}
            className="cursor-pointer relative size-5 flex items-center justify-center"
          >
            <TbPlus
              className={`size-5 absolute transition-all duration-200 ease-out ${
                isAdded
                  ? "opacity-0 scale-50 rotate-90"
                  : "opacity-100 scale-100 rotate-0"
              }`}
            />
            <TbCheck
              className={`size-5 absolute text-emerald-600 transition-all duration-200 ease-out ${
                isAdded
                  ? "opacity-100 scale-100 rotate-0"
                  : "opacity-0 scale-50 -rotate-90"
              }`}
            />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFavoriteClick?.();
            }}
            aria-label={isFavorite ? "즐겨찾기 해제" : "즐겨찾기 추가"}
            aria-pressed={isFavorite}
            className="cursor-pointer relative size-5 flex items-center justify-center"
          >
            <TbBookmark
              className={`size-5 absolute transition-all duration-200 ease-out ${
                isFavorite ? "opacity-0 scale-75" : "opacity-100 scale-100"
              }`}
            />
            <TbBookmarkFilled
              className={`size-5 absolute text-[#722F37] transition-all duration-200 ease-out ${
                isFavorite ? "opacity-100 scale-110" : "opacity-0 scale-75"
              }`}
            />
          </button>
        </div>
        <div className="h-90 w-90 absolute left-[50%] top-[40%] transform translate-[-50%] overflow-hidden flex items-center justify-center pointer-events-none">
          {showImage ? (
            <Image
              src={imageUrl!}
              alt={name}
              fill
              sizes="360px"
              loading={eager ? "eager" : "lazy"}
              className="object-contain"
              onError={() => setFailedImageUrl(imageUrl)}
            />
          ) : (
            <span className="text-[10px]">차량 이미지</span>
          )}
        </div>
        <div className="absolute bottom-2 w-full flex gap-2 px-2">
          <div className="w-full h-10 bottom-0 flex items-center justify-around px-1 rounded-2xl bg-gray-300">
            {specs.length > 0 ? (
              specs.map((spec) => (
                <div key={spec.label} className="flex flex-col items-center">
                  <span className="text-[10px] leading-none font-bold">{spec.label}</span>
                  <span className="text-[12px] font-medium leading-tight">
                    {spec.value}
                  </span>
                </div>
              ))
            ) : (
              <span className="text-xs">차량 스펙</span>
            )}
          </div>
          <div className={`h-10 shrink-0 rounded-[4px] ${piBadgeBgClass} p-[3px] pl-3 flex items-center gap-2.5`}>
            <span className="text-xl font-extrabold leading-none text-white">
              {resolvedClass}
            </span>
            {piRating !== undefined && piRating !== "" && (
              <span className="h-full min-w-13 px-2 bg-black text-white text-lg font-semibold leading-none tabular-nums flex items-center justify-center">
                {piRating}
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
