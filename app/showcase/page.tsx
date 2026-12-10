
'use client';

import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createCarSlug } from '@/lib/car-utils';
import {
  addCarToGarage,
  removeCarFromGarage,
  getGarage,
  type GarageCar,
} from '@/lib/grage';

// 한 번에 표시할 차량 수
const PAGE_SIZE = 50;

// 성능 수치 타입
interface CarSpec {
  speed?: string;
  hnd?: string;
  acc?: string;
  brk?: string;
  launch?: string;
  offroad?: string;
  [key: string]: string | undefined;
}

// 크롤링 원본 데이터 타입
interface RawSpecValue {
  value: string | number | null;
  raw: string;
}

interface RawCarData {
  source_url: string;
  image_url: string | null;
  specifications: Record<
    string,
    Record<string, RawSpecValue>
  >;
}

// 화면에서 사용할 차량 데이터 타입
interface CarItem {
  car_id: string;
  slug: string;
  name: string;
  manufacturer: string;
  car_class: string;
  pi_class: string;
  pi_rating: number;
  weight_kg: number;
  image_url: string;
  specs: CarSpec;
}

// 클래스별 색상
const CLASS_COLORS: Record<string, string> = {
  X: '#9333EA',
  R: '#EC4899',
  S2: '#DB2777',
  S1: '#EF4444',
  A: '#F97316',
  B: '#EAB308',
  C: '#059669',
  D: '#52525B',
};

const getClassColor = (cls: string) => {
  return CLASS_COLORS[cls] ?? '#52525B';
};

// 크롤링 데이터의 그룹 이름 찾기
function findSpecGroup(
  specifications: RawCarData['specifications'],
  groupName: string
) {
  const key = Object.keys(specifications).find((name) =>
    name.startsWith(groupName)
  );

  return key ? specifications[key] : {};
}

// 개별 스펙 값 추출
function getSpecValue(
  group: Record<string, RawSpecValue>,
  key: string
): string {
  const value = group[key]?.value;

  if (
    value === null ||
    value === undefined ||
    String(value).toUpperCase() === 'NULL'
  ) {
    return '-';
  }

  return String(value);
}

// 크롤링 원본 데이터를 화면용 데이터로 변환
function convertCarData(raw: RawCarData): CarItem {
  const identity = findSpecGroup(
    raw.specifications,
    'Identity'
  );

  const ratings = findSpecGroup(
    raw.specifications,
    'Catalog ratings'
  );

  const handling = findSpecGroup(
    raw.specifications,
    'Platform and Handling'
  );

  const year = getSpecValue(identity, 'Year');
  const manufacturer = getSpecValue(identity, 'Make');
  const model = getSpecValue(identity, 'Model');

  const weightValue = getSpecValue(handling, 'Weight');

  return {
    car_id: raw.source_url,
    name: `${year} ${manufacturer} ${model}`,
    manufacturer,
    car_class: getSpecValue(identity, 'Class'),
    pi_class: getSpecValue(identity, 'Class'),
    pi_rating:
      Number(getSpecValue(identity, 'Performance index')) || 0,
    weight_kg:
      Number(weightValue.replace(/,/g, '').replace(/[^\d.]/g, '')) || 0,
    image_url: raw.image_url || '',
    specs: {
      speed: getSpecValue(ratings, 'Speed'),
      hnd: getSpecValue(ratings, 'Handling'),
      acc: getSpecValue(ratings, 'Acceleration'),
      brk: getSpecValue(ratings, 'Braking'),
      launch: getSpecValue(ratings, 'Launch'),
      offroad: getSpecValue(ratings, 'Offroad'),
    },
    slug: createCarSlug(`${year} ${manufacturer} ${model}`),
  };
}

