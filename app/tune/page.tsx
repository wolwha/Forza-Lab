
'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

type Style = 'grip' | 'drift' | 'rally';

type TuneValues = {
  tireFront: number;
  tireRear: number;
  finalDrive: number;
  camberFront: number;
  camberRear: number;
  toeFront: number;
  toeRear: number;
  caster: number;
  arbFront: number;
  arbRear: number;
  springFront: number;
  springRear: number;
  rideHeightFront: number;
  rideHeightRear: number;
  reboundFront: number;
  reboundRear: number;
  bumpFront: number;
  bumpRear: number;
  aeroFront: number;
  aeroRear: number;
  brakeBalance: number;
  brakePressure: number;
  diffFrontAccel: number;
  diffFrontDecel: number;
  diffRearAccel: number;
  diffRearDecel: number;
};

type TuneConfig = {
  key: keyof TuneValues;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
};

type RawCarSpec = {
  value: string | number | null;
  raw?: string;
};

type RawCarData = {
  source_url: string;
  image_url?: string;
  specifications: Record<string, Record<string, RawCarSpec>>;
};

type Car = {
  id: string;
  imageUrl?: string;
  year?: number;
  manufacturer: string;
  model: string;
  piClass: string;
  piRating: number;
  driveType: 'AWD' | 'RWD' | 'FWD' | 'UNKNOWN';
  power?: number;
  torque?: number;
  weight?: number;
  speed?: number;
  handling?: number;
  acceleration?: number;
  braking?: number;
  offroad?: number;
};

// DB의 그룹명과 필드명 비교를 위한 정규화
function normalizeKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
}

// 그룹명에서 해당 그룹 찾기
function findSpecGroup(
  specifications: RawCarData['specifications'],
  groupName: string
) {
  const target = normalizeKey(groupName);

  const entry = Object.entries(specifications).find(([key]) =>
    normalizeKey(key).startsWith(target)
  );

  return entry?.[1];
}

// 그룹 내 필드값 가져오기
function getSpecValue(
  specifications: RawCarData['specifications'],
  groupName: string,
  fieldName: string
): string | number | null {
  const group = findSpecGroup(specifications, groupName);

  if (!group) return null;

  const target = normalizeKey(fieldName);

  const entry = Object.entries(group).find(
    ([key]) => normalizeKey(key) === target
  );

  return entry?.[1]?.value ?? null;
}

// 숫자형 데이터 변환
function toNumber(value: string | number | null): number | undefined {
  if (value === null || value === undefined) return undefined;

  const parsed =
    typeof value === 'number'
      ? value
      : Number.parseFloat(value.replace(/,/g, ''));

  return Number.isFinite(parsed) ? parsed : undefined;
}

// 크롤링한 차량 데이터를 화면에서 사용할 형태로 변환
function convertCarData(raw: RawCarData): Car {
  const specs = raw.specifications;

  return {
    id: raw.source_url,
    imageUrl: raw.image_url,

    year: toNumber(
      getSpecValue(specs, 'Identity', 'Year')
    ),

    manufacturer:
      String(getSpecValue(specs, 'Identity', 'Make') ?? ''),

    model:
      String(getSpecValue(specs, 'Identity', 'Model') ?? ''),

    piClass:
      String(getSpecValue(specs, 'Identity', 'Class') ?? ''),

    piRating:
      toNumber(
        getSpecValue(specs, 'Identity', 'Performance index')
      ) ?? 0,

    power: toNumber(
      getSpecValue(specs, 'Engine & drivetrain', 'Peak power (sim)')
    ),

    torque: toNumber(
      getSpecValue(specs, 'Engine & drivetrain', 'Peak torque (sim)')
    ),

    weight: toNumber(
      getSpecValue(specs, 'Weight, balance & traction', 'Curb weight')
    ),

    speed: toNumber(
      getSpecValue(specs, 'Catalog ratings (0-10)', 'Speed')
    ),

    handling: toNumber(
      getSpecValue(specs, 'Catalog ratings (0-10)', 'Handling')
    ),

    acceleration: toNumber(
      getSpecValue(specs, 'Catalog ratings (0-10)', 'Acceleration')
    ),

    braking: toNumber(
      getSpecValue(specs, 'Catalog ratings (0-10)', 'Braking')
    ),

    offroad: toNumber(
      getSpecValue(specs, 'Catalog ratings (0-10)', 'Offroad')
    ),

    driveType: String(
      getSpecValue(specs, 'Engine & drivetrain', 'Drive type') ?? 'UNKNOWN'
    ).toUpperCase() as Car['driveType'],
    };
}

