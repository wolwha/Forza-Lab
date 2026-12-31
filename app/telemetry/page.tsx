"use client";

import TelemetryGraph from "@/components/Graph";
import Header from "@/components/Header";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  findSpecGroup,
  getCarSlug,
  getSpecValue,
  type RawCarData,
} from "@/lib/car-utils";

// ==========================================
// 1. 타입 정의
// ==========================================

interface WheelTelemetry {
  corner: "FL" | "FR" | "RL" | "RR";
  load: number;
  temp: number;
}

interface ForzaTelemetryPacket {
  isRaceOn: boolean;
  timestamp: number;
  speed: number;
  power: number;
  torque: number;
  rpm: number;
  maxRpm: number;
  gear: number;
  boost: number;
  accel: number;
  brake: number;
  steer: number;
  lateralG: number;
  longitudinalG: number;
  wheels: WheelTelemetry[];
  tuningPurpose?: string;
  category?: string;
}

interface CrashLogItem {
  id: number;
  timeString: string;
  totalG: number;
  speed: number;
}

type TuningCategory =
  | "auto"
  | "time_attack"
  | "grip"
  | "top_speed"
  | "drag"
  | "drift"
  | "dirt_racing"
  | "rally"
  | "cross_country";

interface PurposeGuide {
  title: string;
  track: string;
  tip: string;
  isOffroad: boolean;
  priorities: string[];
  aiInstruction: string;
}

interface TelemetrySample {
  recordedAt: number;
  elapsedMs: number;
  category: string;
  tuningPurpose: string;
  packet: ForzaTelemetryPacket;
}

interface TelemetryGraphData {
  elapsed: number;
  speed: number;
  rpm: number;
  lateralG: number;
  longitudinalG: number;
}

interface WheelSessionStats {
  avgLoad: number;
  maxLoad: number;
  avgTemp: number;
  maxTemp: number;
}

interface TuningSessionReport {
  metadata: {
    version: number;
    carId: string | null;
    startedAt: string;
    endedAt: string;
    durationMs: number;
    categories: string[];
    selectedPurpose: string;
    purposeTitle: string;
    sampleIntervalMs: number;
  };

  tuningObjective: {
    category: string;
    title: string;
    priorities: string[];
    aiInstruction: string;
  };

  summary: {
    sampleCount: number;
    speed: { average: number; max: number };
    rpm: { average: number; max: number };
    power: { average: number; max: number };
    torque: { average: number; max: number };
    lateralG: { average: number; max: number };
    longitudinalG: { average: number; max: number };
    totalG: { max: number };
    accelInput: { average: number; max: number };
    brakeInput: { average: number; max: number };
    steerInput: { average: number; max: number };
    loadBalance: {
      front: number;
      rear: number;
      left: number;
      right: number;
    };
    wheels: Record<"FL" | "FR" | "RL" | "RR", WheelSessionStats>;
  };

  samples: TelemetrySample[];
}

// ==========================================
// 2. 초기 텔레메트리 데이터
// ==========================================

const INITIAL_PACKET: ForzaTelemetryPacket = {
  isRaceOn: false,
  timestamp: Date.now(),
  speed: 0,
  power: 0,
  torque: 0,
  rpm: 0,
  maxRpm: 8000,
  gear: 1,
  boost: 0,
  accel: 0,
  brake: 0,
  steer: 0,
  lateralG: 0,
  longitudinalG: 0,
  wheels: [
    { corner: "FL", load: 120, temp: 85 },
    { corner: "FR", load: 125, temp: 88 },
    { corner: "RL", load: 180, temp: 95 },
    { corner: "RR", load: 185, temp: 98 },
  ],
};

// ==========================================
// 3. 튜닝 목적별 분석 가이드
// ==========================================

const PURPOSE_GUIDES: Record<TuningCategory, PurposeGuide> = {
  auto: {
    title: "AI 자동 분석 모드",
    track: "자유 주행 코스",
    tip: "전반적인 주행 패턴을 분석하여 맞춤형 세팅을 도출합니다.",
    isOffroad: false,
    priorities: [
      "전반적인 주행 안정성",
      "가속 및 제동 밸런스",
      "코너링 성능",
      "타이어 접지력",
    ],
    aiInstruction:
      "특정 주행 목적에 치우치지 않고 차량의 전반적인 밸런스를 최적화하세요.",
  },

  time_attack: {
    title: "로드 레이스 / 타임어택",
    track: "고속도로 서킷, 전자상가 서킷",
    tip: "연속 코너링과 제동 안정성을 중점적으로 테스트하세요.",
    isOffroad: false,
    priorities: [
      "코너 진입 안정성",
      "고속 코너링 그립",
      "제동 성능",
      "코너 탈출 가속",
    ],
    aiInstruction:
      "랩타임 단축을 목표로 코너링 그립과 제동 안정성을 우선 최적화하세요. 직선 속도만 높이기보다 코너 진입과 탈출의 밸런스를 고려하세요.",
  },

  grip: {
    title: "로드 레이스 / 그립",
    track: "고속도로 서킷, 전자상가 서킷",
    tip: "연속 코너링 시 프론트 그립과 하중 이동을 확인하세요.",
    isOffroad: false,
    priorities: [
      "프론트 및 리어 접지력",
      "코너링 하중 이동",
      "언더스티어 억제",
      "차량 안정성",
    ],
    aiInstruction:
      "최대한 높은 코너링 그립과 예측 가능한 차량 거동을 목표로 튜닝하세요. 언더스티어와 오버스티어의 발생 패턴을 분석하세요.",
  },

  top_speed: {
    title: "최고속 세팅",
    track: "고속도로 스트레이트",
    tip: "최고속 도달 시간과 고속 주행 안정성을 확인하세요.",
    isOffroad: false,
    priorities: [
      "최고속도",
      "기어비 최적화",
      "고속 안정성",
      "공기 저항 최소화",
    ],
    aiInstruction:
      "최고속도 향상을 목표로 기어비와 에어로 세팅을 최적화하세요. 고속 영역에서의 안정성도 유지해야 합니다.",
  },

  drag: {
    title: "드래그 레이스",
    track: "Horizon 페스티벌 드래그 직선 코스, 이토 비행장 드래그 직선 코스",
    tip: "출발 가속, 휠스핀, 변속 시점과 직선 가속을 확인하세요.",
    isOffroad: false,
    priorities: [
      "출발 가속력",
      "휠스핀 억제",
      "기어비 및 변속",
      "직선 가속 성능",
    ],
    aiInstruction:
      "정지 상태에서의 출발 가속과 직선 가속 성능을 최우선으로 튜닝하세요. 구동륜의 휠스핀과 기어별 가속 효율을 고려하세요.",
  },

  drift: {
    title: "드리프트 / 슬라이드",
    track: "시마노야마 서킷, 하코네 나나마가리",
    tip: "진입 시 슬라이드 유도와 탈출 시 카운터스티어를 확인하세요.",
    isOffroad: false,
    priorities: [
      "오버스티어 유도",
      "조향 응답성",
      "후륜 슬립 제어",
      "드리프트 유지 안정성",
    ],
    aiInstruction:
      "지속적이고 제어 가능한 드리프트를 목표로 튜닝하세요. 후륜 슬립 유지, 조향 응답성, 디퍼렌셜 잠금과 타이어 세팅을 고려하세요.",
  },

  dirt_racing: {
    title: "비포장 / 랠리",
    track: "대나무숲 스크램블, 폭포 트레일",
    tip: "자갈길 접지력과 서스펜션 트랙션을 확인하세요.",
    isOffroad: true,
    priorities: [
      "비포장 노면 접지력",
      "서스펜션 충격 흡수",
      "가속 트랙션",
      "차량 자세 안정성",
    ],
    aiInstruction:
      "비포장 노면에서의 접지력과 트랙션을 우선하세요. 노면 충격 흡수와 서스펜션의 움직임을 고려하여 튜닝하세요.",
  },

  rally: {
    title: "랠리 세팅",
    track: "켈리 배스 흙길 스프린트",
    tip: "노면 변화에 대한 접지력과 코너링 안정성을 확인하세요.",
    isOffroad: true,
    priorities: [
      "노면 추종성",
      "코너링 안정성",
      "서스펜션 복원력",
      "가속 트랙션",
    ],
    aiInstruction:
      "변화가 심한 노면에서도 안정적인 접지력을 유지하도록 튜닝하세요. 서스펜션과 타이어, 디퍼렌셜의 밸런스를 고려하세요.",
  },

  cross_country: {
    title: "크로스컨트리",
    track: "에도가와 크로스컨트리 서킷, 타테야마 알파인 크로스컨트리",
    tip: "점프 착지와 서스펜션 바텀아웃을 확인하세요.",
    isOffroad: true,
    priorities: [
      "점프 착지 안정성",
      "서스펜션 충격 흡수",
      "높은 지상고",
      "오프로드 트랙션",
    ],
    aiInstruction:
      "점프 착지와 거친 지형 주행을 고려하여 서스펜션과 지상고를 최적화하세요. 착지 시 차량 자세 안정성을 우선하세요.",
  },
};