export default function ShowcaseGaragePage() {
  const router = useRouter();

  const [cars, setCars] = useState<CarItem[]>([]);
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // 보유 차량 목록
  const [ownedCars, setOwnedCars] = useState<Set<string>>(
    new Set()
  );

  // 이미지 로드 실패 차량
  const [failedImages, setFailedImages] = useState<Set<string>>(
    new Set()
  );

  // 무한 스크롤 상태
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const observerTarget = useRef<HTMLDivElement | null>(null);

  // 가라지 데이터와 쇼케이스 보유 차량 상태 동기화
  useEffect(() => {
    const syncOwnedCars = () => {
      const garage = getGarage();

setOwnedCars(
  new Set(garage.map((car: GarageCar) => car.car_id))
);
    };

    // 최초 데이터 로드
    syncOwnedCars();

    // 다른 탭에서 localStorage 변경 감지
    window.addEventListener('storage', syncOwnedCars);

    // 같은 탭에서 가라지 데이터 변경 감지
    window.addEventListener(
      'local-storage-change',
      syncOwnedCars
    );

    return () => {
      window.removeEventListener('storage', syncOwnedCars);

      window.removeEventListener(
        'local-storage-change',
        syncOwnedCars
      );
    };
  }, []);

  // 차량 데이터 로드
  useEffect(() => {
    async function loadCars() {
      try {
        const response = await fetch('/cars.jsonl');

        if (!response.ok) {
          throw new Error('차량 DB 파일을 불러오지 못했습니다.');
        }

        const text = await response.text();

        // JSONL: 한 줄마다 차량 데이터 하나
        const rawCars: RawCarData[] = text
          .split(/\r?\n/)
          .filter((line) => line.trim() !== '')
          .map((line) => JSON.parse(line));

        const convertedCars = rawCars.map(convertCarData);

        // PI 내림차순 정렬
        const sortedCars = convertedCars.sort(
          (a, b) => b.pi_rating - a.pi_rating
        );

        setCars(sortedCars);
      } catch (error) {
        console.error('차량 DB 로드 실패:', error);
        setCars([]);
      }
    }

    loadCars();
  }, []);

  // 차량 보유 상태 변경
  const handleToggleOwnedCar = (car: CarItem) => {
    const isOwned = ownedCars.has(car.car_id);

    if (isOwned) {
      removeCarFromGarage(car.car_id);
    } else {
      addCarToGarage({
        car_id: car.car_id,
        name: car.name,
        manufacturer: car.manufacturer,
        pi_class: car.pi_class,
        pi_rating: car.pi_rating,
        weight_kg: car.weight_kg,
        favorite: true,
        is_tuned: false,
      });
    }
  };

  // 클래스 및 검색 필터링
  const filteredCars = cars.filter((car) => {
    const matchesClass =
      selectedClass === 'ALL' ||
      car.car_class === selectedClass;

    const matchesSearch =
      `${car.manufacturer} ${car.name}`
        .toLowerCase()
        .includes(searchQuery.toLowerCase());

    return matchesClass && matchesSearch;
  });

  // 현재 화면에 표시할 차량
  const visibleCars = filteredCars.slice(0, visibleCount);

  // 무한 스크롤 감지
  useEffect(() => {
    const target = observerTarget.current;

    if (!target) return;

    // 모든 차량을 표시했다면 감지하지 않음
    if (visibleCount >= filteredCars.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) =>
            Math.min(prev + PAGE_SIZE, filteredCars.length)
          );
        }
      },
      {
        root: null,
        rootMargin: '300px',
        threshold: 0,
      }
    );

    observer.observe(target);

    return () => {
      observer.disconnect();
    };
  }, [visibleCount, filteredCars.length]);

  const classList = [
    'ALL',
    'X',
    'R',
    'S2',
    'S1',
    'A',
    'B',
    'C',
    'D',
  ];

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-6 font-sans text-xs">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* 상단 헤더 및 통계 */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-zinc-900 p-5 rounded-2xl border border-zinc-800 gap-4">
          <div>
            <span className="text-[10px] text-orange-400 font-semibold uppercase tracking-wider">
              Forza Horizon Showcase
            </span>

            <h1 className="text-xl font-black text-white mt-0.5">
              차량 쇼케이스 & 차고 리스트
            </h1>
          </div>

          <div className="flex items-center gap-4 font-mono">
            <div className="bg-zinc-950 px-3.5 py-2 rounded-xl border border-zinc-800">
              <span className="text-zinc-500 text-[10px] block">
                등록된 차량 총계
              </span>

              <span className="text-white font-bold text-xs">
                {cars.length} 대
              </span>
            </div>
          </div>
        </div>

        {/* 필터 및 검색 */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-3 bg-zinc-900/50 p-3.5 rounded-xl border border-zinc-800/80">
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
            {classList.map((cls) => (
              <button
                key={cls}
                onClick={() => {
                  setSelectedClass(cls);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition whitespace-nowrap ${
                  selectedClass === cls
                    ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                    : 'bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700'
                }`}
              >
                {cls === 'ALL' ? '전체 보기' : `${cls} 클래스`}
              </button>
            ))}
          </div>

          <div className="w-full md:w-64">
            <input
              type="text"
              placeholder="차량 모델명 검색..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="w-full bg-zinc-950 border border-zinc-700 text-zinc-100 text-[11px] rounded-xl px-3.5 py-2 focus:outline-none focus:border-orange-500 transition"
            />
          </div>
        </div>

        {/* 차량 카드 그리드 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {filteredCars.length > 0 ? (
            visibleCars.map((car) => {
              const specValues = {
                spd: car.specs.speed ?? '-',
                hnd: car.specs.hnd ?? '-',
                acc: car.specs.acc ?? '-',
                brk: car.specs.brk ?? '-',
                lch: car.specs.launch ?? '-',
                off: car.specs.offroad ?? '-',
              };

              const isOwned = ownedCars.has(car.car_id);
              const hasImageError = failedImages.has(car.car_id);

              return (
                <div
                  key={car.car_id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`/showcase/${car.slug}`)}
                  onKeyDown={(event) => {
                    if (
                      event.target === event.currentTarget &&
                      (event.key === 'Enter' || event.key === ' ')
                    ) {
                      event.preventDefault();
                      router.push(`/showcase/${car.slug}`);
                    }
                  }}
                  className="cursor-pointer bg-zinc-900 border border-zinc-800 hover:border-orange-500/50 rounded-2xl overflow-hidden transition-all duration-300 flex flex-col justify-between shadow-xl group"
                >
                  {/* 클래스 및 PI 배지 + 차량 이미지 */}
                  <div className="relative h-48 bg-zinc-950/70 overflow-hidden border-b border-zinc-800">

                    {/* 좌측 상단: 클래스 및 PI 배지 */}
                    <div className="absolute top-3 left-3 z-10 flex items-center shadow-lg rounded-lg overflow-hidden border border-white/10">
                      <span
                        style={{
                          backgroundColor: getClassColor(car.car_class),
                        }}
                        className="px-2.5 py-1 font-mono font-black text-xs text-white"
                      >
                        {car.car_class}
                      </span>

                      <span className="bg-zinc-900/95 text-white font-mono font-black px-2.5 py-1 text-xs">
                        {car.pi_rating}
                      </span>
                    </div>

                    {/* 우측 상단: 보유 차량 등록 및 제거 */}
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleToggleOwnedCar(car);
                      }}
                      aria-label={
                        isOwned
                          ? '보유 차량에서 제거'
                          : '보유 차량에 추가'
                      }
                      aria-pressed={isOwned}
                      className={`absolute top-3 right-3 z-10 w-9 h-9 flex items-center justify-center rounded-full border transition-all shadow-lg ${
                        isOwned
                          ? 'bg-yellow-500 border-yellow-400 text-white'
                          : 'bg-zinc-900/90 border-white/20 text-zinc-400 hover:text-yellow-400 hover:border-yellow-400'
                      }`}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill={isOwned ? 'currentColor' : 'none'}
                        stroke="currentColor"
                        strokeWidth="2"
                        className="w-5 h-5"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.124a.563.563 0 0 0 .475.344l5.518.442a.563.563 0 0 1 .321.99l-4.21 3.673a.563.563 0 0 0-.182.557l1.285 5.381a.563.563 0 0 1-.84.61l-4.732-2.89a.563.563 0 0 0-.586 0l-4.732 2.89a.563.563 0 0 1-.84-.61l1.285-5.381a.563.563 0 0 0-.182-.557L3.014 10.4a.563.563 0 0 1 .321-.99l5.518-.442a.563.563 0 0 0 .475-.344l2.152-5.124Z"
                        />
                      </svg>
                    </button>

                    {/* 차량 이미지 */}
                    {car.image_url && !hasImageError ? (
                      <Image
                        src={car.image_url}
                        alt={car.name}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover group-hover:scale-105 transition duration-500 opacity-95"
                        onError={() => {
                          setFailedImages((prev) => {
                            const next = new Set(prev);
                            next.add(car.car_id);
                            return next;
                          });
                        }}
                      />
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-zinc-600">
                        <span className="text-3xl">🚗</span>
                        <span className="text-[10px] font-mono">
                          IMAGE NOT AVAILABLE
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 차량 이름 */}
                  <div className="px-5 pt-4 pb-2 space-y-1">
                    <p className="text-[10px] font-semibold text-orange-400 uppercase tracking-wide">
                      {car.manufacturer}
                    </p>

                    <h2 className="text-sm font-bold text-white group-hover:text-orange-400 transition truncate">
                      {car.name}
                    </h2>
                  </div>

                  {/* 성능 수치 */}
                  <div className="px-4 pb-4">
                    <div className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest mb-1.5 px-1">
                      SPECS
                    </div>

                    <div className="bg-zinc-950 border border-zinc-800 rounded-xl grid grid-cols-6 divide-x divide-zinc-800 text-center py-2 font-mono">
                      {(
                        [
                          ['SPD', specValues.spd],
                          ['HND', specValues.hnd],
                          ['ACC', specValues.acc],
                          ['BRK', specValues.brk],
                          ['LCH', specValues.lch],
                          ['OFF', specValues.off],
                        ] as const
                      ).map(([label, value]) => (
                        <div key={label} className="px-0.5">
                          <span className="block text-[8px] text-zinc-500">
                            {label}
                          </span>

                          <span className="block text-[11px] font-bold text-white mt-0.5">
                            {value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 텔레메트리 연결 */}
                  <div className="px-4 pb-4 pt-1 flex items-center justify-end border-t border-zinc-800/60">
                    <a
                      href={`/telemetry?car_id=${encodeURIComponent(car.car_id)}`}
                      className="px-3.5 py-1.5 bg-zinc-800 hover:bg-orange-500 text-white text-[11px] font-bold rounded-xl transition shadow-md"
                      onClick={(event) => event.stopPropagation()}
                    >
                      텔레메트리 연결 &rarr;
                    </a>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full py-16 text-center bg-zinc-900/40 border border-zinc-800 rounded-2xl text-zinc-500">
              <p className="text-xs">
                조건에 일치하는 차량 데이터가 없습니다.
              </p>
            </div>
          )}
        </div>

        {/* 무한 스크롤 감지 영역 */}
        {visibleCount < filteredCars.length && (
          <div
            ref={observerTarget}
            className="w-full py-8 flex justify-center items-center"
          >
            <div className="flex items-center gap-2 text-zinc-500">
              <div className="w-4 h-4 border-2 border-zinc-600 border-t-orange-500 rounded-full animate-spin" />

              <span className="text-xs font-mono">
                차량 데이터를 불러오는 중...
              </span>
            </div>
          </div>
        )}

        {/* 전체 차량 표시 완료 */}
        {filteredCars.length > 0 &&
          visibleCount >= filteredCars.length && (
            <div className="w-full py-8 text-center text-zinc-600">
              <span className="text-xs font-mono">
                ALL VEHICLES LOADED · {filteredCars.length} CARS
              </span>
            </div>
          )}

      </div>
    </main>
  );
}
