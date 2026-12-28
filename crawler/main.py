
import argparse
import json
import time
import requests

from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse
from urllib.robotparser import RobotFileParser
from pathlib import Path

from parser import (
    parse_car_detail,
    parse_car_list_logos,
    parse_upgrade_shop,
)


# =====================================
# 기본 설정
# =====================================

BASE_URL = "https://forzagarage.com"
CAR_LIST_URL = f"{BASE_URL}/cars/"

HEADERS = {
    "User-Agent": "ForzaTuningLabResearch/1.0"
}

REQUEST_DELAY = 2
REQUEST_TIMEOUT = 20

# 저장 경로
OUTPUT_DIR = Path(__file__).resolve().parent / "output"
CAR_DATA_FILE = OUTPUT_DIR / "cars.jsonl"
FAILED_FILE = OUTPUT_DIR / "failed_urls.json"


# =====================================
# 세션 생성
# =====================================

def create_session():
    session = requests.Session()
    session.headers.update(HEADERS)

    return session


# =====================================
# robots.txt 확인
# =====================================

def check_robots(session):
    """robots.txt 접근 정책 확인"""

    robots_url = f"{BASE_URL}/robots.txt"

    response = session.get(
        robots_url,
        timeout=15
    )

    response.raise_for_status()

    robots = RobotFileParser()
    robots.parse(response.text.splitlines())

    if not robots.can_fetch(
        HEADERS["User-Agent"],
        CAR_LIST_URL
    ):
        raise RuntimeError(
            "robots.txt에서 차량 목록 접근을 허용하지 않습니다."
        )

    print("robots.txt 확인 완료")

    return robots


# =====================================
# HTML 요청
# =====================================

def get_soup(session, url):
    """HTML 요청 및 BeautifulSoup 변환"""

    response = session.get(
        url,
        timeout=REQUEST_TIMEOUT
    )

    response.raise_for_status()

    return BeautifulSoup(
        response.text,
        "lxml"
    )


# =====================================
# 차량 URL 및 로고 매핑 수집
# =====================================

def inspect_car_list(session):
    """차량 목록에서 상세 페이지 URL 수집"""

    soup = get_soup(
        session,
        CAR_LIST_URL
    )

    links = set()

    for a in soup.select("a[href]"):

        href = urljoin(
            BASE_URL,
            a["href"]
        )

        parsed = urlparse(href)

        # 공식 도메인만 허용
        if parsed.netloc not in {
            "forzagarage.com",
            "www.forzagarage.com"
        }:
            continue

        path = parsed.path.rstrip("/")

        # /cars/차량명/ 형태만 허용
        if not path.startswith("/cars/"):
            continue

        slug = path.removeprefix("/cars/")

        # 하위 경로 및 빈 경로 제외
        if not slug or "/" in slug:
            continue

        normalized_url = f"{BASE_URL}{path}/"

        links.add(normalized_url)

    print(
        f"\n발견한 차량 상세 URL: {len(links)}개"
    )

    return sorted(links)


def fetch_car_list_and_logos(session):
    """차량 목록 페이지 1회 요청으로 URL 목록과 제조사 로고 매핑을 함께 추출"""

    response = session.get(
        CAR_LIST_URL,
        timeout=REQUEST_TIMEOUT
    )

    response.raise_for_status()

    html = response.text
    soup = BeautifulSoup(html, "lxml")

    links = set()

    for a in soup.select("a[href]"):
        href = urljoin(BASE_URL, a["href"])
        parsed = urlparse(href)

        if parsed.netloc not in {
            "forzagarage.com",
            "www.forzagarage.com"
        }:
            continue

        path = parsed.path.rstrip("/")

        if not path.startswith("/cars/"):
            continue

        slug = path.removeprefix("/cars/")

        if not slug or "/" in slug:
            continue

        links.add(f"{BASE_URL}{path}/")

    logo_map = parse_car_list_logos(html, BASE_URL)

    print(
        f"\n발견한 차량 상세 URL: {len(links)}개 "
        f"(제조사 로고 매핑: {len(logo_map)}개)"
    )

    return sorted(links), logo_map


# =====================================
# 기존 수집 데이터 확인
# =====================================

def load_existing_urls():
    """이미 저장된 차량 URL 확인"""

    existing_urls = set()

    if not CAR_DATA_FILE.exists():
        return existing_urls

    with open(
        CAR_DATA_FILE,
        "r",
        encoding="utf-8"
    ) as file:

        for line in file:

            try:
                data = json.loads(line)

                url = data.get("source_url")

                if url:
                    existing_urls.add(url)

            except json.JSONDecodeError:
                continue

    return existing_urls


# =====================================
# 기존 차량 데이터 전체 불러오기
# =====================================