// ==========================================
// 4. 세션 분석 함수
// ==========================================

const SAMPLE_INTERVAL_MS = 200;
const MAX_SAMPLES = 6000;
const CRASH_THRESHOLD = 3.5;
const CRASH_COOLDOWN_MS = 1000;

function isTuningCategory(value: unknown): value is TuningCategory {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(PURPOSE_GUIDES, value)
  );
}

function getAverage(values: number[]): number {
  if (values.length === 0) return 0;

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function getMax(values: number[]): number {
  if (values.length === 0) return 0;

  return Math.max(...values);
}

function getMaxAbs(values: number[]): number {
  if (values.length === 0) return 0;

  return Math.max(...values.map(Math.abs));
}

function createSessionReport(
  samples: TelemetrySample[],
  startedAt: number,
  endedAt: number,
  carId: string | null,
  selectedPurpose: TuningCategory,
): TuningSessionReport {
  const packets = samples.map((sample) => sample.packet);

  const speeds = packets.map((p) => Number(p.speed) || 0);
  const rpms = packets.map((p) => Number(p.rpm) || 0);
  const powers = packets.map((p) => Number(p.power) || 0);
  const torques = packets.map((p) => Number(p.torque) || 0);

  const lateralGs = packets.map((p) => Number(p.lateralG) || 0);
  const longitudinalGs = packets.map((p) => Number(p.longitudinalG) || 0);

  const totalGs = packets.map((p) =>
    Math.sqrt(
      Math.pow(Number(p.lateralG) || 0, 2) +
        Math.pow(Number(p.longitudinalG) || 0, 2),
    ),
  );

  const accelInputs = packets.map((p) => Number(p.accel) || 0);
  const brakeInputs = packets.map((p) => Number(p.brake) || 0);
  const steerInputs = packets.map((p) => Number(p.steer) || 0);

  const frontRatios: number[] = [];
  const rearRatios: number[] = [];
  const leftRatios: number[] = [];
  const rightRatios: number[] = [];

  packets.forEach((packet) => {
    const wheels = packet.wheels || [];

    const fl = Number(wheels.find((w) => w.corner === "FL")?.load) || 0;
    const fr = Number(wheels.find((w) => w.corner === "FR")?.load) || 0;
    const rl = Number(wheels.find((w) => w.corner === "RL")?.load) || 0;
    const rr = Number(wheels.find((w) => w.corner === "RR")?.load) || 0;

    const front = fl + fr;
    const rear = rl + rr;
    const left = fl + rl;
    const right = fr + rr;
    const total = front + rear;

    if (total > 0) {
      frontRatios.push((front / total) * 100);
      rearRatios.push((rear / total) * 100);
      leftRatios.push((left / total) * 100);
      rightRatios.push((right / total) * 100);
    }
  });

  const corners = ["FL", "FR", "RL", "RR"] as const;

  const wheelStats = Object.fromEntries(
    corners.map((corner) => {
      const wheelValues = packets
        .flatMap((p) => p.wheels || [])
        .filter((w) => w.corner === corner);

      const loads = wheelValues.map((w) => Number(w.load) || 0);
      const temps = wheelValues.map((w) => Number(w.temp) || 0);

      return [
        corner,
        {
          avgLoad: getAverage(loads),
          maxLoad: getMax(loads),
          avgTemp: getAverage(temps),
          maxTemp: getMax(temps),
        },
      ];
    }),
  ) as TuningSessionReport["summary"]["wheels"];

  const guide = PURPOSE_GUIDES[selectedPurpose];

  return {
    metadata: {
      version: 1,
      carId,
      startedAt: new Date(startedAt).toISOString(),
      endedAt: new Date(endedAt).toISOString(),
      durationMs: endedAt - startedAt,
      categories: [...new Set(samples.map((s) => s.category))],
      selectedPurpose,
      purposeTitle: guide.title,
      sampleIntervalMs: SAMPLE_INTERVAL_MS,
    },

    tuningObjective: {
      category: selectedPurpose,
      title: guide.title,
      priorities: guide.priorities,
      aiInstruction: guide.aiInstruction,
    },

    summary: {
      sampleCount: samples.length,

      speed: {
        average: getAverage(speeds),
        max: getMax(speeds),
      },

      rpm: {
        average: getAverage(rpms),
        max: getMax(rpms),
      },

      power: {
        average: getAverage(powers),
        max: getMax(powers),
      },

      torque: {
        average: getAverage(torques),
        max: getMax(torques),
      },

      lateralG: {
        average: getAverage(lateralGs.map(Math.abs)),
        max: getMaxAbs(lateralGs),
      },

      longitudinalG: {
        average: getAverage(longitudinalGs.map(Math.abs)),
        max: getMaxAbs(longitudinalGs),
      },

      totalG: {
        max: getMax(totalGs),
      },

      accelInput: {
        average: getAverage(accelInputs),
        max: getMax(accelInputs),
      },

      brakeInput: {
        average: getAverage(brakeInputs),
        max: getMax(brakeInputs),
      },

      steerInput: {
        average: getAverage(steerInputs.map(Math.abs)),
        max: getMaxAbs(steerInputs),
      },

      loadBalance: {
        front: getAverage(frontRatios),
        rear: getAverage(rearRatios),
        left: getAverage(leftRatios),
        right: getAverage(rightRatios),
      },

      wheels: wheelStats,
    },

    samples,
  };
}

// ==========================================
// 5. 메인 페이지
// ==========================================

export default function TelemetryDashboardPage() {
  const [graphData, setGraphData] = useState<TelemetryGraphData[]>([]);

  const graphStartTimeRef = useRef<number>(0);
  const lastGraphUpdateRef = useRef<number>(0);
  const isGraphStartedRef = useRef<boolean>(false);

  const GRAPH_INTERVAL_MS = 100;
  const MAX_GRAPH_POINTS = 100;
  const [packet, setPacket] = useState<ForzaTelemetryPacket>(INITIAL_PACKET);

  // 최신 텔레메트리 패킷을 보관
  const packetRef = useRef<ForzaTelemetryPacket>(INITIAL_PACKET);

  const [isConnected, setIsConnected] = useState(false);

  // Python 프로그램에서 전달받은 튜닝 유형
  const [activeCategory, setActiveCategory] = useState<TuningCategory | null>(
    null,
  );

  const currentCategoryRef = useRef<TuningCategory | null>(null);

  // 기록 시작 시점에 고정할 튜닝 유형
  const recordingPurposeRef = useRef<TuningCategory | null>(null);

  // 웹소켓 참조
  const wsRef = useRef<WebSocket | null>(null);

  const [connectionStatus, setConnectionStatus] = useState<
    "connecting" | "connected" | "disconnected"
  >("connecting");

  // 기록 상태
  const [isRecording, setIsRecording] = useState(false);
  const [recordedSampleCount, setRecordedSampleCount] = useState(0);
  const [sessionReport, setSessionReport] =
    useState<TuningSessionReport | null>(null);

  const samplesRef = useRef<TelemetrySample[]>([]);
  const recordingRef = useRef(false);
  const recordingStartedAtRef = useRef(0);
  const lastSampleAtRef = useRef(0);

  // 충돌 감지 관련 참조
  const lastCrashAtRef = useRef(0);
  const crashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 충돌 로그
  const [crashState, setCrashState] = useState({
    isCrashed: false,
    lastCrashG: 0,
    logs: [] as CrashLogItem[],
  });

  // 주행 중 실시간 최고 기록
  const [tuningMetrics, setTuningMetrics] = useState({
    maxLateralG: 0,
    maxSpeedKmH: 0,
    frontRearLoadRatio: "50 : 50",
  });

  const guideInfo = activeCategory ? PURPOSE_GUIDES[activeCategory] : null;

  interface TelemetryCarItem {
    carId: string;
    slug: string;
    imageUrl: string | null;
    manufacturerLogoUrl: string | null;
    manufacturer: string;
    year: string;
    model: string;
    label: string;
  }

  const [carList, setCarList] = useState<TelemetryCarItem[]>([]);
  const [selectedCar, setSelectedCar] = useState<TelemetryCarItem | null>(null);
  const [loadedImageUrl, setLoadedImageUrl] = useState<string | null>(null);
  const isCarImageLoaded =
    Boolean(selectedCar?.imageUrl) && loadedImageUrl === selectedCar?.imageUrl;
  const [isCarDropdownOpen, setIsCarDropdownOpen] = useState(false);
  const [carSearchQuery, setCarSearchQuery] = useState("");
  const carDropdownRef = useRef<HTMLDivElement | null>(null);

  const filteredCars = useMemo(() => {
    const query = carSearchQuery.trim().toLowerCase();
    if (!query) return carList;
    return carList.filter((car) => car.label.toLowerCase().includes(query));
  }, [carList, carSearchQuery]);

  const telemetryStatus: "disconnected" | "connected" | "recording" = isRecording
    ? "recording"
    : connectionStatus === "connected"
      ? "connected"
      : "disconnected";

  useEffect(() => {
    let cancelled = false;

    async function loadCars() {
      try {
        const response = await fetch("/cars.jsonl");
        if (!response.ok) return;

        const text = await response.text();
        const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");

        const parsedCars: TelemetryCarItem[] = lines.map((line) => {
          const raw = JSON.parse(line) as RawCarData;
          const identity = findSpecGroup(raw.specifications, "Identity");
          const manufacturer = getSpecValue(identity, "Make");
          const year = getSpecValue(identity, "Year");
          const model = getSpecValue(identity, "Model");
          return {
            carId: raw.source_url,
            slug: getCarSlug(raw),
            imageUrl: raw.image_url || null,
            manufacturerLogoUrl: raw.manufacturer_logo_url || null,
            manufacturer,
            year,
            model,
            label: `${manufacturer} ${year} ${model}`,
          };
        });

        if (cancelled) return;

        setCarList(parsedCars);

        const queryCarId = new URLSearchParams(window.location.search).get(
          "car_id",
        );
        let savedCarId: string | null = null;
        try {
          savedCarId = localStorage.getItem("forza_telemetry_selected_car_id");
        } catch {
          savedCarId = null;
        }
        const targetCarId = queryCarId || savedCarId;
        if (targetCarId) {
          const matched = parsedCars.find(
            (car) => car.carId === targetCarId || car.slug === targetCarId,
          );
          if (matched) {
            setSelectedCar(matched);
            if (queryCarId) {
              try {
                localStorage.setItem(
                  "forza_telemetry_selected_car_id",
                  matched.carId,
                );
              } catch {
                // localStorage 저장 실패 무시
              }
            }
          }
        }
      } catch (error) {
        console.error("[Telemetry] 차량 정보 로드 실패:", error);
      }
    }

    loadCars();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isCarDropdownOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        carDropdownRef.current &&
        !carDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCarDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isCarDropdownOpen]);

  // ========================================
  // 6. 주행 기록 시작
  // ========================================

  const startRecording = () => {
    graphStartTimeRef.current = Date.now();
    lastGraphUpdateRef.current = 0;
    setGraphData([]);
    if (!isConnected) {
      alert("웹소켓 연결 후 기록을 시작해 주세요.");
      return;
    }

    const selectedPurpose = currentCategoryRef.current;

    if (!selectedPurpose) {
      alert("텔레메트리 프로그램에서 튜닝 유형을 먼저 선택해 주세요.");
      return;
    }

    // 기록 시작 시점의 튜닝 유형을 고정
    recordingPurposeRef.current = selectedPurpose;

    samplesRef.current = [];

    const now = Date.now();

    recordingStartedAtRef.current = now;
    lastSampleAtRef.current = 0;

    recordingRef.current = true;

    setIsRecording(true);
    setRecordedSampleCount(0);
    setSessionReport(null);

    setTuningMetrics({
      maxLateralG: 0,
      maxSpeedKmH: 0,
      frontRearLoadRatio: "50 : 50",
    });
  };

  // ========================================
  // 7. 주행 기록 종료 및 분석
  // ========================================

  const stopRecording = () => {
    if (!recordingRef.current) return;

    recordingRef.current = false;
    setIsRecording(false);

    const endedAt = Date.now();
    const startedAt = recordingStartedAtRef.current;

    if (samplesRef.current.length === 0) {
      recordingPurposeRef.current = null;
      alert("저장된 주행 데이터가 없습니다.");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const carId = params.get("car_id");

    const selectedPurpose = recordingPurposeRef.current;

    if (!selectedPurpose) {
      alert("기록에 적용할 튜닝 유형을 확인할 수 없습니다.");
      return;
    }

    const report = createSessionReport(
      samplesRef.current,
      startedAt,
      endedAt,
      carId,
      selectedPurpose,
    );

    setSessionReport(report);

    try {
      sessionStorage.setItem("forza_tuning_session", JSON.stringify(report));
    } catch (error) {
      console.error("세션 데이터 저장 실패:", error);
      alert("세션 데이터 저장에 실패했습니다. JSON으로 내보내 주세요.");
    }

    recordingPurposeRef.current = null;
  };

  // ========================================
  // 8. JSON 내보내기
  // ========================================

  const exportSession = () => {
    if (!sessionReport) return;

    const blob = new Blob([JSON.stringify(sessionReport, null, 2)], {
      type: "application/json",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = "forza-telemetry-session.json";
    a.click();

    URL.revokeObjectURL(url);
  };

  // ========================================
  // 9. 웹소켓 연결 및 텔레메트리 수신
  // ========================================

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let isUnmounted = false;

    const connectWebSocket = () => {
      if (isUnmounted) return;

      setConnectionStatus("connecting");

      try {
        ws = new WebSocket("ws://localhost:8080");
        wsRef.current = ws;

        ws.onopen = () => {
          if (isUnmounted) return;

          setIsConnected(true);
          setConnectionStatus("connected");

          console.info("[Telemetry] 연결되었습니다.");
        };

        ws.onmessage = (event) => {
          if (isUnmounted) return;

          try {
            const data = JSON.parse(event.data);

            // ----------------------------------
            // 1) 튜닝 유형 수신
            // ----------------------------------

            const config = data.config ?? data.payload ?? data;

            const incomingCategory = config.tuningPurpose ?? config.category;

            if (isTuningCategory(incomingCategory) && !recordingRef.current) {
              currentCategoryRef.current = incomingCategory;
              setActiveCategory(incomingCategory);
            }

            // 설정 메시지는 텔레메트리 패킷으로 처리하지 않음
            if (data.type === "SESSION_CONFIG") {
              return;
            }

            // ----------------------------------
            // 2) 텔레메트리 패킷 추출
            // ----------------------------------

            const telemetry = data.telemetry ?? data.packet ?? data;

            if (typeof telemetry !== "object" || telemetry === null) {
              return;
            }

            // ----------------------------------
            // 3) 텔레메트리 데이터 갱신
            // ----------------------------------

            const previousPacket = packetRef.current;

            const nextPacket: ForzaTelemetryPacket = {
              ...previousPacket,
              ...telemetry,
              wheels: Array.isArray(telemetry.wheels)
                ? telemetry.wheels
                : previousPacket.wheels,
            };

            // Ref와 State 동기화
            packetRef.current = nextPacket;
            setPacket(nextPacket);

            // ----------------------------------
            // 4) 실시간 그래프 데이터 갱신
            // ----------------------------------

            const current = Date.now();

            // 최초 텔레메트리 수신 시 그래프 시작
            if (!isGraphStartedRef.current) {
              graphStartTimeRef.current = current;
              lastGraphUpdateRef.current = 0;
              isGraphStartedRef.current = true;
            }

            // 100ms 간격으로 그래프 데이터 기록
            if (current - lastGraphUpdateRef.current >= GRAPH_INTERVAL_MS) {
              const elapsed = (current - graphStartTimeRef.current) / 1000;

              const graphPoint: TelemetryGraphData = {
                elapsed: Number(elapsed.toFixed(1)),
                speed: Number(nextPacket.speed) || 0,
                rpm: Number(nextPacket.rpm) || 0,
                lateralG: Number(nextPacket.lateralG) || 0,
                longitudinalG: Number(nextPacket.longitudinalG) || 0,
              };

              setGraphData((prev) => {
                const updated = [...prev, graphPoint];

                return updated.slice(-MAX_GRAPH_POINTS);
              });

              lastGraphUpdateRef.current = current;
            }

            // ----------------------------------
            // 5) 충돌 감지
            // ----------------------------------

            const currentCategory = currentCategoryRef.current;

            const isOffroadMode = currentCategory
              ? PURPOSE_GUIDES[currentCategory].isOffroad
              : false;

            const lateralG = Number(nextPacket.lateralG) || 0;
            const longitudinalG = Number(nextPacket.longitudinalG) || 0;

            const totalG = Math.sqrt(
              lateralG * lateralG + longitudinalG * longitudinalG,
            );

            const now = Date.now();

            if (
              !isOffroadMode &&
              nextPacket.isRaceOn &&
              totalG >= CRASH_THRESHOLD &&
              now - lastCrashAtRef.current >= CRASH_COOLDOWN_MS
            ) {
              lastCrashAtRef.current = now;

              const crashLog: CrashLogItem = {
                id: now,
                timeString: new Date(now).toLocaleTimeString(),
                totalG,
                speed: Number(nextPacket.speed) || 0,
              };

              setCrashState((prev) => ({
                isCrashed: true,
                lastCrashG: totalG,
                logs: [crashLog, ...prev.logs],
              }));

              if (crashTimerRef.current) {
                clearTimeout(crashTimerRef.current);
              }

              crashTimerRef.current = setTimeout(() => {
                setCrashState((prev) => ({
                  ...prev,
                  isCrashed: false,
                }));
              }, 1500);
            }

            // ----------------------------------
            // 6) 주행 기록 및 실시간 지표 갱신
            // ----------------------------------

            if (recordingRef.current && nextPacket.isRaceOn) {
              const elapsedNow = Date.now();

              if (elapsedNow - lastSampleAtRef.current >= SAMPLE_INTERVAL_MS) {
                const selectedPurpose = recordingPurposeRef.current;

                if (selectedPurpose) {
                  const sample: TelemetrySample = {
                    recordedAt: elapsedNow,
                    elapsedMs: elapsedNow - recordingStartedAtRef.current,
                    category: selectedPurpose,
                    tuningPurpose: selectedPurpose,
                    packet: {
                      ...nextPacket,
                      tuningPurpose: selectedPurpose,
                      category: selectedPurpose,
                      wheels: nextPacket.wheels.map((wheel) => ({
                        ...wheel,
                      })),
                    },
                  };

                  if (samplesRef.current.length < MAX_SAMPLES) {
                    samplesRef.current.push(sample);
                    lastSampleAtRef.current = elapsedNow;

                    setRecordedSampleCount(samplesRef.current.length);

                    const wheels = nextPacket.wheels || [];

                    const fl =
                      Number(wheels.find((w) => w.corner === "FL")?.load) || 0;
                    const fr =
                      Number(wheels.find((w) => w.corner === "FR")?.load) || 0;
                    const rl =
                      Number(wheels.find((w) => w.corner === "RL")?.load) || 0;
                    const rr =
                      Number(wheels.find((w) => w.corner === "RR")?.load) || 0;

                    const front = fl + fr;
                    const rear = rl + rr;
                    const total = front + rear;

                    const frontPercent = total > 0 ? (front / total) * 100 : 50;
                    const rearPercent = total > 0 ? (rear / total) * 100 : 50;

                    setTuningMetrics((prev) => ({
                      maxLateralG: Math.max(
                        prev.maxLateralG,
                        Math.abs(lateralG),
                      ),
                      maxSpeedKmH: Math.max(
                        prev.maxSpeedKmH,
                        Number(nextPacket.speed) || 0,
                      ),
                      frontRearLoadRatio: `${frontPercent.toFixed(0)} : ${rearPercent.toFixed(0)}`,
                    }));
                  }
                }
              }
            }
          } catch (error) {
            console.error("[Telemetry] 데이터 처리 실패:", error);
          }
        };

        ws.onclose = () => {
          if (isUnmounted) return;

          setIsConnected(false);
          setConnectionStatus("disconnected");
          wsRef.current = null;

          console.info(
            "[Telemetry] 연결이 종료되었습니다. 3초 후 재연결합니다.",
          );

          reconnectTimer = setTimeout(connectWebSocket, 3000);
        };

        ws.onerror = () => {
          // 연결 실패는 onclose에서 처리
        };
      } catch {
        if (isUnmounted) return;

        setIsConnected(false);
        setConnectionStatus("disconnected");

        reconnectTimer = setTimeout(connectWebSocket, 3000);
      }
    };
    connectWebSocket();

    return () => {
      isUnmounted = true;

      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }

      if (crashTimerRef.current) {
        clearTimeout(crashTimerRef.current);
      }

      ws?.close();
      wsRef.current = null;
    };
  }, []);

  // ========================================
  // 10. UI
  // ========================================

  return (
    <div className="grid gap-2">
      <Header page="telemetry" />
      <div className="mt-5 flex gap-2 relative">
        <Link
          href={"/"}
          className="w-fit h-full bg-white py-2 px-3 rounded-2xl hover:cursor-pointer"
        >
          홈으로 이동
        </Link>
        <Link
          href={"/telemetry/record"}
          className="absolute w-fit h-full bg-white py-2 px-3 rounded-2xl hover:cursor-pointer right-0"
        >
          기록 결과 확인
        </Link>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex gap-3 relative">
          <div className="h-full w-fit shrink-0 bg-white rounded-2xl p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                    telemetryStatus === "recording"
                      ? "bg-red-500 animate-pulse"
                      : telemetryStatus === "connected"
                        ? "bg-emerald-500"
                        : "bg-gray-400"
                  }`}
                />
                <span className="font-bold">{telemetryStatus}</span>
              </span>
              <div ref={carDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsCarDropdownOpen((prev) => !prev)}
                  className="border rounded px-2 py-1 text-sm w-auto whitespace-nowrap"
                >
                  {selectedCar ? selectedCar.label : "차량 선택"}
                </button>
                {isCarDropdownOpen && (
                  <div className="absolute right-0 top-full mt-1 z-50 w-72 bg-white border rounded-xl overflow-hidden flex flex-col">
                    <div className="max-h-60 overflow-y-auto">
                      {filteredCars.length > 0 ? (
                        filteredCars.map((car) => (
                          <button
                            key={car.carId}
                            type="button"
                            onClick={() => {
                              setSelectedCar(car);
                              try {
                                localStorage.setItem(
                                  "forza_telemetry_selected_car_id",
                                  car.carId,
                                );
                              } catch (error) {
                                console.error(
                                  "[Telemetry] 선택 차량 저장 실패:",
                                  error,
                                );
                              }
                              setIsCarDropdownOpen(false);
                              setCarSearchQuery("");
                            }}
                            className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-100"
                          >
                            {car.label}
                          </button>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-sm text-gray-500">
                          검색 결과가 없습니다.
                        </div>
                      )}
                    </div>
                    <div className="border-t p-2 bg-white shrink-0">
                      <input
                        type="text"
                        value={carSearchQuery}
                        onChange={(e) => setCarSearchQuery(e.target.value)}
                        placeholder="차량 검색..."
                        className="w-full border rounded px-2 py-1 text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-center">
              {selectedCar?.imageUrl ? (
                <div className="relative w-[300px] aspect-[16/9]">
                  {!isCarImageLoaded && (
                    <div className="absolute inset-0 bg-gray-200 rounded-xl animate-pulse" />
                  )}
                  <Image
                    key={selectedCar.carId}
                    src={selectedCar.imageUrl}
                    alt={`${selectedCar.year} ${selectedCar.manufacturer} ${selectedCar.model}`}
                    width={640}
                    height={360}
                    sizes="300px"
                    onLoad={() => setLoadedImageUrl(selectedCar.imageUrl)}
                    onError={() => setLoadedImageUrl(selectedCar.imageUrl)}
                    className={`w-full h-full object-contain transition-opacity duration-200 ${
                      isCarImageLoaded ? "opacity-100" : "opacity-0"
                    }`}
                  />
                </div>
              ) : (
                <span>차량 이미지 없음</span>
              )}
            </div>
            <div className="flex justify-center">
              {selectedCar ? (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  {selectedCar.manufacturerLogoUrl && (
                    <span className="inline-flex items-center justify-center shrink-0 bg-gray-200 px-[5px] py-[3px] rounded-2xl">
                      <Image
                        src={selectedCar.manufacturerLogoUrl}
                        alt={selectedCar.manufacturer}
                        width={24}
                        height={24}
                        className="h-[1em] w-auto object-contain drop-shadow-[0_0_1px_rgba(0,0,0,0.85)]"
                      />
                    </span>
                  )}
                  <span>
                    {selectedCar.manufacturer} {selectedCar.year} {selectedCar.model}
                  </span>
                </span>
              ) : (
                <span className="whitespace-nowrap">선택된 차량 없음</span>
              )}
            </div>
          </div>
          <div className="h-fit flex-1 min-w-0 bg-white rounded-2xl p-3">
            <h2>기록 설정</h2>
            <span>모드</span>
            <br />
            <span>추천 트랙</span>
          </div>
        </div>
        <div className="bg-white w-full h-full rounded-2xl pb-5">
          <h2 className="text-2xl font-bold pl-5 pt-5">실시간 주행 그래프</h2>
          <TelemetryGraph graphData={graphData} />
          {/* 실시간 계기판 */}
          <div className="flex gap-4 justify-center">
            <div className="p-4 rounded-xl text-center bg-gray-100 min-w-30">
              <span className="text-xs text-zinc-400">SPEED</span>
              <p className="text-2xl font-mono font-black mt-1">
                {Number(packet.speed ?? 0).toFixed(1)}
                <span className="text-xs text-zinc-500"> km/h</span>
              </p>
            </div>
            <div className="p-4 rounded-xl text-center bg-gray-100 min-w-30">
              <span className="text-xs text-zinc-400">RPM / MAX</span>
              <p className="text-2xl font-mono font-black text-orange-500 mt-1">
                {Math.round(packet.rpm ?? 0)}
                <span className="text-xs text-zinc-500">
                  / {Math.round(packet.maxRpm ?? 0)}
                </span>
              </p>
            </div>

            <div className="p-4 rounded-xl text-center bg-gray-100 min-w-30">
              <span className="text-xs text-zinc-400">GEAR</span>
              <p className="text-2xl font-mono font-black text-emerald-400 mt-1">
                {packet.gear === 0
                  ? "R"
                  : packet.gear === 10
                    ? "N"
                    : `${packet.gear ?? 1}단`}
              </p>
            </div>

            <div className="p-4 rounded-xl text-center bg-gray-100 min-w-30">
              <span className="text-xs text-zinc-400">BOOST</span>
              <p className="text-2xl font-mono font-black text-cyan-400 mt-1">
                {Number(packet.boost ?? 0).toFixed(1)}
                <span className="text-xs text-zinc-500"> kPa</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // 구버전 UI
  // return (
  //   <div
  //     className={`min-h-screen bg-zinc-950 text-zinc-100 p-8 transition-colors duration-300 ${
  //       crashState.isCrashed
  //         ? 'border-4 border-red-600 bg-red-950/10'
  //         : ''
  //     }`}
  //   >
  //     <div className="max-w-6xl mx-auto space-y-6">

  //       {/* 상단 헤더 */}
  //       <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-zinc-900 p-6 rounded-2xl border border-zinc-800 gap-4">
  //         <div className="flex items-center gap-4">
  //           <div>
  //             <span className="text-xs text-orange-400 font-semibold uppercase">
  //               Forza Live Telemetry Stream
  //             </span>

  //             <h1 className="text-xl font-bold text-white mt-0.5">
  //               실시간 주행 진단 및 튜닝 분석 대시보드
  //             </h1>
  //           </div>

  //           {crashState.isCrashed && (
  //             <span className="px-3 py-1 bg-red-600 text-white text-xs font-black rounded-lg animate-bounce">
  //               충돌 감지! ({crashState.lastCrashG.toFixed(1)}G)
  //             </span>
  //           )}
  //         </div>

  //         <div className="flex items-center gap-2">
  //           <span
  //             className={`w-3 h-3 rounded-full ${
  //               connectionStatus === 'connected'
  //                 ? 'bg-emerald-400 animate-pulse'
  //                 : connectionStatus === 'connecting'
  //                   ? 'bg-yellow-400 animate-pulse'
  //                   : 'bg-zinc-500'
  //             }`}
  //           />

  //           <span className="text-xs font-mono text-zinc-300">
  //             {connectionStatus === 'connected'
  //               ? 'Live'
  //               : connectionStatus === 'connecting'
  //                 ? '연결 중...'
  //                 : '텔레메트리 대기 중'}
  //           </span>
  //         </div>
  //       </div>

  //       {/* Python 프로그램에서 전달받은 튜닝 목적 */}
  //       <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-4">
  //         <div>
  //           <h2 className="text-sm font-bold text-white">
  //             현재 튜닝 목적
  //           </h2>

  //           <p className="text-xs text-zinc-400 mt-1">
  //             튜닝 유형은 텔레메트리 프로그램에서 설정되며, 이 페이지에는 전달받은 유형이 표시됩니다.
  //           </p>
  //         </div>

  //         {guideInfo ? (
  //           <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-2">
  //             <div className="flex flex-wrap justify-between gap-2">
  //               <span className="text-sm font-bold text-orange-400">
  //                 {guideInfo.title}
  //               </span>

  //               <span className="text-[10px] text-zinc-500 font-mono">
  //                 {activeCategory?.toUpperCase()}
  //               </span>
  //             </div>

  //             <p className="text-sm text-zinc-300">
  //               {guideInfo.track}
  //             </p>

  //             <p className="text-xs text-zinc-400">
  //               {guideInfo.tip}
  //             </p>

  //             <div className="flex flex-wrap gap-2 pt-2">
  //               {guideInfo.priorities.map((priority) => (
  //                 <span
  //                   key={priority}
  //                   className="px-2.5 py-1 rounded-lg bg-zinc-800 text-[10px] text-zinc-300"
  //                 >
  //                   {priority}
  //                 </span>
  //               ))}
  //             </div>
  //           </div>
  //         ) : (
  //           <div className="bg-zinc-950 border border-dashed border-zinc-700 rounded-xl p-6 text-center space-y-2">
  //             <p className="text-sm font-semibold text-zinc-300">
  //               튜닝 유형 수신 대기
  //             </p>

  //             <p className="text-xs text-zinc-500">
  //               텔레메트리 프로그램에서 튜닝 유형을 선택해 주세요.
  //             </p>
  //           </div>
  //         )}

  //         {isRecording && (
  //           <p className="text-[10px] text-amber-400">
  //             기록 중에는 현재 세션의 튜닝 목적이 고정됩니다.
  //           </p>
  //         )}
  //       </div>

  //       {/* 주행 기록 컨트롤 */}
  //       <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
  //         <div className="flex flex-col md:flex-row justify-between gap-4 items-start md:items-center">
  //           <div>
  //             <h2 className="text-sm font-bold text-white">
  //               주행 데이터 기록
  //             </h2>

  //             <p className="text-xs text-zinc-400 mt-1">
  //               AI 튜닝 분석을 위한 실시간 텔레메트리 수집
  //             </p>

  //             <div className="flex items-center gap-2 mt-2">
  //               <span
  //                 className={`w-2 h-2 rounded-full ${
  //                   isRecording
  //                     ? 'bg-red-500 animate-pulse'
  //                     : 'bg-zinc-600'
  //                 }`}
  //               />

  //               <span className="text-xs text-zinc-400">
  //                 {isRecording ? '기록 중' : '기록 대기'}
  //               </span>

  //               <span className="text-xs font-mono text-orange-400">
  //                 {recordedSampleCount.toLocaleString()} samples
  //               </span>

  //               {recordedSampleCount >= MAX_SAMPLES && (
  //                 <span className="text-[10px] text-amber-400">
  //                   최대 기록량 도달
  //                 </span>
  //               )}
  //             </div>
  //           </div>

  //           <div className="flex gap-2">
  //             {!isRecording ? (
  //               <button
  //                 onClick={startRecording}
  //                 disabled={!isConnected || !activeCategory}
  //                 className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white text-xs font-bold transition"
  //               >
  //                 ● 기록 시작
  //               </button>
  //             ) : (
  //               <button
  //                 onClick={stopRecording}
  //                 className="px-4 py-2 rounded-xl bg-zinc-700 hover:bg-zinc-600 text-white text-xs font-bold transition"
  //               >
  //                 ■ 기록 종료
  //               </button>
  //             )}
  //           </div>
  //         </div>
  //       </div>

  //       {/* 실시간 주행 기록 요약 */}
  //       <div className="bg-gradient-to-r from-orange-950/40 via-zinc-900 to-zinc-900 border border-orange-500/30 p-6 rounded-2xl space-y-3">
  //         <h2 className="text-sm font-bold text-orange-400">
  //           실시간 주행 지표
  //         </h2>

  //         <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
  //           <div className="bg-zinc-950/80 p-3.5 rounded-xl border border-zinc-800">
  //             <span className="text-zinc-400">
  //               전후 하중 배분 (F:R)
  //             </span>

  //             <p className="text-lg font-mono font-bold text-white mt-1">
  //               {tuningMetrics.frontRearLoadRatio}
  //             </p>
  //           </div>

  //           <div className="bg-zinc-950/80 p-3.5 rounded-xl border border-zinc-800">
  //             <span className="text-zinc-400">
  //               최대 G포스
  //             </span>

  //             <p className="text-lg font-mono font-bold text-cyan-400 mt-1">
  //               {tuningMetrics.maxLateralG.toFixed(2)} G
  //             </p>
  //           </div>

  //           <div className="bg-zinc-950/80 p-3.5 rounded-xl border border-zinc-800">
  //             <span className="text-zinc-400">
  //               세션 최고 속도
  //             </span>

  //             <p className="text-lg font-mono font-bold text-emerald-400 mt-1">
  //               {tuningMetrics.maxSpeedKmH} km/h
  //             </p>
  //           </div>
  //         </div>
  //       </div>

  //       {/* 기록 완료 분석 결과 */}
  //       {sessionReport && (
  //         <div className="bg-zinc-900 border border-emerald-500/30 p-6 rounded-2xl space-y-5">

  //           <div className="flex flex-col md:flex-row justify-between gap-3">
  //             <div>
  //               <span className="text-xs font-bold text-emerald-400">
  //                 SESSION ANALYSIS COMPLETE
  //               </span>

  //               <h2 className="text-lg font-bold text-white mt-1">
  //                 기록된 주행 데이터 분석
  //               </h2>

  //               <p className="text-xs text-zinc-500 mt-1">
  //                 {sessionReport.summary.sampleCount.toLocaleString()}개 샘플 ·
  //                 {(sessionReport.metadata.durationMs / 1000).toFixed(1)}초
  //               </p>

  //               <p className="text-xs text-orange-400 mt-2">
  //                 적용 목적: {sessionReport.tuningObjective.title}
  //               </p>
  //             </div>

  //             <div className="flex flex-wrap gap-2">
  //               <button
  //                 onClick={exportSession}
  //                 className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-xs font-bold text-white"
  //               >
  //                 JSON 내보내기 ↓
  //               </button>

  //               <button
  //                 onClick={() => {
  //                   try {
  //                     sessionStorage.setItem(
  //                       'forza_tuning_session',
  //                       JSON.stringify(sessionReport)
  //                     );

  //                     window.location.href = '/tune?session=latest';
  //                   } catch (error) {
  //                     console.error('튜닝 데이터 전달 실패:', error);
  //                     alert('세션 데이터 저장에 실패했습니다.');
  //                   }
  //                 }}
  //                 className="px-3 py-2 bg-orange-500 hover:bg-orange-400 rounded-xl text-xs font-bold text-white"
  //               >
  //                 AI 튜닝 분석으로 전달 →
  //               </button>
  //             </div>
  //           </div>

  //           {/* 목적별 AI 분석 우선순위 */}
  //           <div className="bg-orange-950/20 border border-orange-500/20 p-4 rounded-xl space-y-2">
  //             <h3 className="text-xs font-bold text-orange-400">
  //               AI TUNING OBJECTIVE
  //             </h3>

  //             <p className="text-xs text-zinc-300">
  //               {sessionReport.tuningObjective.aiInstruction}
  //             </p>

  //             <div className="flex flex-wrap gap-2 pt-1">
  //               {sessionReport.tuningObjective.priorities.map((item) => (
  //                 <span
  //                   key={item}
  //                   className="px-2 py-1 rounded-md bg-zinc-800 text-[10px] text-zinc-300"
  //                 >
  //                   {item}
  //                 </span>
  //               ))}
  //             </div>
  //           </div>

  //           {/* 성능 */}
  //           <div>
  //             <h3 className="text-xs font-bold text-zinc-400 mb-3">
  //               PERFORMANCE
  //             </h3>

  //             <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
  //               {[
  //                 ['평균 속도', `${sessionReport.summary.speed.average.toFixed(1)} km/h`],
  //                 ['최고 속도', `${sessionReport.summary.speed.max.toFixed(1)} km/h`],
  //                 ['평균 RPM', Math.round(sessionReport.summary.rpm.average).toLocaleString()],
  //                 ['최대 RPM', Math.round(sessionReport.summary.rpm.max).toLocaleString()],
  //                 ['평균 출력', sessionReport.summary.power.average.toFixed(1)],
  //                 ['최대 출력', sessionReport.summary.power.max.toFixed(1)],
  //                 ['평균 토크', sessionReport.summary.torque.average.toFixed(1)],
  //                 ['최대 토크', sessionReport.summary.torque.max.toFixed(1)],
  //               ].map(([label, value]) => (
  //                 <div key={label} className="bg-zinc-950 border border-zinc-800 p-3 rounded-xl">
  //                   <span className="text-[10px] text-zinc-500">{label}</span>
  //                   <p className="text-base font-mono font-bold text-white mt-1">{value}</p>
  //                 </div>
  //               ))}
  //             </div>
  //           </div>

  //           {/* G포스 및 조작 */}
  //           <div>
  //             <h3 className="text-xs font-bold text-zinc-400 mb-3">
  //               DRIVING DYNAMICS
  //             </h3>

  //             <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
  //               {[
  //                 ['최대 횡G', `${sessionReport.summary.lateralG.max.toFixed(2)} G`],
  //                 ['최대 종G', `${sessionReport.summary.longitudinalG.max.toFixed(2)} G`],
  //                 ['최대 합성G', `${sessionReport.summary.totalG.max.toFixed(2)} G`],
  //                 ['평균 가속 입력', sessionReport.summary.accelInput.average.toFixed(2)],
  //                 ['평균 브레이크 입력', sessionReport.summary.brakeInput.average.toFixed(2)],
  //                 ['최대 조향 입력', sessionReport.summary.steerInput.max.toFixed(2)],
  //               ].map(([label, value]) => (
  //                 <div key={label} className="bg-zinc-950 border border-zinc-800 p-3 rounded-xl">
  //                   <span className="text-[10px] text-zinc-500">{label}</span>
  //                   <p className="text-base font-mono font-bold text-cyan-400 mt-1">{value}</p>
  //                 </div>
  //               ))}
  //             </div>
  //           </div>

  //           {/* 하중 분배 */}
  //           <div>
  //             <h3 className="text-xs font-bold text-zinc-400 mb-3">
  //               WEIGHT DISTRIBUTION
  //             </h3>

  //             <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
  //               {[
  //                 ['전륜 평균', sessionReport.summary.loadBalance.front],
  //                 ['후륜 평균', sessionReport.summary.loadBalance.rear],
  //                 ['좌측 평균', sessionReport.summary.loadBalance.left],
  //                 ['우측 평균', sessionReport.summary.loadBalance.right],
  //               ].map(([label, value]) => (
  //                 <div key={label} className="bg-zinc-950 border border-zinc-800 p-3 rounded-xl">
  //                   <span className="text-[10px] text-zinc-500">{label}</span>
  //                   <p className="text-base font-mono font-bold text-emerald-400 mt-1">
  //                     {Number(value).toFixed(1)}%
  //                   </p>
  //                 </div>
  //               ))}
  //             </div>
  //           </div>

  //           {/* 바퀴별 통계 */}
  //           <div>
  //             <h3 className="text-xs font-bold text-zinc-400 mb-3">
  //               WHEEL TELEMETRY
  //             </h3>

  //             <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
  //               {(['FL', 'FR', 'RL', 'RR'] as const).map((corner) => {
  //                 const wheel = sessionReport.summary.wheels[corner];

  //                 return (
  //                   <div key={corner} className="bg-zinc-950 border border-zinc-800 p-3 rounded-xl space-y-2">
  //                     <p className="text-sm font-bold text-white">{corner}</p>

  //                     <div>
  //                       <span className="text-[10px] text-zinc-500">평균 하중</span>
  //                       <p className="text-sm font-mono text-white">{wheel.avgLoad.toFixed(1)}</p>
  //                     </div>

  //                     <div>
  //                       <span className="text-[10px] text-zinc-500">최대 하중</span>
  //                       <p className="text-sm font-mono text-white">{wheel.maxLoad.toFixed(1)}</p>
  //                     </div>

  //                     <div>
  //                       <span className="text-[10px] text-zinc-500">평균 온도</span>
  //                       <p className="text-sm font-mono text-emerald-400">{wheel.avgTemp.toFixed(1)}°C</p>
  //                     </div>

  //                     <div>
  //                       <span className="text-[10px] text-zinc-500">최대 온도</span>
  //                       <p className="text-sm font-mono text-orange-400">{wheel.maxTemp.toFixed(1)}°C</p>
  //                     </div>
  //                   </div>
  //                 );
  //               })}
  //             </div>
  //           </div>

  //           {/* 세션 메타데이터 */}
  //           <div className="border-t border-zinc-800 pt-4 text-[10px] text-zinc-500 flex flex-wrap gap-x-5 gap-y-2">
  //             <span>
  //               차량 ID: {sessionReport.metadata.carId || '미지정'}
  //             </span>

  //             <span>
  //               튜닝 목적: {sessionReport.metadata.selectedPurpose}
  //             </span>

  //             <span>
  //               샘플 간격: {sessionReport.metadata.sampleIntervalMs}ms
  //             </span>
  //           </div>
  //         </div>
  //       )}

  //       {/* 충돌 로그 */}
  //       {!guideInfo?.isOffroad && (
  //         <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-3">
  //           <div className="flex justify-between items-center">
  //             <h2 className="text-sm font-semibold text-zinc-300">
  //               충돌 이벤트 타임스탬프 기록
  //             </h2>

  //             <span className="text-xs text-zinc-500 font-mono">
  //               총 {crashState.logs.length}건
  //             </span>
  //           </div>

  //           <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 max-h-40 overflow-y-auto space-y-2 font-mono text-xs">
  //             {crashState.logs.length > 0 ? (
  //               crashState.logs.map((log, index) => (
  //                 <div key={log.id} className="flex justify-between items-center text-zinc-300 py-1 border-b border-zinc-900 last:border-0">
  //                   <div className="flex items-center gap-3">
  //                     <span className="text-red-400 font-bold">
  //                       #{index + 1}
  //                     </span>

  //                     <span className="text-zinc-400">
  //                       {log.timeString}
  //                     </span>
  //                   </div>

  //                   <div className="flex items-center gap-4">
  //                     <span>
  //                       충격량: <strong className="text-orange-400">{log.totalG.toFixed(1)}G</strong>
  //                     </span>

  //                     <span>
  //                       속도: <strong className="text-white">{log.speed} km/h</strong>
  //                     </span>
  //                   </div>
  //                 </div>
  //               ))
  //             ) : (
  //               <p className="text-center text-zinc-600 py-4">
  //                 아직 감지된 충돌 기록이 없습니다.
  //               </p>
  //             )}
  //           </div>
  //         </div>
  //       )}

  //       {/* 실시간 계기판 */}
  //       <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
  //         <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl text-center">
  //           <span className="text-xs text-zinc-400">SPEED</span>
  //           <p className="text-2xl font-mono font-black text-white mt-1">
  //             {Number(packet.speed ?? 0).toFixed(1)}
  //             <span className="text-xs text-zinc-500"> km/h</span>
  //           </p>
  //         </div>

  //         <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl text-center">
  //           <span className="text-xs text-zinc-400">RPM / MAX</span>
  //           <p className="text-2xl font-mono font-black text-orange-500 mt-1">
  //             {Math.round(packet.rpm ?? 0)}
  //             <span className="text-xs text-zinc-500">
  //               {' '}/ {Math.round(packet.maxRpm ?? 0)}
  //             </span>
  //           </p>
  //         </div>

  //         <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl text-center">
  //           <span className="text-xs text-zinc-400">GEAR</span>
  //           <p className="text-2xl font-mono font-black text-emerald-400 mt-1">
  //             {packet.gear === 0
  //               ? 'R'
  //               : packet.gear === 10
  //                 ? 'N'
  //                 : `${packet.gear ?? 1}단`}
  //           </p>
  //         </div>

  //         <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl text-center">
  //           <span className="text-xs text-zinc-400">BOOST</span>
  //           <p className="text-2xl font-mono font-black text-cyan-400 mt-1">
  //             {Number(packet.boost ?? 0).toFixed(1)}
  //             <span className="text-xs text-zinc-500"> kPa</span>
  //           </p>
  //         </div>
  //       </div>

  //       {/* 바퀴별 상태 */}
  //       <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-4">
  //         <h2 className="text-sm font-semibold text-zinc-300">
  //           바퀴별 하중 및 타이어 온도
  //         </h2>

  //         <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
  //           {(packet.wheels || []).map((wheel) => {
  //             const temp = Number(wheel.temp) || 0;
  //             const isOverheated = temp > 100;

  //             return (
  //               <div
  //                 key={wheel.corner}
  //                 className={`p-4 rounded-xl border text-xs space-y-1 ${
  //                   isOverheated
  //                     ? 'bg-red-950/20 border-red-500/40'
  //                     : 'bg-zinc-950 border-zinc-800'
  //                 }`}
  //               >
  //                 <div className="flex justify-between font-bold text-white mb-2">
  //                   <span>[{wheel.corner}] 코너</span>

  //                   {isOverheated && (
  //                     <span className="text-red-400">
  //                       과열
  //                     </span>
  //                   )}
  //                 </div>

  //                 <p className="text-zinc-400">
  //                   하중:
  //                   <span className="text-white font-mono">
  //                     {' '}{Math.round(wheel.load ?? 0)} kg
  //                   </span>
  //                 </p>

  //                 <p className="text-zinc-400">
  //                   온도:
  //                   <span className={`font-mono font-bold ${
  //                     isOverheated ? 'text-red-400' : 'text-emerald-400'
  //                   }`}>
  //                     {' '}{temp.toFixed(1)}°C
  //                   </span>
  //                 </p>
  //               </div>
  //             );
  //           })}
  //         </div>
  //       </div>

  //     </div>
  //   </div>
  // );
}