const initialTune: TuneValues = {
  tireFront: 2.0,
  tireRear: 2.1,
  finalDrive: 3.8,
  camberFront: -1.5,
  camberRear: -1.0,
  toeFront: 0,
  toeRear: 0,
  caster: 6.0,
  arbFront: 25.5,
  arbRear: 38.0,
  springFront: 120.4,
  springRear: 140.2,
  rideHeightFront: 10,
  rideHeightRear: 12,
  reboundFront: 8.0,
  reboundRear: 9.0,
  bumpFront: 4.0,
  bumpRear: 4.5,
  aeroFront: 100,
  aeroRear: 180,
  brakeBalance: 50,
  brakePressure: 100,
  diffFrontAccel: 20,
  diffFrontDecel: 10,
  diffRearAccel: 80,
  diffRearDecel: 20,
};

const recommendedTunes: Record<Style, Partial<TuneValues>> = {
  grip: {
    tireFront: 2.0,
    tireRear: 2.0,
    finalDrive: 3.7,
    camberFront: -2.0,
    camberRear: -1.5,
    toeFront: 0,
    toeRear: 0,
    caster: 6.5,
    arbFront: 28,
    arbRear: 24,
    springFront: 130,
    springRear: 140,
    rideHeightFront: 10,
    rideHeightRear: 11,
    reboundFront: 8.5,
    reboundRear: 9,
    bumpFront: 4.5,
    bumpRear: 5,
    aeroFront: 120,
    aeroRear: 200,
    brakeBalance: 52,
    brakePressure: 110,
    diffFrontAccel: 25,
    diffFrontDecel: 10,
    diffRearAccel: 65,
    diffRearDecel: 20,
  },

  drift: {
    tireFront: 2.3,
    tireRear: 2.8,
    finalDrive: 4.2,
    camberFront: -3.0,
    camberRear: -1.0,
    toeFront: 0.5,
    toeRear: -0.2,
    caster: 7.0,
    arbFront: 25,
    arbRear: 45,
    springFront: 120,
    springRear: 150,
    rideHeightFront: 11,
    rideHeightRear: 13,
    reboundFront: 9,
    reboundRear: 11,
    bumpFront: 4,
    bumpRear: 5,
    aeroFront: 80,
    aeroRear: 120,
    brakeBalance: 48,
    brakePressure: 100,
    diffFrontAccel: 20,
    diffFrontDecel: 10,
    diffRearAccel: 100,
    diffRearDecel: 80,
  },

  rally: {
    tireFront: 1.8,
    tireRear: 1.9,
    finalDrive: 4.0,
    camberFront: -1.0,
    camberRear: -0.5,
    toeFront: 0,
    toeRear: 0.2,
    caster: 5.5,
    arbFront: 20,
    arbRear: 15,
    springFront: 100,
    springRear: 110,
    rideHeightFront: 17,
    rideHeightRear: 18,
    reboundFront: 6,
    reboundRear: 7,
    bumpFront: 3,
    bumpRear: 3.5,
    aeroFront: 50,
    aeroRear: 80,
    brakeBalance: 50,
    brakePressure: 95,
    diffFrontAccel: 35,
    diffFrontDecel: 15,
    diffRearAccel: 75,
    diffRearDecel: 30,
  },
};

