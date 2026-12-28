
import re
from urllib.parse import urljoin

from bs4 import BeautifulSoup


BASE_URL = "https://forzagarage.com"


# ==================================================
# 숫자 변환
# ==================================================

def parse_number(value):
    """숫자 문자열을 숫자로 변환"""

    cleaned = value.replace(",", "").strip()

    try:
        if re.fullmatch(r"-?\d+", cleaned):
            return int(cleaned)

        if re.fullmatch(r"-?\d+\.\d+", cleaned):
            return float(cleaned)

    except ValueError:
        pass

    return value


# ==================================================
# 차량 상세 페이지 파싱
# ==================================================

def parse_car_detail(html, url):

    soup = BeautifulSoup(html, "lxml")

    specs = {}

    section = soup.select_one("section.specs-sec")

    if not section:
        raise ValueError(
            "상세 제원 영역을 찾을 수 없습니다."
        )

    for group in section.select("details.spec-group"):

        title_element = group.select_one(
            ":scope > summary.spec-group-name"
        )

        if not title_element:
            continue

        count_element = title_element.select_one(
            ".spec-group-count"
        )

        if count_element:
            count_element.extract()

        group_name = title_element.get_text(
            " ",
            strip=True
        )

        group_data = {}

        for row in group.select(".spec-row"):

            dt = row.select_one("dt")
            dd = row.select_one("dd")

            if not dt or not dd:
                continue

            key = dt.get_text(" ", strip=True)
            value = dd.get_text(" ", strip=True)

            group_data[key] = {
                "value": parse_number(
                    re.sub(r"\s+", " ", value)
                ),
                "raw": value
            }

        specs[group_name] = group_data

    # 차량 이미지 추출
    image_url = None

    for img in soup.select(
        "section.specs-sec ~ img"
    ):
        if img.get("alt"):
            image_url = img.get("src")
            break

    if not image_url:

        img = soup.select_one(
            "img[src*='/heros/']"
        )

        if img:
            image_url = img.get("src")

    if image_url:
        image_url = urljoin(url, image_url)

    return {
        "source_url": url,
        "image_url": image_url,
        "specifications": specs
    }


# ==================================================
# 업그레이드 분류 및 부품 슬롯
# ==================================================

UPGRADE_CATEGORIES = {

    "Engine": [
        "Intake",
        "Intake Manifold / Throttle Body",
        "Fuel System",
        "Ignition",
        "Exhaust",
        "Camshaft",
        "Valves",
        "Displacement",
        "Pistons / Compression",
        "Single Turbo",
        "Centrifugal Supercharger",
        "Positive Displacement Supercharger",
        "Intercooler",
        "Oil / Cooling",
        "Restrictor Plate",
        "Flywheel",
    ],

    "Platform and Handling": [
        "Brakes",
        "Spring and Dampers",
        "Front Anti-roll Bars",
        "Rear Anti-roll Bars",
        "Chassis Reinforcement / Roll Cage",
        "Weight Reduction",
    ],

    "Drivetrain": [
        "Clutch",
        "Transmission",
        "Driveline",
        "Differential",
    ],

    "Tires and Rims": [
        "Tire Compound",
        "Front Tire Width",
        "Rear Tire Width",
        "Front Rim Size",
        "Rear Rim Size",
        "Front Track Width",
        "Rear Track Width",
        "Front Tire Profile Size",
        "Rear Tire Profile Size",
    ],

    "Aero and Appearance": [
        "Front Bumper",
        "Rear Wing",
        "Rear Bumper",
        "Side Skirts",
        "Hood",
    ],

    "Body Kits and Conversions": [
        "Engine Swap",
        "Drivetrain Swap",
        "Body Kit",
    ],
}


# 페이지에 표시되는 부품 이름이
# 슬롯 이름과 다른 경우를 위한 별칭
SLOT_ALIASES = {
    "Engine Swap": [
        "Engine Swap",
        "Powertrain Swap",
    ],

    "Drivetrain Swap": [
        "Drivetrain Swap",
        "Drivetrain",
    ],

    "Body Kit": [
        "Body Kit",
        "Body",
    ],
}


# ==================================================
# 텍스트 정규화
# ==================================================

def normalize_text(value):

    return re.sub(
        r"\s+",
        " ",
        value
    ).strip()


# ==================================================
# 업그레이드 옵션 텍스트 파싱
# ==================================================

