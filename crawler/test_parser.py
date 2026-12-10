
import json
import time
import requests

from parser import parse_car_detail

# 테스트용 차량 상세 페이지
TEST_URL = "https://forzagarage.com/cars/abarth-595-esseesse-1968/"

headers = {
    "User-Agent": "Mozilla/5.0"
}

def main():
    print("차량 상세 페이지 요청 중...")

    response = requests.get(
        TEST_URL,
        headers=headers,
        timeout=20
    )

    response.raise_for_status()

    print(f"응답 상태 코드: {response.status_code}")

    # HTML 파싱
    car_data = parse_car_detail(
        response.text,
        TEST_URL
    )

    # JSON 저장
    with open(
        "test_car.json",
        "w",
        encoding="utf-8"
    ) as file:
        json.dump(
            car_data,
            file,
            ensure_ascii=False,
            indent=2
        )

    print("파싱 완료!")
    print(f"차량 이미지: {car_data['image_url']}")
    print(f"데이터 그룹: {list(car_data['specifications'].keys())}")
    print("test_car.json 저장 완료")


if __name__ == "__main__":
    main()
