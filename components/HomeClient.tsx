
'use client';

import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';

import Image from 'next/image';
import Link from 'next/link';
import RacingEngineerTipCard from '@/components/RacingEngineerTipCard';
import { TbArrowBadgeLeftFilled, TbArrowBadgeRightFilled } from 'react-icons/tb';

interface CarItem {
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

interface TelemetrySummary {
  isConnected: boolean;
}

const subscribeToStorage = (callback: () => void) => {
  window.addEventListener('storage', callback);
  window.addEventListener('local-storage-change', callback);

  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('local-storage-change', callback);
  };
};

const getLoginSnapshot = () => {
  if (typeof window === 'undefined') return false;
  return !!localStorage.getItem('forza_auth_token');
};

const getLoginServerSnapshot = () => false;

const getGarageSnapshot = () => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('forza_garage');
};

const getGarageServerSnapshot = () => null;

// 문자열 정규화
const normalizeText = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9가-힣]/g, '');

// 차량 사양 조회
const getSpecValue = (
  raw: RawCarData,
  groupNames: string[],
  fieldNames: string[]
): string | number | null => {
  const groups = Object.entries(raw.specifications);

  // 우선 지정한 그룹에서 조회
  for (const groupName of groupNames) {
    const matchedGroup = groups.find(
      ([name]) => name.toLowerCase() === groupName.toLowerCase()
    );

    if (!matchedGroup) continue;

    const fields = Object.entries(matchedGroup[1]);

    for (const fieldName of fieldNames) {
      const matchedField = fields.find(
        ([name]) => name.toLowerCase() === fieldName.toLowerCase()
      );

      if (matchedField) {
        return matchedField[1]?.value ?? null;
      }
    }
  }

  // 그룹이 다르거나 지정되지 않은 경우 전체 사양에서 조회
  for (const [, fields] of groups) {
    for (const fieldName of fieldNames) {
      const matchedField = Object.entries(fields).find(
        ([name]) => name.toLowerCase() === fieldName.toLowerCase()
      );

      if (matchedField) {
        return matchedField[1]?.value ?? null;
      }
    }
  }

  return null;
};

// 숫자 변환
const toNumber = (
  value: string | number | null,
  fallback: number
) => {
  if (typeof value === 'number') return value;

  if (typeof value === 'string') {
    const parsed = Number(value.replace(/,/g, ''));
    if (Number.isFinite(parsed)) return parsed;
  }

  return fallback;
};

// DB 차량 이름 생성
const getDatabaseCarName = (raw: RawCarData) => {
  const year = getSpecValue(raw, ['Identity'], ['Year']);
  const make = getSpecValue(raw, ['Identity'], ['Make', 'Manufacturer']);
  const model = getSpecValue(raw, ['Identity'], ['Model']);

  const nameParts = [year, make, model].filter(
    (value) => value !== null && value !== ''
  );

  return nameParts.join(' ') || '이름 없는 차량';
};

