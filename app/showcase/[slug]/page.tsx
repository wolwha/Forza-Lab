
'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState, Suspense } from 'react';

import {
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

import {
  RawCarData,
  getCarName,
  getCarSlug,
  findSpecGroup,
  getSpecValue,
} from '@/lib/car-utils';

interface InstalledPart {
  category: string;
  part_name: string;
}

interface TuningRecord {
  tuning_id: string;
  car_id: string;
  tuning_name: string;
  tuning_purpose: string;
  pi_rating?: number;
  created_at?: string;
  description?: string;
  installed_parts?: InstalledPart[];
  tuning_values?: Record<string, string | number>;
}

interface LoadedCar {
  raw: RawCarData;
}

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

// 차량 상세 콘텐츠
function VehicleDetailContent() {
    const [selectedTuning, setSelectedTuning] =
  useState<TuningRecord | null>(null);
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [car, setCar] = useState<LoadedCar | null>(null);
  const [tuningRecords, setTuningRecords] = useState<TuningRecord[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadVehicle() {
      try {
        const [carResponse, tuningResponse] = await Promise.all([
          fetch('/cars.jsonl'),
          fetch('/tuning-records.json'),
        ]);

        if (!carResponse.ok) {
          throw new Error('차량 DB를 불러오지 못했습니다.');
        }

        if (!tuningResponse.ok) {
          throw new Error('튜닝 기록 데이터를 불러오지 못했습니다.');
        }

        const carText = await carResponse.text();

        const rawCars: RawCarData[] = carText
          .split(/\r?\n/)
          .filter((line) => line.trim() !== '')
          .map((line) => JSON.parse(line));

        const records: TuningRecord[] = await tuningResponse.json();

        const matchedCar = rawCars.find(
          (item) => getCarSlug(item) === slug
        );

        if (!matchedCar) {
          throw new Error('해당 차량을 찾을 수 없습니다.');
        }

        if (cancelled) return;

        setCar({ raw: matchedCar });

        setTuningRecords(
          records.filter(
            (record) => record.car_id === matchedCar.source_url
          )
        );
      } catch (err) {
        if (cancelled) return;

        console.error('차량 상세 정보 로드 실패:', err);

        setError(
          err instanceof Error
            ? err.message
            : '차량 정보를 불러오지 못했습니다.'
        );
      }
    }

    loadVehicle();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const raw = car?.raw;

  const identity = useMemo(
    () => raw ? findSpecGroup(raw.specifications, 'Identity') : {},
    [raw]
  );

  const ratings = useMemo(
    () => raw ? findSpecGroup(raw.specifications, 'Catalog ratings') : {},
    [raw]
  );

  const year = getSpecValue(identity, 'Year');
  const manufacturer = getSpecValue(identity, 'Make');
  const model = getSpecValue(identity, 'Model');
  const carClass = getSpecValue(identity, 'Class');
  const piRating = getSpecValue(identity, 'Performance index');

  const chartData = useMemo(() => {
    if (!raw) return [];

    const ratingItems = [
      ['Speed', '속도'],
      ['Handling', '핸들링'],
      ['Acceleration', '가속'],
      ['Braking', '제동'],
      ['Launch', '출발'],
      ['Offroad', '오프로드'],
    ] as const;

    return ratingItems
      .map(([key, label]) => ({
        subject: label,
        value: Number(ratings[key]?.value),
      }))
      .filter((item) => Number.isFinite(item.value));
  }, [raw, ratings]);

  if (error) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
        <div className="max-w-5xl mx-auto">
          <Link
            href="/showcase"
            className="text-orange-400 hover:text-orange-300"
          >
            &larr; 쇼케이스로 돌아가기
          </Link>

          <div className="mt-10 p-8 rounded-2xl bg-zinc-900 border border-zinc-800 text-center">
            <p className="text-zinc-400">{error}</p>
          </div>
        </div>
      </main>
    );
  }

  if (!raw) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 mx-auto border-2 border-zinc-700 border-t-orange-500 rounded-full animate-spin" />
          <p className="mt-4 text-zinc-500 text-sm">
            차량 정보를 불러오는 중...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-6 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* 상단 네비게이션 */}
        <div className="flex justify-between items-center">
          <Link
            href="/showcase"
            className="text-xs text-zinc-400 hover:text-orange-400 transition"
          >
            &larr; 차량 쇼케이스
          </Link>

          <span className="text-[10px] text-orange-400 font-mono tracking-widest">
            VEHICLE DATABASE
          </span>
        </div>

        {/* 차량 기본 정보 영역 */}
        <section className="grid grid-cols-1 lg:grid-cols-[1fr_1.5fr_1fr] gap-4">

          {/* 왼쪽: 차량 정보 */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col justify-center">
            <span className="text-[10px] text-orange-400 font-bold tracking-widest uppercase">
              {manufacturer}
            </span>

            <h1 className="text-2xl font-black mt-2 leading-tight">
              {model}
            </h1>

            <p className="text-sm text-zinc-500 mt-1">
              {year}년식
            </p>

            <div className="flex gap-2 mt-5">
              <span
                style={{
                  backgroundColor: CLASS_COLORS[carClass] ?? '#52525B',
                }}
                className="px-3 py-1.5 rounded-lg text-white font-bold text-xs"
              >
                {carClass}
              </span>

              <span className="px-3 py-1.5 rounded-lg bg-zinc-800 text-white font-mono font-bold text-xs">
                PI {piRating}
              </span>
            </div>

            <div className="mt-6 pt-5 border-t border-zinc-800">
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest">
                Performance Summary
              </p>

              <div className="grid grid-cols-2 gap-3 mt-3">
                {[
                  ['속도', 'Speed'],
                  ['핸들링', 'Handling'],
                  ['가속', 'Acceleration'],
                  ['제동', 'Braking'],
                ].map(([label, key]) => (
                  <div key={key}>
                    <p className="text-[10px] text-zinc-500">
                      {label}
                    </p>
                    <p className="text-lg font-bold font-mono">
                      {getSpecValue(ratings, key)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 가운데: 차량 이미지 */}
          <div className="relative min-h-[260px] lg:min-h-[380px] bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
            {raw.image_url ? (
              <Image
                src={raw.image_url}
                alt={getCarName(raw)}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-contain p-4"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-5xl">
                🚗
              </div>
            )}

            <div className="absolute bottom-4 left-4 z-10">
              <span className="text-[10px] font-mono text-zinc-400 bg-zinc-950/80 px-3 py-1.5 rounded-lg">
                {year} {manufacturer}
              </span>
            </div>
          </div>

          {/* 오른쪽: 튜닝 기록 */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-sm">
                튜닝 기록
              </h2>

              <span className="text-[10px] text-zinc-500 font-mono">
                {tuningRecords.length} RECORDS
              </span>
            </div>

            {tuningRecords.length > 0 ? (
              <div className="mt-4 space-y-3">
                {tuningRecords.map((record) => (
                  <div
                    key={record.tuning_id}
                    className={`bg-zinc-950 border rounded-xl p-3 cursor-pointer transition ${
                    selectedTuning?.tuning_id === record.tuning_id
                        ? 'border-orange-500 bg-orange-500/5'
                        : 'border-zinc-800 hover:border-zinc-600'}`}
                        onClick={() =>
                        setSelectedTuning((prev) =>
                            prev?.tuning_id === record.tuning_id ? null : record
                        )
}                  >
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="text-xs font-bold">
                        {record.tuning_name}
                      </h3>

                      {record.pi_rating !== undefined && (
                        <span className="text-[10px] text-orange-400 font-mono">
                          PI {record.pi_rating}
                        </span>
                      )}
                    </div>

                    <span className="inline-block mt-2 text-[10px] text-orange-300 bg-orange-500/10 px-2 py-1 rounded">
                      {record.tuning_purpose}
                    </span>

                    {record.description && (
                      <p className="mt-2 text-[10px] text-zinc-500 leading-relaxed">
                        {record.description}
                      </p>
                    )}

                    {record.created_at && (
                      <p className="mt-3 text-[9px] text-zinc-600 font-mono">
                        {record.created_at}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-[260px] flex flex-col items-center justify-center text-center">
                <span className="text-3xl mb-3">📋</span>

                <p className="text-xs text-zinc-400">
                  튜닝 기록이 없습니다.
                </p>

                <p className="text-[10px] text-zinc-600 mt-2">
                  저장된 튜닝 데이터가 아직 없습니다.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 선택한 튜닝 기록의 장착 부품 */}
        {selectedTuning && (
        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
            <div className="flex justify-between items-center mb-5">
            <div>
                <h2 className="text-sm font-bold">
                장착 부품 목록
                </h2>
                <p className="text-[10px] text-zinc-500 mt-1">
                {selectedTuning.tuning_name}
                </p>
            </div>

            <button
                onClick={() => setSelectedTuning(null)}
                className="text-xs text-zinc-500 hover:text-white transition"
            >
                선택 해제
            </button>
            </div>

            {selectedTuning.installed_parts &&
            selectedTuning.installed_parts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedTuning.installed_parts.map((part, index) => (
                <div
                    key={`${part.category}-${index}`}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl p-4"
                >
                    <p className="text-[10px] text-zinc-500">
                    {part.category}
                    </p>

                    <p className="text-sm font-bold text-zinc-100 mt-2">
                    {part.part_name}
                    </p>
                </div>
                ))}
            </div>
            ) : (
            <div className="py-8 text-center text-xs text-zinc-500">
                등록된 장착 부품 정보가 없습니다.
            </div>
            )}
        </section>
        )}

        {/* 하단: 성능 정보 */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-sm font-bold">
              상세 성능 정보
            </h2>

            <span className="text-[10px] text-zinc-500 font-mono">
              PERFORMANCE DETAILS
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* 레이더 차트 */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4">
              <h3 className="text-xs font-bold text-zinc-400 mb-3">
                PERFORMANCE CHART
              </h3>

              {chartData.length > 0 ? (
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={chartData}>
                      <PolarGrid stroke="#3f3f46" />

                      <PolarAngleAxis
                        dataKey="subject"
                        tick={{
                          fill: '#a1a1aa',
                          fontSize: 11,
                        }}
                      />

                      <PolarRadiusAxis
                        angle={30}
                        domain={[0, 10]}
                        tick={{
                          fill: '#71717a',
                          fontSize: 9,
                        }}
                      />

                      <Radar
                        name="Performance"
                        dataKey="value"
                        stroke="#F97316"
                        fill="#F97316"
                        fillOpacity={0.3}
                      />

                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#18181b',
                          border: '1px solid #3f3f46',
                          borderRadius: '8px',
                          color: '#fff',
                          fontSize: '11px',
                        }}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[320px] flex items-center justify-center text-xs text-zinc-500">
                  그래프에 표시할 성능 데이터가 없습니다.
                </div>
              )}
            </div>

            {/* 카탈로그 성능 수치 */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4">
              <h3 className="text-xs font-bold text-zinc-400 mb-4">
                CATALOG RATINGS
              </h3>

              <div className="space-y-4">
                {chartData.map((item) => (
                  <div key={item.subject}>
                    <div className="flex justify-between mb-1.5">
                      <span className="text-xs text-zinc-400">
                        {item.subject}
                      </span>

                      <span className="text-xs font-mono font-bold text-white">
                        {item.value}
                      </span>
                    </div>

                    <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-orange-500 rounded-full"
                        style={{
                          width: `${Math.min(Math.max(item.value, 0), 10) * 10}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 전체 차량 사양 */}

{/* 전체 차량 사양 */}
<section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
  <div className="flex justify-between items-center mb-5">
    <h2 className="text-sm font-bold">
      주요 차량 사양
    </h2>

    <span className="text-[10px] text-zinc-500 font-mono">
      VEHICLE SPECIFICATIONS
    </span>
  </div>

  {(() => {
    // 상세 페이지에 표시할 그룹
    const visibleGroups = [
      'Classification',
      'Powertrain',
      'Performance',
      'Platform and Handling',
      'Tires & Wheels',
      'Aero',
    ];

    const filteredGroups = Object.entries(raw.specifications).filter(
      ([groupName]) =>
        visibleGroups.some((name) =>
          groupName.toLowerCase().startsWith(name.toLowerCase())
        )
    );

    // 사용자에게 불필요한 내부 데이터 제외
    const hiddenFields = [
      /^id$/i,
      /internal.*id/i,
      /^config$/i,
      /physics/i,
      /profile/i,
      /simulation/i,
    ];

    return filteredGroups.length > 0 ? (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredGroups.map(([groupName, group]) => {
          const filteredItems = Object.entries(group).filter(
            ([key]) =>
              !hiddenFields.some((pattern) => pattern.test(key))
          );

          if (filteredItems.length === 0) return null;

          return (
            <div
              key={groupName}
              className="bg-zinc-950 border border-zinc-800 rounded-xl p-4"
            >
              <h3 className="text-xs font-bold text-orange-400 mb-3">
                {groupName}
              </h3>

              <div className="space-y-2">
                {filteredItems.map(([key, item]) => (
                  <div
                    key={key}
                    className="flex justify-between items-start gap-3 border-b border-zinc-800/70 pb-2 last:border-0 last:pb-0"
                  >
                    <span className="text-[10px] text-zinc-500">
                      {key}
                    </span>

                    <span className="text-[10px] text-zinc-200 font-mono text-right break-all">
                      {item.value !== null &&
                      item.value !== undefined
                        ? String(item.value)
                        : item.raw || '-'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    ) : (
      <div className="py-10 text-center text-xs text-zinc-500">
        표시할 차량 사양 정보가 없습니다.
      </div>
    );
  })()}
</section>
      </div>
    </main>
  );
}

// Suspense 경계
export default function VehicleDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 mx-auto border-2 border-zinc-700 border-t-orange-500 rounded-full animate-spin" />
            <p className="mt-4 text-zinc-500 text-sm">
              차량 페이지를 준비하는 중...
            </p>
          </div>
        </main>
      }
    >
      <VehicleDetailContent />
    </Suspense>
  );
}