function getRecommendedTune(
  style: Style,
  car: Car | null
): TuneValues {
  const base: TuneValues = {
    ...initialTune,
    ...recommendedTunes[style],
  };

  if (!car) {
    return base;
  }

  // 1. 차량 무게에 따른 스프링 강성 보정
  const weight = car.weight ?? 1500;

  const weightFactor = Math.max(
    0.85,
    Math.min(1.2, weight / 1500)
  );

  base.springFront = Number(
    (base.springFront * weightFactor).toFixed(1)
  );

  base.springRear = Number(
    (base.springRear * weightFactor).toFixed(1)
  );

  // 2. 출력 대비 무게 비율에 따른 기어비 보정
  // power는 DB의 Peak power (sim) 값이므로
  // 실제 BHP로 간주하지 않고 상대적인 보정 지표로 사용
  const powerToWeight =
    car.power && weight > 0
      ? car.power / weight
      : 2.4;

  const powerFactor = Math.max(
    0.9,
    Math.min(1.1, 2.4 / powerToWeight)
  );

  base.finalDrive = Number(
    Math.max(
      2,
      Math.min(6, base.finalDrive * powerFactor)
    ).toFixed(2)
  );

  // 3. 구동 방식에 따른 디퍼렌셜 보정
  switch (car.driveType) {
    case 'AWD':
      if (style === 'drift') {
        base.diffFrontAccel = 15;
        base.diffFrontDecel = 5;
        base.diffRearAccel = 100;
        base.diffRearDecel = 80;
      } else {
        base.diffFrontAccel = 30;
        base.diffFrontDecel = 10;
        base.diffRearAccel = 70;
        base.diffRearDecel = 20;
      }
      break;

    case 'RWD':
      base.diffFrontAccel = 0;
      base.diffFrontDecel = 0;
      base.diffRearAccel = style === 'drift' ? 100 : 80;
      base.diffRearDecel = style === 'drift' ? 80 : 25;
      break;

    case 'FWD':
      base.diffFrontAccel = 60;
      base.diffFrontDecel = 15;
      base.diffRearAccel = 0;
      base.diffRearDecel = 0;
      break;

    default:
      // 구동 방식 정보가 없는 차량은 기본 프리셋 유지
      break;
  }

  return base;
}

const tuneSections: {
  title: string;
  description: string;
  items: TuneConfig[];
}[] = [
  {
    title: '01. 타이어',
    description: '타이어 접지력과 주행 밸런스를 조절합니다.',
    items: [
      { key: 'tireFront', label: '앞 타이어 공기압', min: 1.0, max: 3.5, step: 0.1, unit: 'bar' },
      { key: 'tireRear', label: '뒤 타이어 공기압', min: 1.0, max: 3.5, step: 0.1, unit: 'bar' },
    ],
  },
  {
    title: '02. 기어비',
    description: '가속 성향과 최고속도 사이의 균형을 조절합니다.',
    items: [
      { key: 'finalDrive', label: '최종 감속비', min: 2.0, max: 6.0, step: 0.01, unit: '' },
    ],
  },
  {
    title: '03. 얼라인먼트',
    description: '차량의 코너링 반응과 직진 안정성을 조절합니다.',
    items: [
      { key: 'camberFront', label: '앞 캠버', min: -5, max: 3, step: 0.1, unit: '°' },
      { key: 'camberRear', label: '뒤 캠버', min: -5, max: 3, step: 0.1, unit: '°' },
      { key: 'toeFront', label: '앞 토', min: -5, max: 5, step: 0.1, unit: '°' },
      { key: 'toeRear', label: '뒤 토', min: -5, max: 5, step: 0.1, unit: '°' },
      { key: 'caster', label: '캐스터', min: 1, max: 7, step: 0.1, unit: '°' },
    ],
  },
  {
    title: '04. 안티롤 바',
    description: '좌우 하중 이동과 언더스티어 / 오버스티어 성향을 조절합니다.',
    items: [
      { key: 'arbFront', label: '앞 안티롤 바', min: 1, max: 65, step: 0.1, unit: '' },
      { key: 'arbRear', label: '뒤 안티롤 바', min: 1, max: 65, step: 0.1, unit: '' },
    ],
  },
  {
    title: '05. 스프링',
    description: '차체 지지력과 서스펜션 움직임을 조절합니다.',
    items: [
      { key: 'springFront', label: '앞 스프링 강성', min: 20, max: 500, step: 0.1, unit: 'kgf/mm' },
      { key: 'springRear', label: '뒤 스프링 강성', min: 20, max: 500, step: 0.1, unit: 'kgf/mm' },
      { key: 'rideHeightFront', label: '앞 차고', min: 1, max: 20, step: 0.1, unit: '' },
      { key: 'rideHeightRear', label: '뒤 차고', min: 1, max: 20, step: 0.1, unit: '' },
    ],
  },
  {
    title: '06. 댐핑',
    description: '서스펜션의 압축 및 복원 속도를 조절합니다.',
    items: [
      { key: 'reboundFront', label: '앞 리바운드', min: 1, max: 20, step: 0.1, unit: '' },
      { key: 'reboundRear', label: '뒤 리바운드', min: 1, max: 20, step: 0.1, unit: '' },
      { key: 'bumpFront', label: '앞 범프', min: 1, max: 20, step: 0.1, unit: '' },
      { key: 'bumpRear', label: '뒤 범프', min: 1, max: 20, step: 0.1, unit: '' },
    ],
  },
  {
    title: '07. 에어로',
    description: '다운포스와 고속 주행 안정성을 조절합니다.',
    items: [
      { key: 'aeroFront', label: '앞 다운포스', min: 0, max: 300, step: 1, unit: '' },
      { key: 'aeroRear', label: '뒤 다운포스', min: 0, max: 500, step: 1, unit: '' },
    ],
  },
  {
    title: '08. 브레이크',
    description: '제동력과 앞뒤 제동 배분을 조절합니다.',
    items: [
      { key: 'brakeBalance', label: '브레이크 밸런스', min: 0, max: 100, step: 1, unit: '%' },
      { key: 'brakePressure', label: '브레이크 압력', min: 50, max: 200, step: 1, unit: '%' },
    ],
  },
  {
    title: '09. 디퍼렌셜',
    description: '좌우 바퀴의 동력 전달과 잠금 비율을 조절합니다.',
    items: [
      { key: 'diffFrontAccel', label: '앞 가속 잠금', min: 0, max: 100, step: 1, unit: '%' },
      { key: 'diffFrontDecel', label: '앞 감속 잠금', min: 0, max: 100, step: 1, unit: '%' },
      { key: 'diffRearAccel', label: '뒤 가속 잠금', min: 0, max: 100, step: 1, unit: '%' },
      { key: 'diffRearDecel', label: '뒤 감속 잠금', min: 0, max: 100, step: 1, unit: '%' },
    ],
  },
];