def load_existing_car_data():
    """기존 JSONL 데이터를 리스트로 불러오기"""

    cars = []

    if not CAR_DATA_FILE.exists():
        return cars

    with open(
        CAR_DATA_FILE,
        "r",
        encoding="utf-8"
    ) as file:

        for line_number, line in enumerate(file, start=1):

            if not line.strip():
                continue

            try:
                cars.append(json.loads(line))

            except json.JSONDecodeError as error:
                raise ValueError(
                    f"cars.jsonl {line_number}번째 줄을 "
                    f"읽을 수 없습니다: {error}"
                )

    return cars


# =====================================
# 차량 데이터 전체 덮어쓰기
# =====================================

def rewrite_car_data(cars):
    """기존 차량 데이터를 유지하면서 JSONL 파일 갱신"""

    OUTPUT_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    temp_file = CAR_DATA_FILE.with_name(
        CAR_DATA_FILE.name + ".tmp"
    )

    with open(
        temp_file,
        "w",
        encoding="utf-8"
    ) as file:

        for car_data in cars:

            file.write(
                json.dumps(
                    car_data,
                    ensure_ascii=False
                ) + "\n"
            )

    # 임시 파일 작성 완료 후 기존 파일 교체
    temp_file.replace(CAR_DATA_FILE)


# =====================================
# 실패 URL 확인
# =====================================

def load_failed_urls():
    """이전 수집에서 실패한 URL 목록 불러오기"""

    if not FAILED_FILE.exists():
        return []

    try:
        with open(
            FAILED_FILE,
            "r",
            encoding="utf-8"
        ) as file:

            data = json.load(file)

    except (json.JSONDecodeError, OSError) as error:

        print(
            f"실패 목록 파일을 읽을 수 없습니다: {error}"
        )

        return []

    failed_map = {}

    for item in data:

        url = item.get("url")

        if url:
            failed_map[url] = item

    return list(failed_map.values())


# =====================================
# 차량 데이터 저장
# =====================================

def save_car_data(car_data):
    """차량 한 대의 데이터를 JSONL로 저장"""

    OUTPUT_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    with open(
        CAR_DATA_FILE,
        "a",
        encoding="utf-8"
    ) as file:

        file.write(
            json.dumps(
                car_data,
                ensure_ascii=False
            ) + "\n"
        )


# =====================================
# 실패 목록 저장
# =====================================

def save_failed_urls(failed_urls):
    """실패한 URL 목록 저장"""

    OUTPUT_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    with open(
        FAILED_FILE,
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            failed_urls,
            file,
            ensure_ascii=False,
            indent=2
        )


# =====================================
# Garage URL 생성
# =====================================

def build_garage_url(car_url):
    """차량 상세 URL을 Garage URL로 변환"""

    return f"{car_url.rstrip('/')}/garage/"


# =====================================
# 차량 업그레이드 옵션 수집
# =====================================

def collect_car_upgrades(session, robots, car_url):
    """차량별 Garage 페이지에서 업그레이드 옵션 수집"""

    garage_url = build_garage_url(car_url)

    # robots.txt 접근 정책 확인
    if not robots.can_fetch(
        HEADERS["User-Agent"],
        garage_url
    ):

        print("  Garage 접근 불가: robots.txt")

        return {
            "status": "unavailable",
            "source_url": garage_url,
            "categories": {},
            "missing_slots": [],
            "slot_count": 0,
            "collected_slot_count": 0,
            "option_count": 0
        }

    try:

        print(f"  Garage 요청: {garage_url}")

        response = session.get(
            garage_url,
            timeout=REQUEST_TIMEOUT
        )

        response.raise_for_status()

        # Garage 페이지 파싱
        upgrade_data = parse_upgrade_shop(
            response.text,
            garage_url
        )

        print(
            "  업그레이드 옵션 수집: "
            f"{upgrade_data.get('option_count', 0)}개"
        )

        print(
            "  수집된 부품 슬롯: "
            f"{upgrade_data.get('collected_slot_count', 0)}개/"
            f"{upgrade_data.get('slot_count', 0)}개"
        )

        return upgrade_data

    except Exception as error:

        print(
            f"  Garage 수집 실패: {error}"
        )

        return {
            "status": "failed",
            "source_url": garage_url,
            "error": str(error),
            "categories": {},
            "missing_slots": [],
            "slot_count": 0,
            "collected_slot_count": 0,
            "option_count": 0
        }

    finally:

        time.sleep(REQUEST_DELAY)


# =====================================
# 차량 상세 데이터 수집
# =====================================

