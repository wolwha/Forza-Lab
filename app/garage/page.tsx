"use client";

import CarCard from "@/components/CarCard";
import Header from "@/components/Header";
import Navbar from "@/components/Navbar";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

export interface Car {
  car_id: string;
  name: string;
  manufacturer: string;
  pi_class: string;
  pi_rating: number;
  weight_kg: number;
  favorite: boolean;
  is_tuned: boolean;
  notes?: string;
  added_at?: string;
}

const INITIAL_GARAGE: Car[] = [
  {
    car_id: "porsche_911_gt3_2023",
    name: "911 GT3 RS",
    manufacturer: "Porsche",
    pi_class: "S1",
    pi_rating: 900,
    weight_kg: 1350,
    favorite: true,
    is_tuned: true,
    notes: "S1 그립 세팅 완료",
  },
  {
    car_id: "nissan_skyline_r34",
    name: "Skyline GT-R (R34)",
    manufacturer: "Nissan",
    pi_class: "A",
    pi_rating: 800,
    weight_kg: 1520,
    favorite: true,
    is_tuned: false,
    notes: "드리프트 연습용",
  },
  {
    car_id: "toyota_supra_2020",
    name: "GR Supra",
    manufacturer: "Toyota",
    pi_class: "A",
    pi_rating: 780,
    weight_kg: 1410,
    favorite: false,
    is_tuned: false,
  },
];

const INITIAL_GARAGE_JSON = JSON.stringify(INITIAL_GARAGE);

const GARAGE_STORAGE_KEY = "forza_garage";

// localStorage 변경 구독
const subscribeToGarage = (callback: () => void) => {
  window.addEventListener("storage", callback);
  window.addEventListener("local-storage-change", callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("local-storage-change", callback);
  };
};

// 브라우저에서 실제 localStorage 데이터 조회
const getGarageSnapshot = () => {
  return localStorage.getItem(GARAGE_STORAGE_KEY) ?? INITIAL_GARAGE_JSON;
};

// 서버 및 hydration 최초 렌더링 데이터
const getGarageServerSnapshot = () => INITIAL_GARAGE_JSON;

// 가라지 데이터 저장 및 같은 탭의 다른 컴포넌트에 알림
const saveGarage = (garage: Car[]) => {
  localStorage.setItem(GARAGE_STORAGE_KEY, JSON.stringify(garage));
  window.dispatchEvent(new Event("local-storage-change"));
};

// 등록 시각이 없는 기존 데이터 보완
const normalizeGarage = (cars: Car[]): Car[] => {
  const now = Date.now();

  return cars.map((car, index) => ({
    ...car,
    added_at:
      car.added_at ??
      new Date(now - (cars.length - index) * 1000).toISOString(),
  }));
};

// 다른 페이지에서 차량을 가라지에 추가할 때 사용할 함수
export const addCarToGarage = (newCar: Omit<Car, "added_at">) => {
  const currentRaw =
    localStorage.getItem(GARAGE_STORAGE_KEY) ?? INITIAL_GARAGE_JSON;

  let currentGarage: Car[];

  try {
    currentGarage = normalizeGarage(JSON.parse(currentRaw) as Car[]);
  } catch {
    currentGarage = normalizeGarage(INITIAL_GARAGE);
  }

  const existingCar = currentGarage.find((car) => car.car_id === newCar.car_id);

  if (existingCar) {
    // 이미 등록된 차량이면 기존 등록 시각과 사용자 설정 유지
    const updatedGarage = currentGarage.map((car) =>
      car.car_id === newCar.car_id
        ? {
            ...car,
            ...newCar,
            favorite: car.favorite,
            is_tuned: car.is_tuned,
            notes: car.notes,
            added_at: car.added_at,
          }
        : car,
    );

    saveGarage(updatedGarage);
    return;
  }

  // 신규 차량은 현재 시각을 등록 시각으로 저장
  const updatedGarage: Car[] = [
    ...currentGarage,
    {
      ...newCar,
      added_at: new Date().toISOString(),
    },
  ];

  saveGarage(updatedGarage);
};