export default function TuneWizardPage() {
    const [cars, setCars] = useState<Car[]>([]);
  const [selectedCar, setSelectedCar] = useState<Car | null>(null);

  const [carSearch, setCarSearch] = useState('');
  const [showCarResults, setShowCarResults] = useState(false);

  const [loadingCars, setLoadingCars] = useState(true);
  const [carError, setCarError] = useState<string | null>(null);
  const [style, setStyle] = useState<Style>('drift');
  const [piClass, setPiClass] = useState('S1');
  const [tune, setTune] = useState<TuneValues>(initialTune);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);

  const updateTune = (key: keyof TuneValues, value: number) => {
    setTune((prev) => ({
      ...prev,
      [key]: value,
    }));
    setAiReport(null);
  };

const applyRecommendedTune = () => {
  const recommendedTune = getRecommendedTune(
    style,
    selectedCar
  );

  setTune(recommendedTune);
  setAiReport(null);
};

  const filteredCars = useMemo(() => {
  const keyword = carSearch.trim().toLowerCase();

  if (!keyword) {
    return cars.slice(0, 10);
  }

  return cars
    .filter((car) => {
      const searchableText = [
        car.manufacturer,
        car.model,
        car.year?.toString() ?? '',
        car.piClass,
        car.piRating.toString(),
      ]
        .join(' ')
        .toLowerCase();

      return searchableText.includes(keyword);
    })
    .slice(0, 10);
}, [cars, carSearch]);

  // 실시간 성능 예측 데이터
