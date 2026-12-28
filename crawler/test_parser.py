import json
import requests

from parser import parse_car_detail, parse_upgrade_shop

TEST_CAR_URL = "https://forzagarage.com/cars/abarth-595-esseesse-1968/"
TEST_GARAGE_URL = f"{TEST_CAR_URL.rstrip('/')}/garage/"
TEST_UNAVAILABLE_GARAGE_URL = "https://forzagarage.com/cars/audi-r8-v10-plus-2016/garage/"

HEADERS = {
    "User-Agent": "ForzaTuningLabResearch/1.0"
}


def main():
    print("1) 차량 상세 페이지 요청 중...")
    car_res = requests.get(TEST_CAR_URL, headers=HEADERS, timeout=20)
    car_res.raise_for_status()
    car_data = parse_car_detail(car_res.text, TEST_CAR_URL)
    print(f"   이미지: {car_data['image_url']}")
    print(f"   제조사 로고: {car_data['manufacturer_logo_url']}")
    print(f"   제원 그룹: {list(car_data['specifications'].keys())}")

    print("2) Garage 페이지(Abarth 595) 요청 중...")
    garage_res = requests.get(TEST_GARAGE_URL, headers=HEADERS, timeout=20)
    garage_res.raise_for_status()
    upgrade_data = parse_upgrade_shop(garage_res.text, TEST_GARAGE_URL)

    print(f"   status: {upgrade_data['status']}")
    print(f"   카테고리: {upgrade_data['category_count']}개")
    print(f"   슬롯: {upgrade_data['collected_slot_count']}/{upgrade_data['slot_count']}개")
    print(f"   전체 옵션: {upgrade_data['option_count']}개")
    print(f"   물리값 보유 옵션: {upgrade_data['physics_option_count']}개")
    print(f"   빈 free 중복 옵션: {upgrade_data['empty_free_option_count']}개")
    print(f"   missing_slots: {upgrade_data['missing_slots']}")

    for cat, slot in [
        ("Engine", "Camshaft"),
        ("Engine", "Single Turbo"),
        ("Drivetrain", "Differential"),
        ("Body Kits and Conversions", "Engine Swap"),
        ("Body Kits and Conversions", "Drivetrain Swap"),
    ]:
        opts = upgrade_data.get("categories", {}).get(cat, {}).get(slot, [])
        sample = next((o for o in opts if o.get("has_physics")), opts[0] if opts else None)
        print(f"   [{cat} > {slot}] {len(opts)}개 | 샘플: {sample}")

    with open("test_car.json", "w", encoding="utf-8") as f:
        json.dump(car_data, f, ensure_ascii=False, indent=2)

    with open("test_garage.json", "w", encoding="utf-8") as f:
        json.dump(upgrade_data, f, ensure_ascii=False, indent=2)

    print("3) 카탈로그 미등록 차량(Audi R8 V10 plus) 확인 중...")
    unavail_res = requests.get(TEST_UNAVAILABLE_GARAGE_URL, headers=HEADERS, timeout=20)
    unavail_res.raise_for_status()
    unavail_data = parse_upgrade_shop(unavail_res.text, TEST_UNAVAILABLE_GARAGE_URL)
    print(f"   status: {unavail_data['status']}, reason: {unavail_data.get('reason')}")

    print("완료: test_car.json, test_garage.json 저장됨")


if __name__ == "__main__":
    main()