export default function GaragePage() {
  // 서버와 브라우저 최초 렌더링의 데이터 일치
  const garageRaw = useSyncExternalStore(
    subscribeToGarage,
    getGarageSnapshot,
    getGarageServerSnapshot,
  );

  // 문자열 데이터를 Car 배열로 변환
  // 렌더링 과정에서는 Date.now()를 호출하지 않음
  const garage = useMemo<Car[]>(() => {
    try {
      return JSON.parse(garageRaw) as Car[];
    } catch (error) {
      console.error("가라지 데이터 파싱 실패:", error);
      return INITIAL_GARAGE;
    }
  }, [garageRaw]);

  // 기존 데이터에 등록 시각이 없으면 브라우저에서 보완
  useEffect(() => {
    let parsed: Car[];

    try {
      parsed = JSON.parse(garageRaw) as Car[];
    } catch {
      parsed = INITIAL_GARAGE;
    }

    const needsMigration = parsed.some((car) => !car.added_at);

    if (needsMigration) {
      const normalizedCars = normalizeGarage(parsed);
      saveGarage(normalizedCars);
    }
  }, [garageRaw]);

  const [tab, setTab] = useState<"all" | "favorite" | "tuned">("all");
  const [search, setSearch] = useState("");

  // 즐겨찾기 변경
  const toggleFavorite = (id: string) => {
    const updated = garage.map((car) =>
      car.car_id === id ? { ...car, favorite: !car.favorite } : car,
    );

    saveGarage(updated);
  };

  // JSON 백업
  const exportJSON = () => {
    const blob = new Blob(
      [JSON.stringify({ version: "1.0", garage }, null, 2)],
      { type: "application/json" },
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = `forza_garage_backup_${new Date()
      .toISOString()
      .slice(0, 10)}.json`;

    a.click();
    URL.revokeObjectURL(url);
  };

  // 필터링
  const filteredCars = garage
    .filter(
      (car) =>
        tab === "all" ||
        (tab === "favorite" && car.favorite) ||
        (tab === "tuned" && car.is_tuned),
    )
    .filter(
      (car) =>
        car.name.toLowerCase().includes(search.toLowerCase()) ||
        car.manufacturer.toLowerCase().includes(search.toLowerCase()),
    );

  return (
    <div>
      <Header page="garage" />
      <Navbar />
      <div className="mt-3">
        <CarCard />
      </div>
    </div>
  );
  // <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
  //   <div className="max-w-7xl mx-auto space-y-6">
  //     {/* 헤더 및 컨트롤 바 */}
  //     <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-zinc-900/80 p-6 rounded-2xl border border-zinc-800">
  //       <div>
  //         <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
  //           🏎️ 내 가라지 관리
  //           <span className="text-xs bg-orange-500/20 text-orange-400 px-2.5 py-1 rounded-full">
  //             {garage.length}대 보유
  //           </span>
  //         </h1>
  //         <p className="text-sm text-zinc-400 mt-1">
  //           유저 커스텀 차량 및 튜닝 상태 관리
  //         </p>
  //       </div>

  //       <div className="flex gap-2">
  //         <button
  //           onClick={exportJSON}
  //           className="px-4 py-2 text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg border border-zinc-700 font-medium transition"
  //         >
  //           💾 JSON 백업
  //         </button>
  //       </div>
  //     </div>

  //     {/* 탭 네비게이션 & 검색 */}
  //     <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
  //       <div className="flex gap-2 bg-zinc-900 p-1.5 rounded-xl border border-zinc-800 text-sm">
  //         <button
  //           onClick={() => setTab('all')}
  //           className={`px-4 py-1.5 rounded-lg transition ${
  //             tab === 'all'
  //               ? 'bg-orange-500 text-white font-bold'
  //               : 'text-zinc-400 hover:text-white'
  //           }`}
  //         >
  //           전체 ({garage.length})
  //         </button>

  //         <button
  //           onClick={() => setTab('favorite')}
  //           className={`px-4 py-1.5 rounded-lg transition ${
  //             tab === 'favorite'
  //               ? 'bg-orange-500 text-white font-bold'
  //               : 'text-zinc-400 hover:text-white'
  //           }`}
  //         >
  //           ⭐ 즐겨찾기 (
  //           {garage.filter((car) => car.favorite).length})
  //         </button>

  //         <button
  //           onClick={() => setTab('tuned')}
  //           className={`px-4 py-1.5 rounded-lg transition ${
  //             tab === 'tuned'
  //               ? 'bg-orange-500 text-white font-bold'
  //               : 'text-zinc-400 hover:text-white'
  //           }`}
  //         >
  //           ⚡ 튜닝 완료 (
  //           {garage.filter((car) => car.is_tuned).length})
  //         </button>
  //       </div>

  //       <input
  //         type="text"
  //         placeholder="🔍 차량명 또는 제조사 검색..."
  //         value={search}
  //         onChange={(e) => setSearch(e.target.value)}
  //         className="w-full sm:w-64 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-sm text-zinc-200 focus:outline-none focus:border-orange-500"
  //       />
  //     </div>

  //     {/* 차량 카드 그리드 */}
  //     <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
  //       {filteredCars.map((car) => (
  //         <div
  //           key={car.car_id}
  //           className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-5 hover:border-zinc-700 transition relative group"
  //         >
  //           <div className="flex justify-between items-start">
  //             <div>
  //               <span className="text-xs text-orange-400 font-semibold uppercase">
  //                 {car.manufacturer}
  //               </span>
  //               <h3 className="text-lg font-bold text-white mt-0.5">
  //                 {car.name}
  //               </h3>
  //             </div>

  //             <button
  //               onClick={() => toggleFavorite(car.car_id)}
  //               className="text-xl"
  //             >
  //               {car.favorite ? '⭐' : '☆'}
  //             </button>
  //           </div>

  //           <div className="mt-4 flex items-center gap-3 text-xs text-zinc-400">
  //             <span className="bg-zinc-800 px-2.5 py-1 rounded font-mono font-bold text-white">
  //               {car.pi_class} {car.pi_rating}
  //             </span>
  //             <span>중량: {car.weight_kg}kg</span>
  //           </div>

  //           {car.notes && (
  //             <p className="mt-3 text-xs bg-zinc-950/50 p-2.5 rounded-lg border border-zinc-800/50 text-zinc-300">
  //               📝 {car.notes}
  //             </p>
  //           )}

  //           <p className="mt-3 text-[11px] text-zinc-500">
  //             등록일:{' '}
  //             {car.added_at
  //               ? new Date(car.added_at).toLocaleDateString('ko-KR')
  //               : '-'}
  //           </p>

  //           <a
  //             href={`/tune?car=${encodeURIComponent(car.car_id)}`}
  //             className="..."
  //           >
  //             튜닝 위저드로 이동 →
  //           </a>
  //         </div>
  //       ))}

  //       {filteredCars.length === 0 && (
  //         <div className="col-span-full bg-zinc-900/50 border border-zinc-800 rounded-2xl p-10 text-center text-sm text-zinc-500">
  //           조건에 맞는 차량이 없습니다.
  //         </div>
  //       )}
  //     </div>
  //   </div>
  // </div>
  // );
}