// 실시간 성능 예측 데이터
const performanceData = useMemo(() => {
  const clamp = (value: number) =>
    Math.max(0, Math.min(100, value));

  // 튜닝 설정 기반 지수
  const pressureScore =
    100 -
    (Math.abs(tune.tireFront - 2.0) +
      Math.abs(tune.tireRear - 2.0)) *
      8;

  const camberScore =
    100 -
    (Math.abs(tune.camberFront + 1.5) +
      Math.abs(tune.camberRear + 1.0)) *
      3;

  const arbBalance =
    100 - Math.abs(tune.arbFront - tune.arbRear) * 0.5;

  const springBalance =
    100 - Math.abs(tune.springFront - tune.springRear) * 0.08;

  const aeroBalance =
    100 - Math.abs(tune.aeroFront - tune.aeroRear * 0.5) * 0.08;

  const gearScore =
    100 - Math.abs(tune.finalDrive - 3.8) * 12;

  // 선택 차량의 기본 제원 기반 지수
  const vehicleHandlingScore =
    selectedCar?.handling !== undefined
      ? selectedCar.handling * 10
      : 50;

  const vehicleSpeedScore =
    selectedCar?.speed !== undefined
      ? selectedCar.speed * 10
      : 50;

  const vehicleBrakingScore =
    selectedCar?.braking !== undefined
      ? selectedCar.braking * 10
      : 50;

  const vehicleWeight = selectedCar?.weight ?? 1500;
  const vehiclePower = selectedCar?.power ?? 0;

  // 마력 대비 무게 비율
  const powerToWeight =
    vehiclePower > 0 && vehicleWeight > 0
      ? vehiclePower / (vehicleWeight / 1000)
      : 400;

  const vehicleAccelerationScore =
    selectedCar?.acceleration !== undefined
      ? selectedCar.acceleration * 10
      : clamp(powerToWeight / 8);

  // 무게가 높을수록 안정성 지수에 보정 적용
  const weightPenalty = clamp(
    (vehicleWeight - 1000) / 30
  );

  // 종합 성능 지수
  const stabilityBase = clamp(
    (camberScore * 0.25 +
      arbBalance * 0.2 +
      springBalance * 0.15 +
      aeroBalance * 0.15 +
      vehicleHandlingScore * 0.25) -
      weightPenalty * 0.15
  );

  const gripBase = clamp(
    pressureScore * 0.25 +
      camberScore * 0.25 +
      arbBalance * 0.15 +
      aeroBalance * 0.1 +
      vehicleHandlingScore * 0.25
  );

  const accelerationBase = clamp(
    gearScore * 0.4 +
      vehicleAccelerationScore * 0.4 +
      vehicleSpeedScore * 0.1 +
      (100 - tune.aeroRear * 0.04) * 0.1
  );

  return Array.from({ length: 16 }, (_, i) => {
    const speed = i * 20;

    return {
      speed,

      cornering: Math.round(
        clamp(
          gripBase -
            speed * 0.025 +
            Math.sin(speed / 60) * 2
        )
      ),

      stability: Math.round(
        clamp(
          stabilityBase +
            speed * 0.015 -
            speed * (100 - vehicleBrakingScore) * 0.0002
        )
      ),

      acceleration: Math.round(
        clamp(
          accelerationBase - speed * 0.08
        )
      ),
    };
  });
}, [tune, selectedCar]);

  const handleRequestAi = () => {
    setLoadingAi(true);
    setAiReport(null);

setTimeout(() => {
  const carInfo = selectedCar
    ? `${selectedCar.year ?? ''} ${selectedCar.manufacturer} ${selectedCar.model}`
    : '차량 미선택';

  setAiReport(
    `선택 차량: ${carInfo}

PI 등급: ${selectedCar
      ? `${selectedCar.piClass} ${selectedCar.piRating}`
      : '정보 없음'}

차량 제원:
- 출력: ${selectedCar?.power ?? '-'} BHP
- 토크: ${selectedCar?.torque ?? '-'} Nm
- 무게: ${selectedCar?.weight ?? '-'} kg

현재 ${piClass} 목표 등급의 ${style === 'drift' ? '드리프트' : style === 'grip' ? '그립 레이스' : '랠리'} 세팅입니다.

튜닝 설정:
- 앞 타이어: ${tune.tireFront} bar
- 뒤 타이어: ${tune.tireRear} bar
- 최종 감속비: ${tune.finalDrive}
- 앞 안티롤 바: ${tune.arbFront}
- 뒤 안티롤 바: ${tune.arbRear}

차량의 기본 제원과 현재 튜닝 설정을 함께 고려한 분석이 필요합니다. 현재 그래프는 참고용 휴리스틱 성능 지수이며 실제 게임 물리 엔진의 측정 결과는 아닙니다.`
  );

  setLoadingAi(false);
}, 1000);  };

  const resetTune = () => {
    setTune(initialTune);
    setAiReport(null);
  };

  useEffect(() => {
  const loadCars = async () => {
    try {
      setLoadingCars(true);
      setCarError(null);

      const response = await fetch('/cars.jsonl');

      if (!response.ok) {
        throw new Error('차량 데이터를 불러오지 못했습니다.');
      }

      const text = await response.text();

      const loadedCars = text
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => convertCarData(JSON.parse(line)));

      setCars(loadedCars);
    } catch (error) {
      console.error('차량 DB 로딩 오류:', error);
      setCarError('차량 데이터를 불러오는 중 오류가 발생했습니다.');
    } finally {
      setLoadingCars(false);
    }
  };

  loadCars();
}, []);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* 페이지 제목 */}
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">
              ⚡ 튜닝 위저드
            </h1>
            <p className="text-xs text-zinc-500 mt-2">
              차량의 세팅값을 조절하고 예상 주행 성능을 확인하세요.
            </p>
          </div>

          <button
            onClick={resetTune}
            className="px-4 py-2 text-xs border border-zinc-700 rounded-lg hover:bg-zinc-800 transition"
          >
            설정 초기화
          </button>
        </div>


