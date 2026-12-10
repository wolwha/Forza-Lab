
export interface GarageCar {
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

const GARAGE_STORAGE_KEY = 'forza_garage';
const GARAGE_EVENT = 'local-storage-change';

// 가라지 데이터 불러오기
export function getGarage(): GarageCar[] {
  if (typeof window === 'undefined') return [];

  try {
    const saved = localStorage.getItem(GARAGE_STORAGE_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed as GarageCar[];
  } catch (error) {
    console.error('가라지 데이터 불러오기 실패:', error);
    return [];
  }
}

// 가라지 데이터 저장
function saveGarage(cars: GarageCar[]) {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(
      GARAGE_STORAGE_KEY,
      JSON.stringify(cars)
    );

    // 같은 탭에서 변경 사항 감지
    window.dispatchEvent(new Event(GARAGE_EVENT));
  } catch (error) {
    console.error('가라지 데이터 저장 실패:', error);
  }
}

// 차량 등록
export function addCarToGarage(
  newCar: Omit<GarageCar, 'added_at'>
) {
  const garage = getGarage();

const existingCar: GarageCar | undefined = garage.find(
  (car: GarageCar) => car.car_id === newCar.car_id
);

  // 이미 등록된 차량이면 중복 등록하지 않음
  if (existingCar) {
const updatedGarage = garage.map((car: GarageCar) =>
  car.car_id === newCar.car_id
    ? {
        ...car,
        ...newCar,
        favorite: car.favorite,
        is_tuned: car.is_tuned,
        notes: car.notes,
        added_at: car.added_at ?? new Date().toISOString(),
      }
    : car
);
    saveGarage(updatedGarage);
    return;
  }

  // 신규 차량 등록
  const newGarageCar: GarageCar = {
    ...newCar,
    added_at: new Date().toISOString(),
  };

  saveGarage([...garage, newGarageCar]);
}

// 차량 제거
export function removeCarFromGarage(carId: string) {
  const garage = getGarage();

const updatedGarage = garage.filter(
  (car: GarageCar) => car.car_id !== carId
);

  saveGarage(updatedGarage);
}

// 즐겨찾기 변경
export function toggleGarageFavorite(carId: string) {
  const garage = getGarage();

  const updatedGarage = garage.map((car) =>
    car.car_id === carId
      ? { ...car, favorite: !car.favorite }
      : car
  );

  saveGarage(updatedGarage);
}

// 튜닝 여부 변경
export function toggleGarageTuned(carId: string) {
  const garage = getGarage();

  const updatedGarage = garage.map((car) =>
    car.car_id === carId
      ? { ...car, is_tuned: !car.is_tuned }
      : car
  );

  saveGarage(updatedGarage);
}