def collect_car_details(session, robots, urls, logo_map=None, force_all=False):
    """차량 상세 페이지 및 업그레이드 데이터 수집"""

    logo_map = logo_map or {}

    if force_all:
        # 기존 파일을 안전하게 백업하고 처음부터 새로 수집
        if CAR_DATA_FILE.exists():
            backup_file = CAR_DATA_FILE.with_name(
                CAR_DATA_FILE.name + ".bak"
            )
            CAR_DATA_FILE.replace(backup_file)
            print(f"기존 데이터 백업 완료: {backup_file}")

        existing_urls = set()
        failed_map = {}
        targets = list(urls)
    else:
        existing_urls = load_existing_urls()

        # 이전 실패 목록 불러오기
        previous_failures = load_failed_urls()

        failed_map = {
            item["url"]: item
            for item in previous_failures
        }

        # 이미 저장된 URL은 실패 목록에서도 제거
        for url in existing_urls:
            failed_map.pop(url, None)

        # 기존 성공 데이터 제외
        targets = [
            url for url in urls
            if url not in existing_urls
        ]

    total = len(targets)

    print("\n========== 수집 시작 ==========")

    print(f"전체 요청 대상: {total}개")
    print(f"기존 성공 데이터: {len(existing_urls)}개")
    print(f"기존 실패 데이터: {len(failed_map)}개")

    # 현재 실패 목록 상태 저장
    save_failed_urls(list(failed_map.values()))

    success_count = 0
    new_failure_count = 0

    for index, url in enumerate(targets, start=1):

        print(f"\n[{index}/{total}] 수집 중")
        print(url)

        # robots.txt 확인
        if not robots.can_fetch(
            HEADERS["User-Agent"],
            url
        ):

            reason = "Disallowed by robots.txt"

            print(f"  접근 불가: {reason}")

            failed_map[url] = {
                "url": url,
                "reason": reason
            }

            new_failure_count += 1

            save_failed_urls(
                list(failed_map.values())
            )

            continue

        try:

            # 상세 페이지 요청
            response = session.get(
                url,
                timeout=REQUEST_TIMEOUT
            )

            response.raise_for_status()

            # HTML 파싱
            car_data = parse_car_detail(
                response.text,
                url
            )

            # 상세 페이지에 로고가 없으면 목록 페이지 로고 매핑으로 보완
            if not car_data.get("manufacturer_logo_url"):
                car_data["manufacturer_logo_url"] = logo_map.get(url)

            # 제원 데이터 검증
            if not car_data.get("specifications"):

                raise ValueError(
                    "차량 제원 데이터가 비어 있습니다."
                )

            # 차량별 업그레이드 옵션 수집
            car_data["upgrades"] = collect_car_upgrades(
                session,
                robots,
                url
            )

            # 저장
            save_car_data(car_data)

            # 기존 실패 목록에서 제거
            failed_map.pop(url, None)

            success_count += 1

            print(
                f"  저장 완료: "
                f"{len(car_data['specifications'])}개 제원 그룹"
            )

        except Exception as error:

            print(f"  수집 실패: {error}")

            failed_map[url] = {
                "url": url,
                "reason": str(error)
            }

            new_failure_count += 1

        finally:

            # 매 차량 처리 후 실패 목록 갱신
            save_failed_urls(
                list(failed_map.values())
            )

            # 요청 간격 유지
            time.sleep(REQUEST_DELAY)

    # 최종 결과
    print("\n========== 수집 결과 ==========")

    print(f"이번 수집 대상: {total}개")
    print(f"이번 수집 성공: {success_count}개")
    print(f"이번 수집 실패: {new_failure_count}개")
    print(f"현재 남은 실패 데이터: {len(failed_map)}개")

    print(f"차량 데이터: {CAR_DATA_FILE}")
    print(f"실패 목록: {FAILED_FILE}")


# =====================================
# 기존 차량 업그레이드 데이터 갱신
# =====================================