export default function HomeClient() {
  const isLoggedIn = useSyncExternalStore(
    subscribeToStorage,
    getLoginSnapshot,
    getLoginServerSnapshot
  );

  const garageRaw = useSyncExternalStore(
    subscribeToStorage,
    getGarageSnapshot,
    getGarageServerSnapshot
  );

  const garage = useMemo<CarItem[]>(() => {
    if (!isLoggedIn || !garageRaw) return [];

    try {
      return JSON.parse(garageRaw) as CarItem[];
    } catch (error) {
      console.error('가라지 데이터 파싱 실패:', error);
      return [];
    }
  }, [garageRaw, isLoggedIn]);

  // 차량 DB
  const [carsDb, setCarsDb] = useState<RawCarData[]>([]);
  const [isCarsLoading, setIsCarsLoading] = useState(true);

  useEffect(() => {
    const fetchCars = async () => {
      try {
        const response = await fetch('/cars.jsonl');

        if (!response.ok) {
          throw new Error('차량 DB를 불러오지 못했습니다.');
        }

        const text = await response.text();

        const parsedCars = text
          .split('\n')
          .filter((line) => line.trim() !== '')
          .map((line) => JSON.parse(line) as RawCarData);

        setCarsDb(parsedCars);
      } catch (error) {
        console.error('차량 DB 로딩 실패:', error);
        setCarsDb([]);
      } finally {
        setIsCarsLoading(false);
      }
    };

    fetchCars();
  }, []);

  // 가라지 차량과 차량 DB 연결
  const favoriteCars = useMemo(() => {
    return garage
      .filter((car) => car.favorite)
      .map((garageCar) => {
        // 1. car_id와 source_url 비교
        let matchedCar = carsDb.find(
          (raw) => raw.source_url === garageCar.car_id
        );

        // 2. 일치하지 않으면 제조사와 차량명으로 비교
        if (!matchedCar) {
          const garageName = normalizeText(garageCar.name);
          const garageManufacturer = normalizeText(
            garageCar.manufacturer
          );

          matchedCar = carsDb.find((raw) => {
            const manufacturer = getSpecValue(
              raw,
              ['Identity'],
              ['Make', 'Manufacturer']
            );

            const model = getSpecValue(
              raw,
              ['Identity'],
              ['Model']
            );

            if (!manufacturer || !model) return false;

            const dbManufacturer = normalizeText(String(manufacturer));
            const dbModel = normalizeText(String(model));

            return (
              dbManufacturer === garageManufacturer &&
              (
                dbModel === garageName ||
                garageName.includes(dbModel) ||
                dbModel.includes(garageName)
              )
            );
          });
        }

        // 차량 DB와 연결되지 않은 기존 데이터도 목록에서 유지
        if (!matchedCar) {
          return {
            ...garageCar,
            image_url: null,
          };
        }

        const manufacturer = getSpecValue(
          matchedCar,
          ['Identity'],
          ['Make', 'Manufacturer']
        );

        const piClass = getSpecValue(
          matchedCar,
          ['Identity', 'Performance'],
          ['Class', 'PI Class', 'Performance Class']
        );

        const piRating = getSpecValue(
          matchedCar,
          ['Identity', 'Performance'],
          ['PI', 'PI Rating', 'Performance Index']
        );

        const weight = getSpecValue(
          matchedCar,
          ['Identity', 'Performance'],
          ['Weight', 'Weight (kg)', 'Weight (KG)']
        );

        return {
          ...garageCar,
          car_id: matchedCar.source_url,
          name: getDatabaseCarName(matchedCar),
          manufacturer: manufacturer
            ? String(manufacturer)
            : garageCar.manufacturer,
          pi_class: piClass
            ? String(piClass)
            : garageCar.pi_class,
          pi_rating: toNumber(piRating, garageCar.pi_rating),
          weight_kg: toNumber(weight, garageCar.weight_kg),
          image_url: matchedCar.image_url,
        };
      })
      .sort((a, b) => {
        const dateA = a.added_at
          ? new Date(a.added_at).getTime()
          : 0;

        const dateB = b.added_at
          ? new Date(b.added_at).getTime()
          : 0;

        return dateB - dateA;
      });
  }, [garage, carsDb]);

  const tunedCount = garage.filter((car) => car.is_tuned).length;

  const [telemetryStatus] = useState<TelemetrySummary>({
    isConnected: false,
  });

  const handleLoginToggle = (status: boolean) => {
    if (status) {
      localStorage.setItem('forza_auth_token', 'mock_token_12345');
    } else {
      localStorage.removeItem('forza_auth_token');
    }

    window.dispatchEvent(new Event('local-storage-change'));
  };

  if (!isLoggedIn) {
    return (
      <div className="h-screen bg-zinc-950 text-zinc-100 overflow-y-scroll snap-y snap-mandatory scroll-smooth scrollbar-none">
        <section className="h-screen w-full snap-start flex flex-col justify-center items-center text-center px-6 space-y-6">
          <span className="inline-block text-xs bg-orange-500/10 text-orange-400 px-3 py-1.5 rounded-full border border-orange-500/20 font-semibold">
            AI Powered Tunning Support
          </span>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-tight">
            포르자 튜닝을 쉽게!
          </h1>

          <p className="text-zinc-400 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
            어려운 튜닝, 쉽고 간단하게 접근하기
          </p>
        </section>

        <section className="h-screen w-full snap-start flex flex-col justify-center items-center text-center px-6 space-y-4">
          <h3 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
            🛞 AI와 함께하는 튜닝 🛞
          </h3>

          <p className="text-zinc-400 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
            어렵고 복잡한 튜닝, AI와 함께 입문하세요
          </p>
        </section>

        <section className="h-screen w-full snap-start flex flex-col justify-center items-center text-center px-6 space-y-6">
          <h3 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
            🚘 내 차고 관리 🚘
          </h3>

          <p className="text-zinc-400 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
            내 차량과 튜닝 목록을 한번에 관리하세요
          </p>

          <div className="flex justify-center gap-4 pt-4">
            <button
              onClick={() => handleLoginToggle(true)}
              className="px-6 py-3 bg-orange-500 hover:bg-orange-400 text-white font-bold rounded-xl text-sm transition shadow-lg shadow-orange-500/20"
            >
              지금 바로 시작하기
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-linear-to-bl from-green-300 to-blue-200 px-30 py-7">
      {/* 유저 헤더 */}
      <div className='w-full h-30 flex grid-cols-2 border-b-black border-b-5 mb-1 relative'>
        <div className='text-black flex justify-center items-center px-10 gap-15'>
          <div className='border w-50 h-full'>차량 이미지</div>
          {/* 차량 정보 박스 */}
          <div className='w-auto h-full justify-center items-center grid'>
            <div className='w-18.75 h-auto bg-blue-400 flex px-2 gap-2'>
              <div className='text-white font-bold flex justify-center items-center'>D</div>
              <div className='bg-black px-2 my-1 w-auto text-white font-bold h-full'>100</div>
            </div>
            <div className='font-bold gap-2 flex text-2xl'>
              <span className='text-[#f7f165]'>1970</span>
              <span className='text-white'>Citroen</span>
            </div>
            <span className='text-white font-bold text-4xl'>2CV</span>
          </div>
        </div>
        <div className='text-black absolute right-0 h-full flex justify-center items-center px-5'>
          user
        </div>
      </div>
      {/* 내비 버튼 */}
      <nav className='w-full h-8 flex relative justify-center'>
        <button className='w-15 h-full bg-white text-black absolute left-0 flex justify-center items-center'><TbArrowBadgeLeftFilled className='size-6.5' /></button>
        <div className='bg-gray-500/50 w-full flex justify-center gap-0.5'>
          <button className='bg-black border-b-lime-200 border-b-5 text-white px-5'>대시보드</button>
          <button className='bg-white text-black px-5'>차량 목록</button>
          <button className='bg-white text-black px-5'>나의 개러지</button>
          <button className='bg-white text-black px-5'>텔레메트리</button>
        </div>
        <button className='w-15 h-full bg-white text-black absolute right-0 flex justify-center items-center'><TbArrowBadgeRightFilled className='size-6.5' /></button>
      </nav>
    </div>
  );
}