OPTION_PATTERN = re.compile(
    r"^Installed\s+(.+?)\s+"
    r"(Stock|\d[\d,]*(?:\s*CR)?)$",
    re.IGNORECASE
)


TIER_PATTERN = re.compile(
    r"^(Stock|Street|Sport|Race|Rally|Drift|"
    r"Level\s+\d+|Upgraded)\b",
    re.IGNORECASE
)


def parse_upgrade_option(text):

    text = normalize_text(text)

    match = OPTION_PATTERN.fullmatch(text)

    if not match:
        return None

    option_name = match.group(1).strip()
    price_text = match.group(2).strip()

    # 가격
    if price_text.lower() == "stock":
        price = 0
    else:
        price = int(
            re.sub(r"[^0-9]", "", price_text)
        )

    # 등급 추출
    tier_match = TIER_PATTERN.match(option_name)

    tier = (
        tier_match.group(1)
        if tier_match
        else None
    )

    return {
        "name": option_name,
        "tier": tier,
        "price": price,
        "is_stock": (
            tier is not None
            and tier.lower() == "stock"
        )
    }


# ==================================================
# 업그레이드 옵션 카드 후보 추출
# ==================================================

def find_option_cards(container):

    results = {}

    tags = container.find_all(
        ["div", "li", "article", "button", "a"]
    )

    for tag in tags:

        text = normalize_text(
            tag.get_text(" ", strip=True)
        )

        # 한 카드에 Installed가 여러 개 있다면
        # 여러 옵션을 포함하는 상위 컨테이너일 가능성이 높음
        if text.count("Installed") != 1:
            continue

        option = parse_upgrade_option(text)

        if not option:
            continue

        key = (
            option["name"],
            option["price"]
        )

        results[key] = option

    return list(results.values())


# ==================================================
# 부품 슬롯의 옵션 추출
# ==================================================

def extract_slot_options(soup, slot_name):

    aliases = SLOT_ALIASES.get(
        slot_name,
        [slot_name]
    )

    # 슬롯 제목 후보 찾기
    heading_tags = []

    for tag in soup.find_all(True):

        text = normalize_text(
            tag.get_text(" ", strip=True)
        )

        if text == slot_name:
            heading_tags.append(tag)

    if not heading_tags:
        return []

    best_options = []

    # 제목의 상위 DOM을 탐색
    for heading in heading_tags:

        parent = heading

        for _ in range(8):

            if parent is None:
                break

            candidates = find_option_cards(parent)

            # 슬롯 이름과 연결되는 옵션만 선택
            matched = []

            for option in candidates:

                option_text = option["name"].lower()

                if any(
                    alias.lower() in option_text
                    for alias in aliases
                ):
                    matched.append(option)

            # Engine Swap 등의 일부 항목은
            # 옵션 카드에 슬롯명이 반복되지 않을 수 있음
            if not matched and slot_name in {
                "Engine Swap",
                "Drivetrain Swap",
            }:
                matched = candidates

            if len(matched) > len(best_options):
                best_options = matched

            parent = parent.parent

    # 중복 제거
    unique_options = {}

    for option in best_options:

        key = (
            option["name"],
            option["price"]
        )

        unique_options[key] = option

    return list(unique_options.values())


# ==================================================
# 전체 Upgrade Shop 파싱
# ==================================================

def parse_upgrade_shop(html, url):

    soup = BeautifulSoup(html, "lxml")

    categories = {}
    missing_slots = []

    total_slots = 0
    collected_slots = 0
    total_options = 0

    for category, slots in UPGRADE_CATEGORIES.items():

        category_data = {}

        for slot in slots:

            total_slots += 1

            options = extract_slot_options(
                soup,
                slot
            )

            category_data[slot] = options

            if options:
                collected_slots += 1
                total_options += len(options)
            else:
                missing_slots.append({
                    "category": category,
                    "slot": slot
                })

        categories[category] = category_data

    # 수집 결과 상태
    if collected_slots == total_slots:
        status = "success"

    elif collected_slots > 0:
        status = "partial"

    else:
        status = "failed"

    return {
        "status": status,
        "source_url": url,
        "category_count": len(categories),
        "slot_count": total_slots,
        "collected_slot_count": collected_slots,
        "option_count": total_options,
        "categories": categories,
        "missing_slots": missing_slots
    }