def refresh_existing_upgrades(session, robots):
    """업그레이드 옵션이 없거나 수집이 불완전한 차량만 갱신"""

    cars = load_existing_car_data()

    if not cars:
        print("갱신할 차량 데이터가 없습니다.")
        return

    # 업그레이드 데이터가 없거나 성공 상태가 아닌 차량만 선택
    targets = []

    for index, car_data in enumerate(cars):

        upgrades = car_data.get("upgrades")

        if not upgrades or upgrades.get("status") != "success":
            targets.append(index)

    total = len(targets)
    skipped_count = len(cars) - total

    success_count = 0
    partial_count = 0
    failure_count = 0

    print("\n========== 업그레이드 갱신 시작 ==========")
    print(f"전체 차량: {len(cars)}개")
    print(f"갱신 대상: {total}개")
    print(f"건너뛴 차량: {skipped_count}개")

    if not targets:
        print("갱신이 필요한 차량이 없습니다.")
        return

    for progress, index in enumerate(targets, start=1):

        car_data = cars[index]
        car_url = car_data.get("source_url")

        print(f"\n[{progress}/{total}] 업그레이드 갱신")

        if not car_url:
            print("  source_url이 없어 건너뜁니다.")
            failure_count += 1
            continue

        print(car_url)

        try:

            upgrade_data = collect_car_upgrades(
                session,
                robots,
                car_url
            )

            car_data["upgrades"] = upgrade_data

            status = upgrade_data.get("status")

            if status == "success":
                success_count += 1

            elif status == "partial":
                partial_count += 1

            else:
                failure_count += 1

            # 매 차량 처리 후 저장
            rewrite_car_data(cars)

            print(f"  갱신 상태: {status}")

        except Exception as error:

            print(f"  갱신 실패: {error}")
            failure_count += 1

        print(f"  진행 상황: {progress}/{total}")

    print("\n========== 업그레이드 갱신 결과 ==========")
    print(f"전체 차량: {len(cars)}개")
    print(f"갱신 대상: {total}개")
    print(f"완료: {success_count}개")
    print(f"일부 수집: {partial_count}개")
    print(f"실패: {failure_count}개")
    print(f"건너뜀: {skipped_count}개")


# =====================================
# 기존 차량 제조사 로고만 갱신
# =====================================

def refresh_existing_logos(session):
    """목록 페이지를 1회 요청해 기존 cars.jsonl에 manufacturer_logo_url 반영"""

    cars = load_existing_car_data()

    if not cars:
        print("갱신할 차량 데이터가 없습니다.")
        return

    _, logo_map = fetch_car_list_and_logos(session)

    updated_count = 0
    missing_count = 0

    for car_data in cars:
        car_url = car_data.get("source_url")
        logo_url = logo_map.get(car_url) if car_url else None

        if logo_url:
            car_data["manufacturer_logo_url"] = logo_url
            updated_count += 1
        else:
            car_data.setdefault("manufacturer_logo_url", None)
            missing_count += 1

    rewrite_car_data(cars)

    print("\n========== 제조사 로고 갱신 결과 ==========")
    print(f"전체 차량: {len(cars)}개")
    print(f"로고 반영: {updated_count}개")
    print(f"로고 누락: {missing_count}개")
    print(f"차량 데이터: {CAR_DATA_FILE}")


# =====================================
# 메인 실행
# =====================================

def main():

    arg_parser = argparse.ArgumentParser(
        description="Forza 차량 데이터 수집기"
    )

    arg_parser.add_argument(
        "--retry-failed",
        action="store_true",
        help="이전에 수집에 실패한 차량만 다시 수집"
    )

    arg_parser.add_argument(
        "--refresh-upgrades",
        action="store_true",
        help="기존 차량 데이터의 업그레이드 옵션만 다시 수집"
    )

    arg_parser.add_argument(
        "--refresh-logos",
        action="store_true",
        help="목록 페이지 1회 요청으로 기존 데이터의 제조사 로고만 갱신"
    )

    arg_parser.add_argument(
        "--force-all",
        action="store_true",
        help="기존 cars.jsonl을 백업한 뒤 전체 차량 데이터를 처음부터 재수집"
    )

    args = arg_parser.parse_args()

    selected_modes = sum([
        bool(args.retry_failed),
        bool(args.refresh_upgrades),
        bool(args.refresh_logos),
        bool(args.force_all),
    ])

    if selected_modes > 1:
        arg_parser.error(
            "--retry-failed, --refresh-upgrades, --refresh-logos, "
            "--force-all 옵션은 동시에 사용할 수 없습니다."
        )

    OUTPUT_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    session = create_session()

    try:

        # robots.txt 확인
        robots = check_robots(session)

        # 기존 차량 제조사 로고 갱신
        if args.refresh_logos:
            refresh_existing_logos(session)
            return

        # 기존 차량 업그레이드 옵션 갱신
        if args.refresh_upgrades:

            refresh_existing_upgrades(
                session,
                robots
            )

            return

        # 실패 데이터만 재수집
        if args.retry_failed:

            failed_items = load_failed_urls()

            car_urls = [
                item["url"]
                for item in failed_items
            ]

            print(
                f"\n재수집 대상: {len(car_urls)}개"
            )

            if not car_urls:

                print("재수집할 실패 데이터가 없습니다.")

                return

            logo_map = {}

        else:

            # 전체 차량 URL 및 제조사 로고 매핑 수집
            car_urls, logo_map = fetch_car_list_and_logos(session)

            if not car_urls:

                print("수집할 차량 URL이 없습니다.")

                return

        # 상세 데이터 및 업그레이드 데이터 수집
        collect_car_details(
            session,
            robots,
            car_urls,
            logo_map=logo_map,
            force_all=args.force_all
        )

    finally:

        session.close()


if __name__ == "__main__":
    main()