{/* 차량 검색 및 선택 */}
<section className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-4">
  <div>
    <h2 className="text-sm font-semibold text-orange-400">
      차량 선택
    </h2>
    <p className="text-xs text-zinc-500 mt-1">
      튜닝할 차량을 검색하고 선택해 주세요.
    </p>
  </div>

  {/* 검색창 */}
  <div className="relative">
    <input
      type="text"
      value={carSearch}
      onChange={(e) => {
        setCarSearch(e.target.value);
        setShowCarResults(true);
      }}
      onFocus={() => setShowCarResults(true)}
      placeholder="제조사 또는 차량 모델 검색..."
      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-3 text-sm outline-none focus:border-orange-500"
    />

    {showCarResults && (
      <div className="absolute z-20 top-full left-0 right-0 mt-2 bg-zinc-950 border border-zinc-700 rounded-xl max-h-72 overflow-y-auto shadow-xl">
        {loadingCars ? (
          <p className="p-4 text-xs text-zinc-500">
            차량 목록 불러오는 중...
          </p>
        ) : carError ? (
          <p className="p-4 text-xs text-red-400">
            {carError}
          </p>
        ) : filteredCars.length === 0 ? (
          <p className="p-4 text-xs text-zinc-500">
            검색 결과가 없습니다.
          </p>
        ) : (
          filteredCars.map((car) => (
            <button
              key={car.id}
              type="button"
              onClick={() => {
                setSelectedCar(car);
                setCarSearch(
                  `${car.manufacturer} ${car.model}`
                );
                setShowCarResults(false);
                setAiReport(null);
              }}
              className="w-full flex justify-between items-center gap-3 p-3 text-left hover:bg-zinc-800 transition border-b border-zinc-800 last:border-0"
            >
              <div>
                <p className="text-sm font-medium text-zinc-200">
                  {car.year ? `${car.year} ` : ''}
                  {car.manufacturer} {car.model}
                </p>
                <p className="text-[11px] text-zinc-500 mt-1">
                  {car.piClass} {car.piRating}
                </p>
              </div>

              <span className="text-[10px] text-orange-400">
                선택
              </span>
            </button>
          ))
        )}
      </div>
    )}
  </div>

          {/* 선택 차량 정보 */}
          {selectedCar ? (
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-[180px_1fr]">
                {selectedCar.imageUrl && (
                  <div className="relative h-36 md:h-full bg-zinc-900">
                    <Image
                      src={selectedCar.imageUrl}
                      alt={`${selectedCar.manufacturer} ${selectedCar.model}`}
                      fill
                      sizes="(max-width: 768px) 100vw, 180px"
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                )}

                <div className="p-4 space-y-3">
                  <div className="flex justify-between items-start gap-3">
                    <div>
                      <p className="text-[10px] text-zinc-500">
                        SELECTED VEHICLE
                      </p>
                      <h3 className="text-base font-bold mt-1">
                        {selectedCar.manufacturer} {selectedCar.model}
                      </h3>
                      <p className="text-xs text-zinc-500 mt-1">
                        {selectedCar.year ?? '연식 정보 없음'}년식
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] text-zinc-500">구동 방식</p>
                      <p className="text-sm font-bold">
                        {selectedCar.driveType}
                      </p>
                    </div>

                    <span className="px-3 py-1 bg-orange-500/10 text-orange-400 rounded-lg text-xs font-bold">
                      {selectedCar.piClass} {selectedCar.piRating}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <p className="text-[10px] text-zinc-500">최대 출력</p>
                      <p className="text-sm font-bold">
                        {selectedCar.power?.toLocaleString() ?? '-'} BHP
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] text-zinc-500">최대 토크</p>
                      <p className="text-sm font-bold">
                        {selectedCar.torque?.toLocaleString() ?? '-'} Nm
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] text-zinc-500">차량 무게</p>
                      <p className="text-sm font-bold">
                        {selectedCar.weight?.toLocaleString() ?? '-'} kg
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] text-zinc-500">속도</p>
                      <p className="text-sm font-bold">
                        {selectedCar.speed ?? '-'} / 10
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] text-zinc-500">핸들링</p>
                      <p className="text-sm font-bold">
                        {selectedCar.handling ?? '-'} / 10
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] text-zinc-500">가속</p>
                      <p className="text-sm font-bold">
                        {selectedCar.acceleration ?? '-'} / 10
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCar(null);
                      setCarSearch('');
                      setAiReport(null);
                    }}
                    className="text-[11px] text-zinc-500 hover:text-red-400 transition"
                  >
                    차량 선택 해제
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-zinc-950 border border-dashed border-zinc-700 rounded-xl p-6 text-center">
              <p className="text-sm text-zinc-400">
                아직 선택된 차량이 없습니다.
              </p>
              <p className="text-xs text-zinc-600 mt-1">
                차량을 선택하면 해당 차량의 제원이 성능 예측에 반영됩니다.
              </p>
            </div>
          )}
        </section>


        {/* 주행 조건 */}
        <section className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-4">
          <h2 className="text-sm font-semibold text-orange-400">
            주행 조건 설정
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-2">
                주행 스타일
              </label>
              <select
                value={style}
                onChange={(e) => {
                  setStyle(e.target.value as Style);
                  setAiReport(null);
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm"
              >
                <option value="grip">그립 레이스 (Grip)</option>
                <option value="drift">드리프트 (Drift)</option>
                <option value="rally">랠리 / 오프로드 (Rally)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-2">
                목표 PI 등급
              </label>
              <select
                value={piClass}
                onChange={(e) => setPiClass(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm"
              >
                <option value="S1">S1 (900)</option>
                <option value="A">A (800)</option>
                <option value="S2">S2 (998)</option>
                <option value="B">B (700)</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={applyRecommendedTune}
            className="w-full py-3 bg-orange-500 hover:bg-orange-400 text-white text-sm font-semibold rounded-xl transition"
          >
            ✨ 튜닝값 추천하기
          </button>
        </section>

        {/* 튜닝 수치 조절 */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">
              🔧 튜닝 설정
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              숫자를 직접 입력하거나 슬라이더를 움직여 조절할 수 있습니다.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {tuneSections.map((section) => (
              <div
                key={section.title}
                className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-5"
              >
                <div>
                  <h3 className="text-sm font-bold text-emerald-400">
                    {section.title}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1">
                    {section.description}
                  </p>
                </div>

                <div className="space-y-5">
                  {section.items.map((item) => (
                    <div key={item.key} className="space-y-2">
                      <div className="flex justify-between items-center gap-3">
                        <label className="text-xs text-zinc-300">
                          {item.label}
                        </label>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={item.min}
                            max={item.max}
                            step={item.step}
                            value={tune[item.key]}
                            onChange={(e) => {
                              const value = Number(e.target.value);
                              if (Number.isFinite(value)) {
                                updateTune(item.key, Math.max(item.min, Math.min(item.max, value)));
                              }
                            }}
                            className="w-20 bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-right text-xs font-mono text-orange-400 outline-none focus:border-orange-500"
                          />
                          <span className="text-xs text-zinc-500 w-12">
                            {item.unit}
                          </span>
                        </div>
                      </div>

                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        value={tune[item.key]}
                        onChange={(e) =>
                          updateTune(item.key, Number(e.target.value))
                        }
                        className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-orange-500 bg-zinc-700"
                      />

                      <div className="flex justify-between text-[10px] text-zinc-600">
                        <span>{item.min}</span>
                        <span>{item.max}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 성능 예측 그래프 */}
        <section className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-5">
          <div>
            <h2 className="text-lg font-bold text-cyan-400">
              📈 예상 주행 성능 분석
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              튜닝값 변경에 따라 실시간으로 갱신되는 참고용 성능 지수입니다.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4">
              <p className="text-xs text-zinc-500">저속 코너링</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">
                {performanceData[2].cornering}
                <span className="text-xs text-zinc-500 ml-1">/ 100</span>
              </p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4">
              <p className="text-xs text-zinc-500">고속 안정성</p>
              <p className="text-2xl font-bold text-cyan-400 mt-1">
                {performanceData[12].stability}
                <span className="text-xs text-zinc-500 ml-1">/ 100</span>
              </p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4">
              <p className="text-xs text-zinc-500">저속 가속 응답</p>
              <p className="text-2xl font-bold text-orange-400 mt-1">
                {performanceData[0].acceleration}
                <span className="text-xs text-zinc-500 ml-1">/ 100</span>
              </p>
            </div>
          </div>

          <div className="w-full h-[350px] bg-zinc-950 rounded-xl p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={performanceData}
                margin={{ top: 15, right: 20, left: 0, bottom: 10 }}
              >
                <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />

                <XAxis
                  dataKey="speed"
                  stroke="#71717a"
                  tick={{ fontSize: 11 }}
                  label={{
                    value: '속도 (km/h)',
                    position: 'insideBottom',
                    offset: -5,
                    fill: '#a1a1aa',
                    fontSize: 11,
                  }}
                />

                <YAxis
                  domain={[0, 100]}
                  stroke="#71717a"
                  tick={{ fontSize: 11 }}
                />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    border: '1px solid #3f3f46',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(value) => `${value} km/h`}
                />

                <Legend
                  wrapperStyle={{ fontSize: '12px' }}
                />

                <Line
                  type="monotone"
                  dataKey="cornering"
                  name="코너링 지수"
                  stroke="#34d399"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />

                <Line
                  type="monotone"
                  dataKey="stability"
                  name="주행 안정성"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />

                <Line
                  type="monotone"
                  dataKey="acceleration"
                  name="가속 응답"
                  stroke="#fb923c"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <p className="text-[11px] text-zinc-600 leading-relaxed">
            ※ 현재 그래프는 튜닝 변수에 따른 변화를 확인하기 위한
            임시 휴리스틱 모델입니다. 실제 포르자 호라이즌의 차량 물리
            엔진이나 측정 데이터를 기반으로 한 성능 예측은 아닙니다.
          </p>
        </section>

        {/* AI 분석 */}
        <section className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="text-sm font-semibold text-cyan-400">
                🤖 AI 레이싱 엔지니어
              </h2>
              <p className="text-xs text-zinc-500 mt-1">
                현재 튜닝 설정을 기반으로 분석을 요청합니다.
              </p>
            </div>

            <button
              onClick={handleRequestAi}
              disabled={loadingAi}
              className="px-4 py-2 text-xs bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white rounded-lg transition"
            >
              {loadingAi ? '분석 중...' : 'AI 해설 요청하기'}
            </button>
          </div>

          <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 text-sm text-zinc-300 min-h-24">
            {loadingAi ? (
              <p className="text-zinc-500 animate-pulse">
                튜닝 설정 분석 중...
              </p>
            ) : aiReport ? (
              <p className="leading-relaxed">{aiReport}</p>
            ) : (
              <p className="text-zinc-500">
                튜닝값을 조절한 후 AI 해설을 요청해 보세요.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
